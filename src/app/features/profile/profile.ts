import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../services/session.service';
import { Friends } from './friends/friends';
import { EmailStatusService } from '../../services/email-status.service';
import { ToastService } from '../../services/toast.service';
import { Profile as UserProfile } from './profile.model';
import { EmailConfirmDialog } from './email-confirm-dialog';
import { ProfileEditDialog, ProfileEditDialogData } from './profile-edit-dialog';
import { AvatarColorPipe, InitialsPipe } from '../../ui/avatar.pipes';
import { ChipRankingTile } from '../multiplayer/table/chip-ranking';
import { computeStats, GameResultsService, GameStats } from './stats/game-stats';

// Name und wichtigste Zahlen, Wege zu Statistik, Rangliste und Einstellungen (dort auch
// Rechtliches, Abmelden und Konto löschen), darunter die Freunde
@Component({
  selector: 'app-profile',
  imports: [MatIcon, RouterLink, InitialsPipe, AvatarColorPipe, ChipRankingTile, Friends],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly resultsService = inject(GameResultsService);
  private readonly dialog = inject(MatDialog);
  private readonly toastService = inject(ToastService);
  readonly session = inject(SessionService);
  readonly emailStatus = inject(EmailStatusService);
  // Ohne Konto: nur Anmelden und Einstellungen
  readonly guestView = computed(() => this.session.initialized() && !this.session.isLoggedIn());
  // undefined = lädt noch, null = nicht geladen (Fehler)
  readonly stats = signal<GameStats | null | undefined>(undefined);
  readonly winRate = computed(() => {
    const rate = this.stats()?.winRate;
    return rate == null ? '–' : `${Math.round(rate * 100)} %`;
  });

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      if (!userId) return;
      void this.resultsService.getResults(userId).then((results) => {
        if (this.session.user()?.id === userId) {
          this.stats.set(results ? computeStats(results) : null);
        }
      });
    });
  }

  confirmEmail(): void {
    this.dialog.open(EmailConfirmDialog, { width: '400px' });
  }

  editDisplayName(): void {
    const userId = this.session.user()?.id;
    const profile = this.session.profile();
    if (!userId || !profile) {
      return;
    }

    this.dialog
      .open<ProfileEditDialog, ProfileEditDialogData, UserProfile>(ProfileEditDialog, {
        width: '380px',
        data: { userId, displayName: profile.display_name ?? '' },
      })
      .afterClosed()
      .subscribe((updated) => {
        if (updated) {
          this.session.setProfile(updated);
          this.toastService.success('Anzeigename gespeichert');
        }
      });
  }
}
