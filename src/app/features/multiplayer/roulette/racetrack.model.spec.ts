import { describe, expect, it } from 'vitest';
import {
  BOTTOM,
  LEFT,
  neighboursOf,
  RIGHT,
  SERIES,
  TOP,
  trackSize,
  trackSpotAt,
} from './racetrack.model';
import { betNumbers, stakeOf, WHEEL_ORDER } from './roulette.model';

const covered = (key: keyof typeof SERIES) =>
  [...new Set(Object.keys(SERIES[key].pieces).flatMap((bet) => betNumbers(bet)!))].sort(
    (a, b) => a - b,
  );
const sector = (from: number, to: number) => {
  const start = WHEEL_ORDER.findIndex((n) => n === from);
  const twice: number[] = [...WHEEL_ORDER, ...WHEEL_ORDER];
  return twice.slice(start, twice.indexOf(to, start) + 1).sort((a, b) => a - b);
};

describe('racetrack', () => {
  it('läuft wie der Kessel', () => {
    const round = [0, ...RIGHT, ...BOTTOM, ...[...LEFT].reverse(), TOP[0], TOP[1]];
    expect(round).toEqual([...WHEEL_ORDER]);
  });

  it('deckt mit den Serien die richtigen Abschnitte ab', () => {
    expect(covered('voisins')).toEqual(sector(22, 25));
    expect(covered('tiers')).toEqual(sector(27, 33));
    expect(covered('orph')).toEqual([...sector(17, 6), ...sector(1, 9)].sort((a, b) => a - b));
    expect(covered('zero')).toEqual(sector(12, 15));
    expect(Object.values(SERIES).map((s) => stakeOf(s.pieces))).toEqual([4, 9, 5, 6]);
  });

  it('kennt die Nachbarn im Kessel', () => {
    expect(neighboursOf(0)).toEqual([3, 26, 0, 32, 15]);
    expect(neighboursOf(17)).toEqual([2, 25, 17, 34, 6]);
  });

  it('findet Zahl und Serie an der Stelle', () => {
    const size = trackSize(100, 400);
    expect(trackSpotAt(95, 55, size)).toEqual({ n: 32 });
    expect(trackSpotAt(5, 55, size)).toEqual({ n: 35 });
    expect(trackSpotAt(95, 345, size)).toEqual({ n: 30 });
    expect(trackSpotAt(50, 5, size)).toEqual({ n: 26 });
    expect(trackSpotAt(80, 385, size)).toEqual({ n: 23 });
    expect(trackSpotAt(50, 50, size)).toEqual({ series: 'zero' });
    expect(trackSpotAt(50, 150, size)).toEqual({ series: 'voisins' });
    expect(trackSpotAt(50, 220, size)).toEqual({ series: 'orph' });
    expect(trackSpotAt(50, 340, size)).toEqual({ series: 'tiers' });
    expect(trackSpotAt(2, 2, size)).toBeNull();
  });
});
