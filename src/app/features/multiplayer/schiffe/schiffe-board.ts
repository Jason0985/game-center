import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FeedbackService } from '../../../services/feedback.service';
import { PlayerCardTrigger } from '../table/player-card';
import { TableDecor } from '../table/table-decor';
import {
  cellName,
  cellsOf,
  fits,
  fleetState,
  randomFleet,
  rotateShip,
  SEA_SIZE,
  Ship,
  shipAt,
  SvGame,
  waterAround,
} from './schiffe.model';
import { SeaBoard, SeaPoint } from './sea-board';

// Spielansicht: beim Aufstellen das eigene Feld groß, danach das des Gegners, das eigene klein im
// Bedienfeld (hochkant unten, quer daneben).
@Component({
  selector: 'app-schiffe-board',
  imports: [PlayerCardTrigger, SeaBoard, TableDecor],
  templateUrl: './schiffe-board.html',
  styleUrl: './schiffe-board.scss',
})
export class SchiffeBoard {
  private readonly feedback = inject(FeedbackService);

  readonly game = input.required<SvGame>();
  readonly userId = input.required<string>();
  readonly busy = input(false);
  readonly isHost = input(false);

  readonly place = output<Ship[]>();
  readonly shoot = output<number>();
  readonly backToLobby = output<void>();

  // Zuschauer sehen das Spiel wie der erste Platz (ohne Schiffe)
  readonly me = computed(
    () =>
      this.game().players.find((player) => player.user_id === this.userId()) ??
      this.game().players[0],
  );
  readonly enemy = computed(() => this.game().players.find((p) => p !== this.me())!);
  readonly playing = computed(() => this.me().user_id === this.userId());
  readonly finished = computed(() => this.game().status === 'finished');
  readonly placing = computed(() => !this.finished() && this.game().phase === 'place');
  readonly myTurn = computed(
    () => !this.finished() && this.playing() && this.game().turn_seat === this.me().seat,
  );

  // --- Aufstellen ---------------------------------------------------------------------------

  // Startet mit einer gültigen Zufallsaufstellung
  readonly draft = signal<Ship[]>(randomFleet());
  private readonly grabbed = signal<{
    index: number;
    from: Ship;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);
  readonly held = computed(() => this.grabbed()?.index ?? null);
  readonly bad = computed(() => {
    const index = this.held();
    const fleet = this.draft();
    return index !== null && !fits(fleet[index], without(fleet, index)) ? index : null;
  });
  readonly canPlace = computed(() => this.placing() && this.playing() && !this.me().ready);

  private readonly fleetOf = (userId: string) =>
    this.game().fleets.find((fleet) => fleet.user_id === userId)?.ships;
  readonly myShips = computed(() =>
    this.canPlace() ? this.draft().map(cellsOf) : (this.fleetOf(this.me().user_id) ?? []),
  );
  // Vom Gegner nur das Versenkte, am Ende alles
  readonly enemyShips = computed(() => this.fleetOf(this.enemy().user_id) ?? this.me().sunk);

  grab({ x, y }: SeaPoint): void {
    if (this.busy()) return;
    const fleet = this.draft();
    // Neben das Schiff getippt zählt auch: zwei Felder breite Ziele sind für Finger zu klein
    const near = (cells: number[]) =>
      Math.min(
        ...cells.map((c) =>
          Math.max(Math.abs((c % SEA_SIZE) - x), Math.abs(Math.floor(c / SEA_SIZE) - y)),
        ),
      );
    const distances = fleet.map((ship) => near(cellsOf(ship)));
    const best = Math.min(...distances);
    if (best > 1) return;
    const index = distances.indexOf(best);
    const from = fleet[index];
    this.grabbed.set({
      index,
      from,
      dx: x - (from.start % SEA_SIZE),
      dy: y - Math.floor(from.start / SEA_SIZE),
      moved: false,
    });
  }

  pull({ x, y }: SeaPoint): void {
    const hand = this.grabbed();
    if (!hand) return;
    const next = shipAt(hand.from, x - hand.dx, y - hand.dy);
    if (next.start === this.draft()[hand.index].start) return;
    this.set(hand.index, next);
    this.grabbed.set({ ...hand, moved: true });
  }

  drop(): void {
    const hand = this.grabbed();
    if (!hand) return;
    const bad = this.bad() !== null;
    this.grabbed.set(null);
    if (!hand.moved) this.turn(hand.index);
    else if (bad) {
      this.set(hand.index, hand.from);
      this.feedback.haptic('warning');
    } else this.feedback.haptic('tick');
  }

  // Finger weggenommen, ohne loszulassen (z. B. Anruf): zurück an den alten Platz
  letGo(): void {
    const hand = this.grabbed();
    if (hand) this.set(hand.index, hand.from);
    this.grabbed.set(null);
  }

  turnAt(cell: number): void {
    const index = this.draft().findIndex((ship) => cellsOf(ship).includes(cell));
    if (index >= 0 && !this.busy()) this.turn(index);
  }

  shuffle(): void {
    this.draft.set(randomFleet());
  }

  private turn(index: number): void {
    const turned = rotateShip(this.draft(), index);
    if (turned) this.set(index, turned);
    this.feedback.haptic(turned ? 'tick' : 'warning');
  }

