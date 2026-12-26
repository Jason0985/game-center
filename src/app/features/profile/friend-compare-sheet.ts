import { Component, computed, inject, signal } from '@angular/core';
import {
  MAT_BOTTOM_SHEET_DATA,
  MatBottomSheet,
  MatBottomSheetRef,
} from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { FriendsService, HeadToHead } from '../../services/friends.service';
import { AvatarColorPipe, InitialsPipe } from '../../ui/avatar.pipes';
import { gameOf } from '../multiplayer/lobby.model';
import { openChipShare } from '../multiplayer/table/chip-share';

export interface FriendCompareSheetData {
  friendId: string;
  name: string;
  username: string;
  myName: string;
  // Zeigt „Freund entfernen“; das Sheet schließt dann mit 'remove'
  removable?: boolean;
}

const dayFormat = new Intl.DateTimeFormat('de-DE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

// Direktvergleich mit einem Freund: gemeinsame Online-Spiele, Siege beider und je Spiel
@Component({
  selector: 'app-friend-compare-sheet',
  imports: [MatIconModule, InitialsPipe, AvatarColorPipe],
  template: `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2>Direktvergleich</h2>
      <button type="button" class="ui-close" aria-label="Schließen" (click)="sheet.dismiss()">
        <span class="material-symbols-rounded" aria-hidden="true">close</span>
      </button>
    </div>

    <div class="duel">
      <span class="side">
        <span class="avatar" [style.--avatar]="data.myName | avatarColor">{{
          data.myName | initials
        }}</span>
        <span class="who">Du</span>
      </span>
      <span class="score" aria-live="polite">
        @if (h2h(); as h) {
          <strong>{{ h.my_wins }}</strong
          ><span>:</span><strong>{{ h.their_wins }}</strong>
        } @else {
          <span class="muted">–</span>
        }
      </span>
      <span class="side">
        <span class="avatar" [style.--avatar]="data.username | avatarColor">{{
          data.name | initials
        }}</span>
        <span class="who">{{ data.name }}</span>
      </span>
    </div>

    <button type="button" class="ui-pill-btn gift" (click)="giveChips()">Chips schenken</button>

    @if (loading()) {
      <p class="message">Vergleich wird geladen …</p>
    } @else if (failed()) {
      <p class="message">Der Vergleich konnte nicht geladen werden.</p>
    } @else if (h2h(); as h) {
      @if (!h.played) {
        <p class="message">
          Ihr habt noch kein Online-Spiel zusammen gespielt. Lade {{ data.name }} in deine nächste
          Lobby ein!
        </p>
      } @else {
        <p class="summary">
          {{ h.played }} {{ h.played === 1 ? 'gemeinsames Spiel' : 'gemeinsame Spiele' }} ·
          {{ h.ahead }}× vor {{ data.name }}, {{ h.behind }}× dahinter
          @if (lastPlayed(); as last) {
            <br />Zuletzt am {{ last }}
          }
        </p>
        <div class="group">
          @for (game of games(); track game.key) {
            <div class="row">
              <span class="tile" [style.--tile]="game.tile">
                <mat-icon aria-hidden="true">{{ game.icon }}</mat-icon>
              </span>
              <span class="row-text">
                <span class="row-title">{{ game.name }}</span>
                <span class="row-sub">{{ game.played }}× gespielt</span>
              </span>
              <span
                class="row-score"
                [class.lead]="game.myWins > game.theirWins"
                [class.behind]="game.myWins < game.theirWins"
                >{{ game.myWins }} : {{ game.theirWins }}</span
              >
            </div>
          }
        </div>
        <p class="hint">Zählt Siege in Online-Spielen, die ihr zusammen gespielt habt.</p>
      }
    }

    @if (data.removable) {
      <button type="button" class="remove" (click)="sheet.dismiss('remove')">
        Freund entfernen
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 18px;
      max-height: 88dvh;
      box-sizing: border-box;
      padding: 8px 16px calc(24px + env(safe-area-inset-bottom, 0px));
      overflow-y: auto;
      color: var(--color-text);
      font-family: var(--font-sans);
      letter-spacing: normal;
    }
    .duel {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      gap: 8px;
    }
    .side {
      display: grid;
      justify-items: center;
      gap: 6px;
      min-width: 0;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: var(--avatar);
      color: #fff;
      font-weight: 700;
      font-size: 18px;
    }
    .who {
      max-width: 100%;
      overflow: hidden;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .score {
      display: flex;
      align-items: baseline;
      gap: 6px;
      font-family: var(--font-rounded);
      font-size: 40px;
      font-variant-numeric: tabular-nums;
    }
    .score span {
      color: var(--color-text-muted);
    }
    .gift {
      align-self: center;
      flex: none;
    }
    .remove {
      align-self: center;
      flex: none;
      min-height: 44px;
      padding: 0 16px;
      border: 0;
      background: none;
      color: var(--color-danger-light);
      font: inherit;
      font-size: 15px;
      cursor: pointer;
    }
    .message,
    .summary,
    .hint {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 15px;
      line-height: 1.4;
      text-align: center;
    }
    .hint {
      font-size: 13px;
    }
    .group {
      overflow: hidden;
      border-radius: var(--radius-large);
      background: var(--color-surface-raised);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 8px 14px;
    }
    .row + .row {
      box-shadow: inset 0 0.5px 0 var(--color-border);
    }
    .tile {
      display: grid;
      flex: none;
      place-items: center;
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: var(--tile);
      color: #fff;
    }
    .row-text {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
    }
    .row-title {
      font-weight: 600;
    }
    .row-sub {
      color: var(--color-text-muted);
      font-size: 13px;
    }
    .row-score {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .row-score.lead {
      color: var(--color-success-light);
    }
    .row-score.behind {
      color: var(--color-danger-light);
    }
  `,
})
export class FriendCompareSheet {
  private readonly friends = inject(FriendsService);
  readonly data = inject<FriendCompareSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);
  private readonly dialog = inject(MatDialog);

  readonly h2h = signal<HeadToHead | null>(null);
  readonly loading = signal(true);
  readonly failed = signal(false);

  readonly games = computed(() =>
    (this.h2h()?.games ?? []).map((game) => {
      const info = gameOf(game.game_key);
      return {
        key: game.game_key,
        name: info?.name ?? game.game_key,
        icon: info?.icon ?? 'casino',
        tile: info?.tile ?? 'var(--tile-gray)',
        played: game.played,
        myWins: game.my_wins,
        theirWins: game.their_wins,
      };
    }),
  );

  readonly lastPlayed = computed(() => {
    const last = this.h2h()?.last_played;
    return last ? dayFormat.format(new Date(last)) : null;
  });

  giveChips(): void {
    openChipShare(this.dialog, { mode: 'give', userId: this.data.friendId });
  }

  constructor() {
    void this.friends.headToHead(this.data.friendId).then((result) => {
      this.loading.set(false);
      if (result) this.h2h.set(result);
      else this.failed.set(true);
    });
  }
}

export function openFriendCompare(
  sheet: MatBottomSheet,
  data: FriendCompareSheetData,
): MatBottomSheetRef<FriendCompareSheet, 'remove'> {
  return sheet.open<FriendCompareSheet, FriendCompareSheetData, 'remove'>(FriendCompareSheet, {
    data,
    panelClass: 'app-sheet-panel',
    backdropClass: 'app-sheet-backdrop',
    ariaLabel: `Direktvergleich mit ${data.name}`,
    autoFocus: 'dialog',
  });
}
