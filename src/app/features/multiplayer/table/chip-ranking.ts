import {
  booleanAttribute,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { SessionService } from '../../../services/session.service';
import { supabase } from '../../../supabase.client';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { lobbyFailure } from '../multiplayer-lobby.service';
import { formatMoney } from '../blackjack/blackjack.model';
import { PlayerCardTrigger } from './player-card';
import type { GameMenuItem } from './game-stage';

export interface RankedPlayer {
  user_id: string;
  name: string;
  username: string;
  chips: number;
  // Gleich viele Chips = gleicher Platz
  place: number;
  friend: boolean;
}

// Antwort von chip_ranking(): die ersten 100, dazu immer man selbst und die eigenen Freunde
export interface ChipRanking {
  // false: in den Einstellungen ausgeblendet
  listed: boolean;
  played: boolean;
  total: number;
  players: RankedPlayer[];
}

// Untertitel und Platz für die Kachel
export function rankingSummary(
  ranking: ChipRanking,
  userId: string | undefined,
): { sub: string; place: number | null } {
  const me = ranking.players.find((player) => player.user_id === userId);
  if (me) {
    return { sub: `${formatMoney(me.chips)} Chips · ${ranking.total} Spieler`, place: me.place };
  }
  return {
    sub: ranking.played
      ? 'Du bist ausgeblendet'
      : 'Spiele Blackjack oder Roulette, dann bist du dabei',
    place: null,
  };
}

// Alle Konten, die schon um Chips gespielt haben, nach Guthaben
@Component({
  selector: 'app-chip-ranking-dialog',
  imports: [AvatarColorPipe, InitialsPipe, MatButtonModule, MatDialogModule, PlayerCardTrigger],
  template: `
    <h2 mat-dialog-title>Chip-Rangliste</h2>
    <mat-dialog-content>
      <div class="ui-segmented" role="group" aria-label="Wen anzeigen">
        <button type="button" [attr.aria-pressed]="!friends()" (click)="friends.set(false)">
          Alle
        </button>
        <button type="button" [attr.aria-pressed]="friends()" (click)="friends.set(true)">
          Freunde
        </button>
      </div>

      @if (ranking(); as data) {
        @if (players().length) {
          <ol class="list">
            @for (player of players(); track player.user_id) {
              @let me = player.user_id === userId();
              <li class="player" [class.me]="me" [attr.aria-current]="me || null">
                <span class="place" [attr.data-place]="player.place">{{ player.place }}</span>
                <span
                  class="avatar"
                  [appPlayerCard]="player"
                  [style.--avatar]="player.username | avatarColor"
                  >{{ player.name | initials }}</span
                >
                <span class="who">
                  <strong>{{ player.name }}</strong>
                  <span>{{ me ? 'Du' : '@' + player.username }}</span>
                </span>
                <span class="chips">{{ text(player.chips) }}</span>
              </li>
            }
          </ol>
        } @else {
          <p>
            {{
              friends()
                ? 'Von deinen Freunden hat noch niemand um Chips gespielt.'
                : 'Hier hat noch niemand um Chips gespielt.'
            }}
          </p>
        }
        <p class="hint">
          @if (!data.listed) {
            Du bist ausgeblendet. Einschalten kannst du dich in den Einstellungen.
          } @else if (!data.played) {
            Spiele einmal Blackjack oder Roulette, dann stehst du auch hier.
          } @else {
            Es zählt das Guthaben. Ausblenden kannst du dich in den Einstellungen.
          }
        </p>
      } @else if (!error()) {
        <div class="ui-skeleton loading" aria-label="Wird geladen"></div>
      }
      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button type="button" mat-dialog-close>Schließen</button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ui-segmented {
      flex: none;
    }

    .list {
      flex: 0 1 auto;
      min-height: 112px;
      max-height: 392px;
      margin: 0;
      padding: 0;
      overflow-y: auto;
      border-radius: var(--radius-large);
      background: var(--color-fill);
      list-style: none;
    }

    .player {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 56px;
      box-sizing: border-box;
      padding: 6px 14px 6px 10px;
      color: var(--color-text);
    }

    // Der eigene Platz bleibt beim Scrollen oben bzw. unten stehen
    .me {
      position: sticky;
      top: 0;
      bottom: 0;
      z-index: 1;
      border-radius: var(--radius-large);
      background: color-mix(in srgb, var(--color-primary) 26%, var(--color-dialog-surface));
    }

    .place {
      display: grid;
      flex: none;
      place-items: center;
      min-width: 30px;
      height: 30px;
      box-sizing: border-box;
      padding: 0 4px;
      border-radius: 999px;
      font-size: 14px;
      font-variant-numeric: tabular-nums;
      font-weight: 800;
    }

    .place[data-place='1'] {
      background: #f5c84b;
      color: #2a1d00;
    }

    .place[data-place='2'] {
      background: #c9d0da;
      color: #1d232c;
    }

    .place[data-place='3'] {
      background: #d59563;
      color: #2b1400;
    }

    .avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--avatar);
      color: #fff;
      font-size: 13px;
      font-weight: 700;
    }

    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      line-height: 1.3;
    }

    .who > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .who span,
    .hint {
      color: var(--color-text-muted);
      font-size: 13px;
    }

    .chips {
      flex: none;
      font-variant-numeric: tabular-nums;
      font-weight: 700;
    }

    p {
      margin: 0;
      line-height: 1.45;
    }

    .error {
      color: var(--color-danger-light);
      font-size: 14px;
      font-weight: 600;
    }

    .loading {
      height: 224px;
      border-radius: var(--radius-large);
    }

    // Handy quer: der Platz gehört der Liste
    @media (max-height: 480px) {
      .hint {
        display: none;
      }

      .player {
        min-height: 48px;
      }
    }
  `,
})
export class ChipRankingDialog {
  private readonly session = inject(SessionService);
  readonly userId = computed(() => this.session.user()?.id);
  // null = lädt noch
  readonly ranking = signal<ChipRanking | null>(null);
  readonly error = signal<string | null>(null);
  readonly friends = signal(false);
  readonly text = formatMoney;

  readonly players = computed(() => {
    const players = this.ranking()?.players ?? [];
    return this.friends()
      ? players.filter((player) => player.friend || player.user_id === this.userId())
      : players;
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    const { data, error } = await supabase.rpc('chip_ranking');
    if (error) {
      this.error.set(lobbyFailure('Rangliste konnte nicht geladen werden.', error).message);
      return;
    }
    this.ranking.set(data as ChipRanking);
  }
}

// Ganz oben im ⋮-Menü von Blackjack und Roulette
export const RANKING_ITEM: GameMenuItem = {
  id: 'ranking',
  icon: 'emoji_events',
  label: 'Chip-Rangliste',
  sub: 'Wer hat die meisten Chips?',
};

export function openChipRanking(dialog: MatDialog): void {
  dialog.open(ChipRankingDialog, { width: '420px', maxWidth: '92vw', autoFocus: 'dialog' });
}

// Kachel mit dem eigenen Platz (Home, Profil, Multiplayer); ein Tipp öffnet die Rangliste.
// Nur mit Konto und freigeschaltetem Multiplayer, sonst zeigt sie nichts.
@Component({
  selector: 'app-chip-ranking-tile',
  imports: [MatIconModule, RouterLink],
  template: `
    @if (big()) {
      @if (session.initialized() && !userId()) {
        <a class="ui-way" style="--tile: var(--tile-orange)" routerLink="/profile/auth">
          <mat-icon aria-hidden="true">person_add</mat-icon>
          <strong>Anmelden</strong>
          <span>Freunde, Chips, Statistik</span>
        </a>
      } @else if (hidden()) {
        <a class="ui-way" style="--tile: var(--tile-orange)" routerLink="/profile/stats">
          <mat-icon aria-hidden="true">insights</mat-icon>
          <strong>Statistik</strong>
          <span>Siege, Serien, Rekorde</span>
        </a>
      } @else {
        <button
          type="button"
          class="ui-way"
          style="--tile: var(--tile-orange)"
          [disabled]="!userId()"
          (click)="open()"
        >
          <mat-icon aria-hidden="true">emoji_events</mat-icon>
          <strong>Rangliste</strong>
          <span>{{ short() }}</span>
        </button>
      }
    } @else if (userId() && !hidden()) {
      <div class="ui-group ui-group--icons">
        <button type="button" class="ui-row" (click)="open()">
          <span class="ui-row-icon" style="--tile: var(--tile-orange)">
            <mat-icon aria-hidden="true">emoji_events</mat-icon>
          </span>
          <span class="ui-row-text">
            <span class="ui-row-title">Chip-Rangliste</span>
            <span class="ui-row-sub">
              @if (summary(); as own) {
                {{ own.sub }}
              } @else if (failed()) {
                Wer hat die meisten Chips?
              } @else {
                <span class="ui-skeleton line" aria-label="Wird geladen"></span>
              }
            </span>
          </span>
          @if (summary()?.place; as place) {
            <strong class="place">Platz {{ place }}</strong>
          }
          <mat-icon class="ui-chevron" aria-hidden="true">chevron_right</mat-icon>
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    .place {
      flex: none;
      color: var(--color-primary-light);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .line {
      display: inline-block;
      width: 140px;
      height: 12px;
    }
  `,
})
export class ChipRankingTile {
  readonly session = inject(SessionService);
  private readonly dialog = inject(MatDialog);
  readonly userId = computed(() => this.session.user()?.id);
  readonly summary = signal<ReturnType<typeof rankingSummary> | null>(null);
  readonly failed = signal(false);
  // Multiplayer nicht freigeschaltet
  readonly hidden = signal(false);
  // Große Kachel für den Homescreen; ohne Rangliste steht dort etwas anderes statt einer Lücke
  readonly big = input(false, { transform: booleanAttribute });
  readonly short = computed(() => {
    const own = this.summary();
    return own?.place
      ? `Platz ${own.place} · ${own.sub.split(' · ')[0]}`
      : 'Wer hat die meisten Chips?';
  });

  constructor() {
    effect(() => {
      const userId = this.userId();
      this.summary.set(null);
      this.failed.set(false);
      this.hidden.set(false);
      if (userId) void this.load(userId);
    });
  }

  open(): void {
    openChipRanking(this.dialog);
  }

  private async load(userId: string): Promise<void> {
    const { data, error } = await supabase.rpc('chip_ranking');
    if (this.userId() !== userId) return;
    if (error) {
      this.hidden.set(error.code === '42501');
      this.failed.set(true);
      return;
    }
    this.summary.set(rankingSummary(data as ChipRanking, userId));
  }
}
