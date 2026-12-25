import { describe, expect, it } from 'vitest';
import {
  betNumbers,
  colorOf,
  insideBetAt,
  insideBetPoint,
  payoutFor,
  isBroke,
  profitOf,
  WHEEL_ORDER,
} from './roulette.model';

describe('roulette model', () => {
  it('hat jeden Kessel-Platz genau einmal', () => {
    expect([...WHEEL_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => i));
    expect(colorOf(0)).toBe('green');
    expect(colorOf(32)).toBe('red');
    expect(colorOf(15)).toBe('black');
  });

  it('kennt die Einsätze wie die Datenbank', () => {
    expect(betNumbers('n:17')).toEqual([17]);
    expect(betNumbers('s:17-20')).toEqual([17, 20]);
    expect(betNumbers('s:3-4')).toBeNull();
    expect(betNumbers('t:13')).toEqual([13, 14, 15]);
    expect(betNumbers('c:2')).toEqual([2, 3, 5, 6]);
    expect(betNumbers('c:3')).toBeNull();
    expect(betNumbers('l:31')).toEqual([31, 32, 33, 34, 35, 36]);
    expect(betNumbers('col:3')).toHaveLength(12);
    expect(betNumbers('red')).toHaveLength(18);
    expect(betNumbers('d:2')).toEqual([0, 2, 3]);
    expect(betNumbers('d:3')).toBeNull();
    expect(betNumbers('foo')).toBeNull();
  });

  it('zahlt wie im Casino (inklusive Einsatz)', () => {
    const bets = { red: 100, 'n:23': 10, 'c:19': 20, 'doz:2': 30 };
    // 23 ist rot, im Carré 19/20/22/23 und im 2. Dutzend
    expect(payoutFor(bets, 23)).toBe(200 + 360 + 180 + 90);
    expect(payoutFor(bets, 0)).toBe(0);
  });

  it('liest Tipps auf Zahl, Linie und Kreuzung', () => {
    expect(insideBetAt(0.5, 0.5)).toBe('n:1');
    expect(insideBetAt(1.0, 0.5)).toBe('s:1-2');
    expect(insideBetAt(0.5, 1.0)).toBe('s:1-4');
    expect(insideBetAt(1.0, 1.0)).toBe('c:1');
    expect(insideBetAt(0.05, 4.5)).toBe('t:13');
    expect(insideBetAt(0.05, 5.0)).toBe('l:13');
    expect(insideBetAt(1.5, -0.6)).toBe('n:0');
    expect(insideBetAt(2.5, 0.05)).toBe('s:0-3');
    expect(insideBetAt(2.0, 0.05)).toBe('d:2');
    for (const key of ['n:1', 's:1-2', 'c:1', 't:13', 'l:13', 'n:0', 's:0-3', 'd:1', 'd:2']) {
      const point = insideBetPoint(key)!;
      expect(insideBetAt(point.x, point.y)).toBe(key);
    }
  });

  it('rechnet Gewinn ohne Auffüllen', () => {
    expect(profitOf({ balance: 505, start_balance: 1000, refilled: 500 })).toBe(-995);
    // Unter 10 ist man pleite; wer mit dem letzten Einsatz noch bereit ist, nicht
    expect(isBroke({ balance: 5, ready: false })).toBe(true);
    expect(isBroke({ balance: 5, ready: true })).toBe(false);
    expect(isBroke({ balance: 10, ready: false })).toBe(false);
  });
});
