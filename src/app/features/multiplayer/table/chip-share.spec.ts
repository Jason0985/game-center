import { describe, expect, it } from 'vitest';
import { describeEvent as describeBlackjack } from '../blackjack/blackjack.model';
import { describeEvent } from '../roulette/roulette.model';
import { givePicks } from './chip-share';

describe('Chips schenken', () => {
  it('schlägt runde Beträge vor, die man sich leisten kann', () => {
    expect(givePicks(990)).toEqual([10, 50, 100, 500]);
    expect(givePicks(125_000)).toEqual([5_000, 10_000, 50_000, 100_000]);
    expect(givePicks(0)).toEqual([]);
  });

  it('steht im Verlauf', () => {
    const players = [
      { seat: 0, name: 'Anna' },
      { seat: 1, name: 'Ben' },
    ];
    for (const describeIt of [describeEvent, describeBlackjack] as (typeof describeEvent)[]) {
      const gift = { t: 'gift', seat: 0, n: 500 } as const;
      expect(describeIt({ ...gift, from: 1 }, players, 0)).toBe(
        'Du bekommst 500 Chips von Ben geschenkt',
      );
      expect(describeIt({ ...gift, from: 1 }, players, 1)).toBe(
        'Anna bekommt 500 Chips von dir geschenkt',
      );
      expect(describeIt(gift, players, 1)).toBe('Anna bekommt 500 Chips geschenkt');
      expect(describeIt({ ...gift, t: 'gave' }, players, 0)).toBe('Du verschenkst 500 Chips');
    }
  });
});
