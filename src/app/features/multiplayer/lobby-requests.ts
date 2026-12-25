import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppErrorService } from '../../services/app-error.service';
import { NotificationsService } from '../../services/notifications.service';
import { ActionResult } from '../../services/supabase-errors';
import { ToastService } from '../../services/toast.service';
import { NotificationItem } from '../notifications/notification.model';
import { LobbySwitch } from './lobby-switch';
import { MultiplayerLobbyService } from './multiplayer-lobby.service';

// Beim Host um Einlass bitten statt mit Code beizutreten. Sagt er zu, kommt eine Einladung; wer
// noch im Multiplayer wartet, ist damit gleich drin, sonst liegt sie in den Mitteilungen.
@Injectable({ providedIn: 'root' })
export class LobbyRequests {
  private readonly lobbyService = inject(MultiplayerLobbyService);
  private readonly lobbySwitch = inject(LobbySwitch);
  private readonly notifications = inject(NotificationsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly appErrors = inject(AppErrorService);
  private listening = false;

  // Lobbys, bei denen man auf Antwort wartet
  readonly requested = signal<ReadonlySet<string>>(new Set());

  async request(lobbyId: string): Promise<ActionResult> {
    this.listen();
    const result = await this.lobbyService.requestJoin(lobbyId);
    if (result.ok) this.requested.update((ids) => new Set(ids).add(lobbyId));
    return result;
  }

  // Antwort des Hosts; Ablehnen entfernt nur die Anfrage, die Person erfährt davon nichts
  async respond(request: NotificationItem, accept: boolean): Promise<void> {
    if (!accept) {
      const result = await this.notifications.dismiss(request.id);
      if (!result.ok) this.appErrors.report(result.message);
      return;
    }

    const result = await this.lobbyService.acceptJoinRequest(request.id);
    void this.notifications.reload();
    if (!result.ok) {
      this.appErrors.report(result.message);
    } else if (result.value) {
      this.toast.success('Zugesagt', `${request.sender_name} kann jetzt in deine Lobby.`);
    } else {
      this.toast.show({ tone: 'info', icon: 'info', title: 'Die Lobby ist nicht mehr offen.' });
    }
  }

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    this.notifications.incoming.subscribe((item) => {
      const lobbyId = item.related_id;
      if (item.type !== 'game_invite' || !lobbyId || !this.requested().has(lobbyId)) return;
      this.requested.update((ids) => new Set([...ids].filter((id) => id !== lobbyId)));
      // Woanders in der App nicht herausreißen
      if (this.router.url.startsWith('/multiplayer')) void this.enter(item.id);
    });
  }

  private async enter(invitationId: string): Promise<void> {
    let lobbyId: string | null = null;
    const result = await this.lobbySwitch.join(async () => {
      const accepted = await this.lobbyService.acceptInvite(invitationId);
      if (accepted.ok) lobbyId = accepted.value;
      return accepted;
    });
    // Lieber geblieben: Die Einladung bleibt in den Mitteilungen
    if (!result) return;
    void this.notifications.reload();
    if (!result.ok) this.appErrors.report(result.message);
    else if (lobbyId) void this.router.navigate(['/multiplayer', lobbyId]);
  }
}
