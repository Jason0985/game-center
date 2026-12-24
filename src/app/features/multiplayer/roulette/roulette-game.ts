import { Component, computed, inject, input, output } from '@angular/core';
import { GameStage } from '../table/game-stage';
import { injectFinalDelay, injectTableGame, injectTableHistory } from '../table/table-game';
import { RouletteBoard } from './roulette-board';
import { RouletteFinal } from './roulette-final';
import { RouletteService } from './roulette.service';
import {
  describeEvent,
  eventIcon,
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
  imports: [GameStage, RouletteBoard, RouletteFinal],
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
      [lastEvent]="lastEvent()"
      [historyNew]="historyNew()"
      (endGame)="table.endGame(game()!)"
      (leave)="leave.emit($event)"
      (backToLobby)="table.backToLobby()"
      (history)="openHistory()"
    >
      @if (game(); as g) {
        @if (showFinal()) {
          <app-roulette-final
            [game]="g"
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
            (unready)="unready(g)"
          />
        }
      }
    </app-game-stage>
  `,
})
export class RouletteGameView {
  private readonly roulette = inject(RouletteService);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  readonly returned = output<void>();
  readonly leave = output<boolean>();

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
  readonly rules = { title: 'Roulette – Regeln', rules: ROULETTE_RULES };

  readonly subtitle = computed(() => {
    const game = this.game();
    if (!game) return null;
    if (game.status === 'finished') return 'Spiel beendet';
    const active = game.players.filter((player) => player.state === 'active');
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

  openHistory(): void {
    this.history.open();
  }
}
