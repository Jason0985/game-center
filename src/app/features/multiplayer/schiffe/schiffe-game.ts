import { Component, computed, inject, input, output } from '@angular/core';
import { GameStage } from '../table/game-stage';
import { ABORT_MESSAGE, injectTableGame } from '../table/table-game';
import { SchiffeBoard } from './schiffe-board';
import { SchiffeService } from './schiffe.service';
import {
  SCHIFFE_PLACE_SKIP_AFTER_S,
  SCHIFFE_RULES,
  SCHIFFE_SKIP_AFTER_S,
  Ship,
  SvGame,
} from './schiffe.model';

// Lädt das Spiel einer gestarteten Lobby und hält es per Realtime aktuell. Keine Zugzeit;
// nur der Host kann nach SCHIFFE_SKIP_AFTER_S überspringen. Den Endstand zeigt das Brett.
@Component({
  selector: 'app-schiffe-game',
  imports: [GameStage, SchiffeBoard],
  template: `
    <app-game-stage
      gameTitle="Schiffe versenken"
      [subtitle]="subtitle()"
      [players]="game() ? playerCount() : null"
      [loading]="loading()"
      [hasGame]="!!game()"
      [isHost]="isHost()"
      [busy]="busy()"
      [skipName]="canSkip() ? table.activeName() : null"
      [waitingClock]="table.waitingClock()"
      [finished]="game()?.status === 'finished'"
      endLabel="Spiel abbrechen"
      endHint="Zählt nicht · zurück in die Lobby"
      [rules]="rules"
      (skip)="table.skip(game()!)"
      (endGame)="table.endGame(game()!)"
      (leave)="leave.emit($event)"
      (backToLobby)="table.backToLobby()"
    >
      @if (game(); as g) {
        <app-schiffe-board
          [game]="g"
          [userId]="userId()"
          [busy]="busy()"
          [isHost]="isHost()"
          (place)="place(g, $event)"
          (shoot)="shoot(g, $event)"
          (backToLobby)="table.backToLobby()"
        />
      }
    </app-game-stage>
  `,
})
export class SchiffeGameView {
  private readonly schiffe = inject(SchiffeService);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  // Host ist zurück in der Warte-Lobby (die Lobby lädt dann neu)
  readonly returned = output<void>();
  // Spiel verlassen bzw. (Host) Lobby schließen; Bestätigung macht die Lobby.
  // true: das Spiel ist schon vorbei
  readonly leave = output<boolean>();

  readonly table = injectTableGame<SvGame>({
    service: this.schiffe,
    lobbyId: this.lobbyId,
    hostUserId: this.hostUserId,
    userId: this.userId,
    returned: this.returned,
    title: 'Schiffe versenken',
    skipAfterS: SCHIFFE_SKIP_AFTER_S,
    skipMessage: 'Der Tisch stellt zufällig auf bzw. schießt zufällig, bis der andere dran ist.',
    // Beim Aufstellen gilt, wer als Einziger noch fehlt
    activeSeat: (game) => {
      if (game.phase === 'shoot') return game.turn_seat;
      const open = game.players.filter((player) => !player.ready);
      return open.length === 1 ? open[0].seat : null;
    },
    endMessage: () => ABORT_MESSAGE,
    abort: true,
  });
  readonly isHost = this.table.isHost;
  readonly game = this.table.game;
  readonly loading = this.table.loading;
  readonly busy = this.table.busy;
  readonly playerCount = this.table.playerCount;
  readonly rules = { title: 'Schiffe versenken – Regeln', rules: SCHIFFE_RULES };

  // Aufstellen dauert länger; der Host selbst muss fertig sein
  readonly canSkip = computed(() => {
    const game = this.game();
    if (!this.table.canSkip() || !game) return false;
    if (game.phase === 'shoot') return true;
    return (
      this.table.waitingSeconds() >= SCHIFFE_PLACE_SKIP_AFTER_S &&
      !!game.players.find((player) => player.user_id === this.userId())?.ready
    );
  });

  readonly subtitle = computed(() => {
    const game = this.game();
    if (!game) return null;
    if (game.status === 'finished') return 'Spiel beendet';
    if (game.phase === 'place') return 'Schiffe aufstellen';
    return this.table.mySeat() === game.turn_seat
      ? 'Du bist dran'
      : `${this.table.activeName()} ist dran`;
  });

  async place(game: SvGame, fleet: Ship[]): Promise<void> {
    await this.table.run(() => this.schiffe.place(game.id, fleet));
  }

  // Bezieht sich auf den angezeigten Stand; ist das Spiel schon weiter, ignoriert die Datenbank ihn
  async shoot(game: SvGame, cell: number): Promise<void> {
    await this.table.run(() => this.schiffe.shoot(game, cell));
  }
}
