import { describe, expect, it } from 'vitest';
import { ChipRanking, rankingSummary } from './chip-ranking';

describe('Chip-Rangliste: Kachel', () => {
  const ranking: ChipRanking = {
    listed: true,
    played: true,
    total: 12,
    players: [
      { user_id: 'a', name: 'Anna', username: 'anna', chips: 125_000, place: 1, friend: true },
    ],
  };

  it('zeigt Platz und Guthaben', () => {
    expect(rankingSummary(ranking, 'a')).toEqual({ sub: '125.000 Chips · 12 Spieler', place: 1 });
  });

  it('erklärt, warum man fehlt', () => {
    expect(rankingSummary({ ...ranking, listed: false }, 'b')).toEqual({
      sub: 'Du bist ausgeblendet',
      place: null,
    });
    expect(rankingSummary({ ...ranking, played: false }, 'b').sub).toContain('Blackjack');
  });
});