  private set(index: number, ship: Ship): void {
    this.draft.update((fleet) => fleet.map((old, i) => (i === index ? ship : old)));
  }

  // --- Schießen -----------------------------------------------------------------------------

  readonly aimed = signal<number | null>(null);
  readonly water = computed(() => waterAround(this.me().sunk.flat()));
  readonly myWater = computed(() => waterAround(this.enemy().sunk.flat()));
  private readonly closed = computed(() => new Set([...this.me().shots, ...this.water()]));
  readonly canShoot = computed(() => this.myTurn() && !this.busy());

  // Finger zielt, solange er liegt; Loslassen schießt, neben dem Feld bricht ab
  aimAt({ x, y }: SeaPoint): void {
    if (!this.canShoot()) return;
    const inside = x >= 0 && y >= 0 && x < SEA_SIZE && y < SEA_SIZE;
    const cell = y * SEA_SIZE + x;
    this.aimed.set(inside && !this.closed().has(cell) ? cell : null);
  }

  fire(point: SeaPoint): void {
    this.aimAt(point);
    this.shootAt(this.aimed());
  }

  shootAt(cell: number | null): void {
    if (cell === null || !this.canShoot() || this.closed().has(cell)) return;
    this.aimed.set(cell);
    this.shoot.emit(cell);
  }

  readonly lastMine = computed(() => this.lastOf(this.me().seat));
  readonly lastEnemy = computed(() => this.lastOf(this.enemy().seat));
  private lastOf(seat: number): number | null {
    const shot = this.game().last_shot;
    return shot?.seat === seat ? shot.cell : null;
  }

  // --- Texte --------------------------------------------------------------------------------

  readonly seats = computed(() => {
    const game = this.game();
    return [this.me(), this.enemy()].map((player, i) => ({
      player,
      name: !i && this.playing() ? 'Du' : player.name,
      turn: !this.finished() && game.phase === 'shoot' && player.seat === game.turn_seat,
      winner: player.seat === game.winner_seat,
      // Eigene Schiffe, die der andere noch nicht versenkt hat
      fleet: fleetState((i ? this.me() : this.enemy()).sunk),
      afloat: 5 - (i ? this.me() : this.enemy()).sunk.length,
    }));
  });

  readonly headline = computed(() => {
    const game = this.game();
    const enemy = this.enemy().name;
    if (this.finished()) {
      const winner = game.players.find((player) => player.seat === game.winner_seat);
      if (!winner) return 'Spiel beendet';
      return winner === this.me() && this.playing() ? 'Du gewinnst!' : `${winner.name} gewinnt!`;
    }
    if (this.placing()) {
      return this.canPlace() ? 'Stell deine Schiffe auf' : `${enemy} stellt noch auf …`;
    }
    if (this.aimed() !== null) return `Ziel: ${cellName(this.aimed()!)}`;
    if (this.myTurn()) return 'Du bist dran';
    return `${game.players.find((p) => p.seat === game.turn_seat)?.name} ist dran`;
  });

  readonly detail = computed(() => {
    if (this.placing()) {
      if (!this.canPlace()) return 'Gleich geht es los.';
      return this.enemy().ready
        ? `${this.enemy().name} ist fertig. Ziehen verschiebt, Antippen dreht.`
        : 'Ziehen verschiebt, Antippen dreht.';
    }
    if (this.finished()) {
      const { shots, hits } = this.me();
      if (this.game().winner_seat === null)
        return 'Ein Spieler ist gegangen, das Spiel zählt nicht.';
      return this.playing() ? `${shots.length} Schüsse, ${hits.length} Treffer` : '';
    }
    const shot = this.game().last_shot;
    if (!shot) return this.myTurn() ? 'Tippe auf ein Feld, um zu schießen.' : '';
    const cell = cellName(shot.cell);
    const mine = this.playing() && shot.seat === this.me().seat;
    if (mine) {
      if (shot.sunk) return `${cell}: Versenkt! Schieß nochmal.`;
      return shot.hit ? `${cell}: Treffer! Schieß nochmal.` : `${cell}: Wasser`;
    }
    const name = this.game().players.find((p) => p.seat === shot.seat)?.name;
    if (shot.sunk) return `${name} versenkt ein Schiff (${cell})`;
    return shot.hit ? `${name} trifft ${cell}` : `${name} schießt daneben (${cell})`;
  });

  constructor() {
    // Schuss angekommen oder abgelehnt: Ziel weg
    let wasBusy = false;
    effect(() => {
      const busy = this.busy();
      if (wasBusy && !busy) {
        untracked(() => this.aimed.set(null));
      }
      wasBusy = busy;
    });

    // Rückmeldung für jeden neuen Schuss, auch vom Gegner (nicht beim Öffnen)
    let heard: number | null = null;
    effect(() => {
      const { shot_seq: seq, last_shot: shot, status } = this.game();
      if (heard !== null && seq > heard && shot) {
        untracked(() => {
          this.aimed.set(null);
          const mine = shot.seat === this.me().seat;
          if (status === 'finished') this.feedback.play(mine ? 'win' : 'bust');
          else if (shot.sunk) this.feedback.play('alert');
          else if (shot.hit) this.feedback.haptic(mine ? 'success' : 'warning');
        });
      }
      heard = seq;
    });
  }
}

const without = (fleet: readonly Ship[], index: number) => fleet.filter((_, i) => i !== index);
