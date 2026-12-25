import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConfirmationDialog, ConfirmationDialogData } from '../../confirmation-dialog';
import { SessionService } from '../../services/session.service';
import { ActionResult } from '../../services/supabase-errors';
import { MultiplayerLobbyService } from './multiplayer-lobby.service';

// Meldung aus _add_lobby_member. Sie kommt erst, wenn sonst alles passt (Code richtig, Lobby
// offen, Platz frei) – vorher wird also niemand gefragt.
const IN_OTHER_LOBBY = 'Du bist bereits in einer anderen Lobby.';

// Beitreten, auch wenn man schon in einer Lobby ist: fragt nach und verlässt dann die eigene
@Injectable({ providedIn: 'root' })
export class LobbySwitch {
  private readonly lobbyService = inject(MultiplayerLobbyService);
  private readonly session = inject(SessionService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);

  // Lobby, die gerade für eine andere verlassen wird: Ihre offene Ansicht meldet dann nichts
  leavingId: string | null = null;

  // null = nicht gewechselt (abgelehnt)
  async join<T extends ActionResult>(action: () => Promise<T>): Promise<T | ActionResult | null> {
    const result = await action();
    if (result.ok || result.message !== IN_OTHER_LOBBY) return result;

    const userId = this.session.authUser()?.id;
    const currentId = userId ? await this.lobbyService.findMyLobbyId(userId) : null;
    // Inzwischen schon draußen
    if (!userId || !currentId) return action();

    if (!(await this.confirm(await this.question(currentId, userId)))) return null;

    this.leavingId = currentId;
    try {
      const left = await this.lobbyService.leave(currentId);
      if (!left.ok) return left;
      const joined = await action();
      // Die alte Lobby ist weg, die neue ging doch nicht mehr: zurück zur Übersicht
      if (!joined.ok) void this.router.navigateByUrl('/multiplayer');
      return joined;
    } finally {
      this.leavingId = null;
    }
  }

  private async question(lobbyId: string, userId: string): Promise<ConfirmationDialogData> {
    const result = await this.lobbyService.getLobby(lobbyId);
    const lobby = result.ok ? result.value : null;
    const others = (lobby?.members.length ?? 1) - 1;
    const consequence =
      lobby?.host_user_id === userId
        ? 'Deine Lobby wird dabei geschlossen' +
          (others > 0
            ? ` und ${others === 1 ? 'dein Mitspieler' : `${others} Mitspieler`} entfernt.`
            : '.')
        : lobby?.status === 'started'
          ? 'Du verlässt dabei das laufende Spiel endgültig.'
          : 'Du verlässt dabei deine jetzige Lobby.';
    return {
      title: 'Lobby wechseln?',
      message: `Du bist schon in einer Lobby. ${consequence}`,
      confirmLabel: 'Wechseln',
      icon: 'swap_horiz',
    };
  }

  private async confirm(data: ConfirmationDialogData): Promise<boolean> {
    const ref = this.dialog.open<ConfirmationDialog, ConfirmationDialogData, boolean>(
      ConfirmationDialog,
      { data },
    );
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
