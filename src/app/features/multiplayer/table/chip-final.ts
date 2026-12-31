import { Component, computed, input, output } from '@angular/core';
import { BotFace } from '../bots/bots';
import { formatDelta, formatMoney } from '../blackjack/blackjack.model';
import { AVATAR_COLORS } from './table.model';

interface ChipPlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  name: string;
  balance: number;
  // null bei alten Spielen, dann zählt das Startgeld des Spiels
  start_balance: number | null;
  refilled: number;
}

export interface ChipGame {
  seat_count: number;
  round_no: number;
  start_money?: number;
  players: ChipPlayer[];
}

// Endstand der Chip-Spiele (Blackjack, Roulette): Rangliste nach Guthaben mit Gewinn/Verlust seit dem Start, Sieger oben
// (Gleichstand teilt). Allein: „Dein Endstand“. Wie es weitergeht, entscheidet der Host.
@Component({
  selector: 'app-chip-final',
  imports: [BotFace],
  templateUrl: './chip-final.html',
  styleUrl: './chip-final.scss',
})
export class ChipFinal {
  readonly game = input.required<ChipGame>();
  readonly userId = input.required<string>();
  readonly isHost = input(false);
  readonly busy = input(false);
  // Ein- und Mehrzahl einer Runde: „Runde“/„Runden“, „Dreh“/„Drehs“
  readonly roundLabel = input<readonly [string, string]>(['Runde', 'Runden']);

  readonly backToLobby = output<void>();

  readonly solo = computed(() => this.game().seat_count === 1);
  readonly me = computed(
    () => this.game().players.find((player) => player.user_id === this.userId()) ?? null,
  );
  readonly rounds = computed(() => this.game().round_no - 1);
  // Wer verlassen hat, steht am Ende (ohne Rang); gleicher Gewinn = gleicher Rang
  readonly ranking = computed(() => {
    const players = this.game().players;
    const active = players
      .filter((player) => player.state !== 'left')
      .sort((a, b) => this.profit(b) - this.profit(a) || a.seat - b.seat);
    return [
      ...active.map((player) => ({
        player,
        rank: active.findIndex((other) => this.profit(other) === this.profit(player)) + 1,
      })),
      ...players
        .filter((player) => player.state === 'left')
        .map((player) => ({ player, rank: null })),
    ];
  });
  readonly winners = computed(() =>
    this.ranking()
      .filter((row) => row.rank === 1)
      .map((row) => row.player),
  );
  readonly winnerNames = computed(() =>
    this.winners()
      .map((player) => player.name)
      .join(' & '),
  );
  readonly winnerColor = computed(
    () => AVATAR_COLORS[(this.winners()[0]?.seat ?? 0) % AVATAR_COLORS.length],
  );

  // Gewinn seit dem Start; Chips nach einem Bankrott zählen nicht als Gewinn
  profit(player: ChipPlayer): number {
    return (
      player.balance - (player.start_balance ?? this.game().start_money ?? 0) - player.refilled
    );
  }

  delta(player: ChipPlayer): string {
    return formatDelta(this.profit(player));
  }

  tone(player: ChipPlayer): string {
    const delta = this.profit(player);
    return delta > 0 ? 'win' : delta < 0 ? 'lose' : 'muted';
  }

  readonly formatMoney = formatMoney;
}
