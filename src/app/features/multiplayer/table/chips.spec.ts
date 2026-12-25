import { refillClock } from './chip-refill';
import { chipsFor, cleanSteps, shortAmount } from './chips';

const values = (limit: number, count: number) => chipsFor(limit, count).map((chip) => chip.value);

describe('chips', () => {
  it('fits the chips to the balance', () => {
    expect(values(5, 5)).toEqual([10, 25, 100, 500, 1000]);
    expect(values(1000, 5)).toEqual([10, 25, 100, 500, 1000]);
    expect(values(100_000, 5)).toEqual([1000, 5000, 10_000, 50_000, 100_000]);
    expect(values(50_000, 4)).toEqual([1000, 5000, 10_000, 50_000]);
    expect(values(1e9, 4)).toEqual([500_000, 1_000_000, 5_000_000, 10_000_000]);
  });

  it('gives neighbouring chips different colours', () => {
    expect(new Set(chipsFor(100_000, 5).map((chip) => chip.color)).size).toBe(5);
  });

  it('cleans up own steps', () => {
    expect(cleanSteps([500, null, '20', 20, 5, 99.9, 'x', 1e12])).toEqual([20, 99, 500]);
  });

  it('shortens amounts', () => {
    expect([950, 1250, 15_900, 100_000, 1_500_000].map(shortAmount)).toEqual([
      '950',
      '1,2k',
      '15k',
      '100k',
      '1,5M',
    ]);
  });

  it('shows hours until the refill at midnight', () => {
    const at = '2026-12-25T23:00:00Z';
    expect(refillClock(at, Date.parse('2026-12-25T17:54:55Z'))).toBe('5:05:05');
    expect(refillClock(at, Date.parse('2026-12-25T22:30:01Z'))).toBe('29:59');
    expect(refillClock(at, Date.parse('2026-12-25T23:00:01Z'))).toBe('0:00');
  });
});
