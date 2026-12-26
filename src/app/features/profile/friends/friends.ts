import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../services/session.service';
import { FriendRelation, FriendsService } from '../../../services/friends.service';
import { ToastService } from '../../../services/toast.service';
import { AppErrorService } from '../../../services/app-error.service';
import { ConfirmationDialog, ConfirmationDialogData } from '../../../confirmation-dialog';
import { FriendAddDialog, FriendAddDialogData } from '../friend-add-dialog';
import { openFriendCompare } from '../friend-compare-sheet';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { SkeletonRows } from '../../../ui/skeleton-rows';

// Mit weniger Freunden sieht man alle auf einen Blick
const SEARCH_FROM = 8;

// Freunde und offene Anfragen; ein Tipp auf einen Freund öffnet den Direktvergleich
@Component({
  selector: 'app-friends',
  imports: [MatIcon, MatTooltip, RouterLink, InitialsPipe, AvatarColorPipe, SkeletonRows],
  templateUrl: './friends.html',
  styleUrl: './friends.scss',
})
export class Friends {
  private readonly friendsService = inject(FriendsService);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly toastService = inject(ToastService);
  private readonly appErrors = inject(AppErrorService);
  readonly session = inject(SessionService);
  readonly guestView = computed(() => this.session.initialized() && !this.session.isLoggedIn());
  private readonly relations = signal<FriendRelation[]>([]);
  readonly friendsLoading = signal(true);
  readonly friendFilter = signal('');

  readonly friends = computed(() =>
    this.relations()
      .filter((relation) => relation.status === 'accepted')
      .sort((a, b) => this.nameOf(a).localeCompare(this.nameOf(b), 'de')),
  );

  // Offene Anfragen: an mich (annehmen/ablehnen) und von mir (zurückziehen)
  readonly incoming = computed(() =>
    this.relations().filter((relation) => relation.status === 'pending' && !relation.outgoing),
  );
  readonly outgoing = computed(() =>
    this.relations().filter((relation) => relation.status === 'pending' && relation.outgoing),
  );
  // Gerade beantwortete Anfrage (Buttons sperren)
  readonly answering = signal<string | null>(null);

  readonly searchable = computed(() => this.friends().length >= SEARCH_FROM);
  readonly filteredFriends = computed(() => {
    const filter = this.searchable() ? this.friendFilter().trim().toLowerCase() : '';
    return filter
      ? this.friends().filter(
          ({ profile }) =>
            profile.username.toLowerCase().includes(filter) ||
            (profile.display_name ?? '').toLowerCase().includes(filter),
        )
      : this.friends();
  });

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      if (userId) void this.loadRelations(userId);
    });
  }

  openAddFriends(): void {
    const userId = this.session.user()?.id;
    if (!userId) {
      return;
    }

    this.dialog
      .open<FriendAddDialog, FriendAddDialogData>(FriendAddDialog, {
        data: { userId, relations: this.relations() },
        width: '380px',
      })
      .afterClosed()
      .subscribe(() => void this.loadRelations(userId));
  }

  async answerRequest(request: FriendRelation, accept: boolean): Promise<void> {
    if (this.answering()) return;
    this.answering.set(request.friendshipId);
    const result = await this.friendsService.answerRequest(request.friendshipId, accept);
    this.answering.set(null);

    if (!result.ok) {
      this.appErrors.report(result.message);
    } else if (accept) {
      this.toastService.success(
        'Anfrage angenommen',
        `${this.nameOf(request)} ist jetzt dein Freund.`,
      );
    }
    // Neu laden: angenommen = jetzt Freund, abgelehnt/veraltet = weg
    const userId = this.session.user()?.id;
    if (userId) await this.loadRelations(userId);
  }

  async withdrawRequest(request: FriendRelation): Promise<void> {
    if (this.answering()) return;
    this.answering.set(request.friendshipId);
    const result = await this.friendsService.removeFriendship(request.friendshipId);
    this.answering.set(null);
    if (!result.ok) this.appErrors.report(result.message);
    this.relations.update((relations) =>
      relations.filter((relation) => relation.friendshipId !== request.friendshipId),
    );
  }

  openCompare(friend: FriendRelation): void {
    const me = this.session.profile();
    const sheet = openFriendCompare(this.bottomSheet, {
      friendId: friend.profile.id,
      name: this.nameOf(friend),
      username: friend.profile.username,
      myName: me?.display_name || me?.username || 'Du',
      removable: true,
    });
    sheet.afterDismissed().subscribe((result) => {
      if (result === 'remove') this.removeFriend(friend);
    });
  }

  private removeFriend(friend: FriendRelation): void {
    const name = this.nameOf(friend);

    this.dialog
      .open<ConfirmationDialog, ConfirmationDialogData, boolean>(ConfirmationDialog, {
        data: {
          title: 'Freund entfernen?',
          message: `Möchtest du ${name} wirklich aus deinen Freunden entfernen? Ihr könnt euch später erneut eine Anfrage schicken.`,
          confirmLabel: 'Entfernen',
        },
      })
      .afterClosed()
      .subscribe(async (confirmed) => {
        if (!confirmed) return;

        const result = await this.friendsService.removeFriendship(friend.friendshipId);
        if (!result.ok) {
          this.appErrors.report(result.message);
          return;
        }

        this.relations.update((relations) =>
          relations.filter((relation) => relation.friendshipId !== friend.friendshipId),
        );
        this.toastService.success(
          'Freund entfernt',
          `${name} ist nicht mehr in deiner Freundesliste.`,
        );
      });
  }

  private nameOf(relation: FriendRelation): string {
    return relation.profile.display_name || relation.profile.username;
  }

  private async loadRelations(userId: string): Promise<void> {
    const relations = await this.friendsService.getRelations(userId);
    if (this.session.user()?.id !== userId) return; // inzwischen ausgeloggt/gewechselt

    this.friendsLoading.set(false);
    if (!relations) {
      this.appErrors.report('Deine Freunde konnten nicht geladen werden.');
      return;
    }

    this.relations.set(relations);
  }
}
