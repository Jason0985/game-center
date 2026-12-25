import { Component, computed, input } from '@angular/core';
import { AVATAR_COLORS, BACK_TILTS, cardCount } from '../table/table.model';
import { DurakPlayer } from './durak.model';
import { PlayerCardTrigger } from '../table/player-card';

// Rücken unter dem Schild: höchstens so viele, danach zählt nur die Zahl
const MAX_FAN = 10;

// Was ein Platz in diesem Angriff gerade ist (Chip unter dem Schild)
export type DurakSeatRole = 'attack' | 'defend' | 'taking' | 'passed' | 'out' | 'durak' | null;

const ROLE_LABELS: Record<Exclude<DurakSeatRole, null>, string> = {
  attack: 'Angriff',
  defend: 'Verteidigt',
  taking: 'Nimmt auf',
  passed: 'Fertig',
  out: 'Raus',
  durak: 'Durak',
};

// Namensschild am Durak-Tisch (Aufbau wie bei Uno): Mitspieler mit Kartenanzahl und
// Rückenfächer, darunter ein Chip mit der Rolle im Angriff; eigener Platz als Reiter bzw.
// Pille. Größen kommen vom Tisch (CSS-Variablen).
@Component({
  selector: '[appDurakSeat]',
  imports: [PlayerCardTrigger],
  templateUrl: './durak-seat.html',
  styleUrl: './durak-seat.scss',
  host: {
    '[attr.data-player]': 'player().user_id',
    '[attr.data-variant]': 'variant()',
    '[attr.data-state]': 'player().state',
    '[attr.data-seat]': 'player().seat',
    '[attr.data-role]': 'seatRole()',
    '[class.is-turn]': 'turn()',
    '[class.is-winner]': 'winner()',
    '[attr.aria-label]': 'label()',
  },
})
export class DurakSeat {
  readonly player = input.required<DurakPlayer>();
  readonly variant = input<'column' | 'row' | 'tab' | 'pill'>('column');
  readonly turn = input(false);
  // Zuerst raus (Gold)
  readonly winner = input(false);
  readonly seatRole = input<DurakSeatRole>(null);
  // Host sieht, wie lange dieser Platz schon trödelt ("0:48")
  readonly waiting = input<string | null>(null);
  readonly fan = input(true);

  readonly own = computed(() => this.variant() === 'tab' || this.variant() === 'pill');
  readonly initial = computed(() => this.player().name.trim().charAt(0).toUpperCase() || '?');
  readonly color = computed(() => AVATAR_COLORS[this.player().seat % AVATAR_COLORS.length]);
  readonly backs = computed(() => BACK_TILTS[Math.min(this.player().hand_count, 3) - 1] ?? []);
  readonly roleLabel = computed(() => {
    const role = this.seatRole();
    return role ? ROLE_LABELS[role] : null;
  });
  readonly fanCards = computed(() => {
    const n = this.fan() && !this.own() ? Math.min(this.player().hand_count, MAX_FAN) : 0;
    return Array.from({ length: n }, (_, i) => {
      const o = i - (n - 1) / 2;
      return `translateY(${0.4 * o * o}px) rotate(${4 * o}deg)`;
    });
  });
  readonly label = computed(() => {
    const player = this.player();
    const name = this.own() ? 'Du' : player.name;
    if (player.state === 'left') return `${name}, hat verlassen`;
    return [
      name,
      !this.own() && cardCount(player.hand_count),
      this.roleLabel(),
      this.turn() && 'ist dran',
    ]
      .filter(Boolean)
      .join(', ');
  });
}
