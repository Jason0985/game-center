import { describe, expect, it } from 'vitest';
import { ChipStatsRow, computeChipStats } from './chip-stats';

const account = { balance: 700, peak: 5000, refills: 1, gifts_sent: 0, gifts_received: 200 };
const row = (game_key: string, values: Partial<ChipStatsRow>): ChipStatsRow => ({
  game_key,
  rounds: 0,
  rounds_won: 0,
  won: 0,
  lost: 0,
  best_round: 0,
  worst_round: 0,
  max_stake: 0,
  ...values,
});

describe('computeChipStats', () => {
  it('fasst beide Spiele zusammen', () => {
    const stats = computeChipStats(account, [
      row('blackjack', {
        rounds: 2,
        rounds_won: 1,
        won: 100,
        lost: 300,
        best_round: 100,
        worst_round: 300,
      }),
      row('roulette', {
        rounds: 6,
        rounds_won: 1,
        won: 700,
        lost: 250,
        best_round: 700,
        max_stake: 50,
      }),
    ]);

    expect(stats).toMatchObject({
      rounds: 8,
      won: 800,
      lost: 550,
      net: 250,
      winRate: 0.25,
      best_round: 700,
      worst_round: 300,
      max_stake: 50,
    });
    expect(stats.perGame.map((game) => [game.game_key, game.net])).toEqual([
      ['roulette', 450],
      ['blackjack', -200],
    ]);
  });

  it('kommt ohne gezählte Runden aus', () => {
    expect(computeChipStats(account, [])).toMatchObject({ rounds: 0, net: 0, winRate: null });
  });
});
