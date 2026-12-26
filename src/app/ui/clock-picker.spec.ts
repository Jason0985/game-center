import { clockValue } from './clock-picker';

describe('clockValue', () => {
  it('liest den äußeren Ring als 1 bis 12 und den inneren als 13 bis 00', () => {
    expect(clockValue('hour', 0, -0.84)).toBe(12);
    expect(clockValue('hour', 0.84, 0)).toBe(3);
    expect(clockValue('hour', 0, -0.54)).toBe(0);
    expect(clockValue('hour', -0.54, 0)).toBe(21);
  });

  it('trifft jede Minute, auch kurz vor der vollen Stunde', () => {
    const at = (minute: number) => {
      const turn = (minute / 60) * 2 * Math.PI;
      return clockValue('minute', Math.sin(turn) * 0.8, -Math.cos(turn) * 0.8);
    };
    expect(Array.from({ length: 60 }, (_, minute) => at(minute))).toEqual(
      Array.from({ length: 60 }, (_, minute) => minute),
    );
    expect(at(59.8)).toBe(0);
  });
});
