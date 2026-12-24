import { Component, computed, input, output } from '@angular/core';
import { AVATAR_COLORS } from '../table/table.model';
import { formatDelta, formatMoney } from '../blackjack/blackjack.model';
import { profitOf, RouletteGame, RoulettePlayer } from './roulette.model';

// Endstand: Rangliste nach Guthaben mit Gewinn/Verlust seit dem Start, Sieger oben
// (Gleichstand teilt). Allein: „Dein Endstand“. Wie es weitergeht, entscheidet der Host.
@Component({
  selector: 'app-roulette-final',
  templateUrl: './roulette-final.html',
  styleUrl: './roulette-final.scss',
})
export class RouletteFinal {
  readonly game = input.required<RouletteGame>();
  readonly userId = input.required<string>();
  readonly isHost = input(false);
  readonly busy = input(false);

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
  profit(player: RoulettePlayer): number {
    return profitOf(player);
  }

  delta(player: RoulettePlayer): string {
    return formatDelta(this.profit(player));
  }

  tone(player: RoulettePlayer): string {
    const delta = this.profit(player);
    return delta > 0 ? 'win' : delta < 0 ? 'lose' : 'muted';
  }

  readonly formatMoney = formatMoney;
}
