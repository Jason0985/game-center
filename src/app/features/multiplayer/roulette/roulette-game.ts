import { Component, computed, inject, input, output } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { injectBroke } from '../table/chip-refill';
import { openChipRanking, RANKING_ITEM } from '../table/chip-ranking';
import { openChipShare } from '../table/chip-share';
import { GameMenuItem, GameStage } from '../table/game-stage';
import { injectFinalDelay, injectTableGame, injectTableHistory } from '../table/table-game';
import { RouletteBoard } from './roulette-board';
import { ChipFinal } from '../table/chip-final';
import { RouletteService } from './roulette.service';
import {
  describeEvent,
  eventIcon,
  isBroke,
  RouletteBets,
  RouletteEvent,
  RouletteGame,
  ROULETTE_RULES,
} from './roulette.model';

// Endet das Spiel, bleibt der Tisch kurz stehen
const FINAL_DELAY_MS = 1500;

// Lädt das Spiel einer gestarteten Lobby und hält es per Realtime aktuell. Keine Uhren: der
// Server dreht, sobald alle am Tisch bereit sind; den Kessel animiert das Tableau.
@Component({
  selector: 'app-roulette-game',
  imports: [GameStage, RouletteBoard, ChipFinal],
  template: `
    <app-game-stage
      gameTitle="Roulette"
      [subtitle]="subtitle()"
      [players]="game() ? playerCount() : null"
      [loading]="loading()"
      [hasGame]="!!game()"
      [scroll]="showFinal()"
      [isHost]="isHost()"
      [busy]="busy()"
      [skipName]="null"
      [finished]="game()?.status === 'finished'"
      endHint="Offene Einsätze gehen zurück · zum Endstand"
      [rules]="rules"
      [menuItems]="menuItems()"
      [topItem]="isGuest() ? null : rankingItem"
      (menuItem)="menu($event)"
      [lastEvent]="lastEvent()"
      [historyNew]="historyNew()"
      (endGame)="table.endGame(game()!)"
      (leave)="leave.emit($event)"
      (backToLobby)="table.backToLobby()"
      (history)="openHistory()"
    >
      @if (game(); as g) {
        @if (showFinal()) {
          <app-chip-final
            [game]="g"
            [roundLabel]="['Dreh', 'Drehs']"
            [userId]="userId()"
            [isHost]="isHost()"
            [busy]="busy()"
            (backToLobby)="table.backToLobby()"
          />
        } @else {
          <app-roulette-board
            [game]="g"
            [userId]="userId()"
            [busy]="busy() || g.status !== 'playing'"
            (ready)="ready(g, $event)"
            [refillIn]="broke.refillIn()"
            (unready)="unready(g)"
            (broke)="broke.show()"
            (toLobby)="toLobby()"
          />
        }
      }
    </app-game-stage>
  `,
})
export class RouletteGameView {
  private readonly roulette = inject(RouletteService);
  private readonly dialog = inject(MatDialog);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  readonly isGuest = input(false);
  readonly returned = output<void>();
  readonly leave = output<boolean>();
  // Pleite zurück in die Lobby, während das Spiel weiterläuft; Wert: wann es neue Chips gibt
  readonly away = output<string | null>();

  readonly table = injectTableGame<RouletteGame>({
    service: this.roulette,
    lobbyId: this.lobbyId,
    hostUserId: this.hostUserId,
    userId: this.userId,
    returned: this.returned,
    title: 'Roulette',
    skipAfterS: 3600,
    skipMessage: '',
    endMessage: () => 'Offene Einsätze gehen zurück. Danach wird der Endstand angezeigt.',
  });
  readonly isHost = this.table.isHost;
  readonly game = this.table.game;
  readonly loading = this.table.loading;
  readonly busy = this.table.busy;
  readonly playerCount = this.table.playerCount;
  readonly showFinal = injectFinalDelay(
    computed(() => this.game()?.status ?? null),
    FINAL_DELAY_MS,
  );
  // Pleite: Fenster, Wartezeit und Auffüllen. Allein endet das Spiel gleich, sonst geht nur man
  // selbst in die Lobby und die anderen spielen weiter.
  readonly broke = injectBroke({
    game: this.game,
    userId: this.userId,
    now: this.table.now,
    guest: this.isGuest,
    reload: () => void this.table.load(),
    toLobby: () => void this.toLobby(),
  });
  readonly rules = { title: 'Roulette – Regeln', rules: ROULETTE_RULES };

  readonly rankingItem = RANKING_ITEM;
  readonly menuItems = computed((): GameMenuItem[] =>
    this.isGuest()
      ? []
      : [
          {
            id: 'chips',
            icon: 'redeem',
            label: 'Chips schenken',
            sub: 'Oder jemanden darum bitten',
          },
        ],
  );

  readonly subtitle = computed(() => {
    const game = this.game();
    if (!game) return null;
    if (game.status === 'finished') return 'Spiel beendet';
    const active = game.players.filter((player) => player.state === 'active' && !isBroke(player));
    const ready = active.filter((player) => player.ready).length;
    return `Dreh ${game.round_no} · ${ready}/${active.length} bereit`;
  });

  private readonly history = injectTableHistory<RouletteEvent>({
    log: computed(() => this.game()?.round_log ?? []),
    now: this.table.now,
    describe: (event) => ({
      ...eventIcon(event),
      text: describeEvent(event, this.game()?.players ?? [], this.table.mySeat()),
    }),
    // Ton und Haptik spielt das Tableau, wenn die Kugel liegt
    cue: () => null,
  });
  readonly lastEvent = this.history.lastEvent;
  readonly historyNew = this.history.historyNew;

  async ready(game: RouletteGame, bets: RouletteBets): Promise<void> {
    await this.table.run(() => this.roulette.ready(game, bets));
  }

  async unready(game: RouletteGame): Promise<void> {
    await this.table.run(() => this.roulette.unready(game));
  }

  async toLobby(): Promise<void> {
    const game = this.game();
    if (!game) return;
    if (!this.isHost() || this.playerCount() > 1) {
      this.away.emit(this.broke.refillAt());
      return;
    }
    if (await this.table.run(() => this.roulette.endGame(game.id))) await this.table.backToLobby();
  }

  menu(id: string): void {
    if (id === RANKING_ITEM.id) openChipRanking(this.dialog);
    else openChipShare(this.dialog, { mode: 'give' });
  }

  openHistory(): void {
    this.history.open();
  }
}
