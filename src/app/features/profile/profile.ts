import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../services/session.service';
import { FriendRelation, FriendsService } from '../../services/friends.service';
import { ToastService } from '../../services/toast.service';
import { Profile as UserProfile } from './profile.model';
import { ProfileEditDialog, ProfileEditDialogData } from './profile-edit-dialog';
import { AvatarColorPipe, InitialsPipe } from '../../ui/avatar.pipes';
import { ChipRankingTile } from '../multiplayer/table/chip-ranking';
import { computeStats, GameResultsService, GameStats } from './stats/game-stats';

// Spielerkarte mit den wichtigsten Zahlen und vier Kacheln: Freunde, Rangliste, Statistik und
// Einstellungen (dort auch Rechtliches, Abmelden und Konto löschen)
@Component({
  selector: 'app-profile',
  imports: [MatIcon, RouterLink, InitialsPipe, AvatarColorPipe, ChipRankingTile],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly friendsService = inject(FriendsService);
  private readonly resultsService = inject(GameResultsService);
  private readonly dialog = inject(MatDialog);
  private readonly toastService = inject(ToastService);
  readonly session = inject(SessionService);
  // Ohne Konto: nur Anmelden und Einstellungen
  readonly guestView = computed(() => this.session.initialized() && !this.session.isLoggedIn());
  // undefined = lädt noch, null = nicht geladen (Fehler)
  readonly stats = signal<GameStats | null | undefined>(undefined);
  readonly winRate = computed(() => {
    const rate = this.stats()?.winRate;
    return rate == null ? '–' : `${Math.round(rate * 100)} %`;
  });
  private readonly relations = signal<FriendRelation[] | null | undefined>(undefined);
  // Offene Anfragen an mich
  readonly requests = computed(
    () => (this.relations() ?? []).filter((r) => r.status === 'pending' && !r.outgoing).length,
  );
  readonly friendsText = computed(() => {
    const relations = this.relations();
    if (relations === undefined) return 'Wird geladen …';
    const count = relations?.filter((relation) => relation.status === 'accepted').length;
    if (!count) return 'Finden und einladen';
    return count === 1 ? '1 Freund' : `${count} Freunde`;
  });

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      if (!userId) return;
      void this.friendsService.getRelations(userId).then((relations) => {
        if (this.session.user()?.id === userId) this.relations.set(relations);
      });
      void this.resultsService.getResults(userId).then((results) => {
        if (this.session.user()?.id === userId) {
          this.stats.set(results ? computeStats(results) : null);
        }
      });
    });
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
