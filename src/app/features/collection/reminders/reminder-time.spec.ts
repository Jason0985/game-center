import { describe, expect, it } from 'vitest';
import { dueLabel, nextDeparture, quickTimes, toDate } from './reminder-time';

const now = new Date(2026, 11, 26, 14, 20, 30);

describe('Erinnerungen: Zeiten', () => {
  it('bietet 18 Uhr nur an, solange es noch kommt', () => {
    expect(quickTimes(now).map((q) => q.label)).toContain('Heute 18 Uhr');
    expect(quickTimes(new Date(2026, 11, 26, 18, 0)).map((q) => q.label)).not.toContain(
      'Heute 18 Uhr',
    );
    expect(quickTimes(now)[0].due).toEqual(new Date(2026, 11, 26, 14, 31));
  });

  it('beschreibt den Zeitpunkt', () => {
    expect(dueLabel(new Date(2026, 11, 26, 18, 0), now)).toBe('heute, 18:00 Uhr');
    expect(dueLabel(new Date(2026, 11, 27, 0, 5), now)).toBe('morgen, 00:05 Uhr');
    expect(dueLabel(new Date(2027, 0, 2, 8, 0), now)).toContain('2027');
  });

  it('nimmt für die Abfahrt heute oder den nächsten Tag', () => {
    expect(nextDeparture('16:00', 45, now)?.due).toEqual(new Date(2026, 11, 26, 15, 15));
    // Losfahren wäre schon vorbei gewesen: morgen
    expect(nextDeparture('15:00', 45, now)?.due).toEqual(new Date(2026, 11, 27, 14, 15));
    // Abfahrt am Vorabend
    expect(nextDeparture('00:10', 30, now)?.due).toEqual(new Date(2026, 11, 26, 23, 40));
    expect(nextDeparture('', 30, now)).toBeNull();
  });

  it('weist unvollständige Eingaben ab', () => {
    expect(toDate('2026-12-27', '')).toBeNull();
    expect(toDate('2026-12-27', '12:00')).toEqual(new Date(2026, 11, 27, 12, 0));
  });
});
