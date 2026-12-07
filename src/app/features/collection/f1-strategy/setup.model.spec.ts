import { baseRaceSetup, compareSetups, formatTyres, parseSetup } from './setup.model';
import trackData from './tracks.json';

const now = new Date('2026-12-07T12:00:00Z');

describe('parseSetup', () => {
  it('liest die sechs Zeilen aus Discord', () => {
    expect(parseSetup('50-7\n100-100\nLLLL\n41-41-1-15-24-42\n57-100\n27.0-20.5', now)).toEqual({
      aero: '50-7',
      differential: '100-100',
      geometry: 'LLLL',
      suspension: '41-41-1-15-24-42',
      brakes: '57-100',
      tyres: ['27.0', '20.5'],
      note: '',
      updatedAt: now.toISOString(),
    });
  });

  it('versteht die Vorschau mit Name, Leerzeichen und Notiz', () => {
    const setup = parseSetup(
      'Dustin Vincent 91: 50-8 100-80 LLLL 41-41-1-21-22-44 56-100 26.5-Min SAFE',
      now,
    );
    expect(setup?.aero).toBe('50-8');
    expect(setup?.tyres).toEqual(['26.5', 'Min']);
    expect(setup?.note).toBe('SAFE');
  });

  it('übergeht Werte in Klammern und andere Trenner', () => {
    const setup = parseSetup('45-15 (35-15) 100:30 (100-35) llll 41/14/1/16/25/48 100-30 27-21');
    expect(setup?.differential).toBe('100-30');
    expect(setup?.geometry).toBe('LLLL');
    expect(setup?.suspension).toBe('41-14-1-16-25-48');
  });

  it('nimmt vier einzelne Reifendrücke', () => {
    const setup = parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 27.0-26.5-20.5-21.0');
    expect(setup?.tyres).toEqual(['27.0', '26.5', '20.5', '21.0']);
    expect(formatTyres(setup!.tyres)).toBe('27.0 26.5 · 20.5 21.0');
  });

  it('verträgt zerfallene Reifendrücke', () => {
    expect(parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 27.0 20.5')?.tyres).toEqual([
      '27.0',
      '20.5',
    ]);
    expect(parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 27.0 / 20.5')?.tyres).toEqual([
      '27.0',
      '20.5',
    ]);
    expect(
      parseSetup('50-7\n100-100\nLLLL\n41-41-1-15-24-42\n57-100\n27,0 - 20,5\nSAFE'),
    ).toMatchObject({
      tyres: ['27.0', '20.5'],
      note: 'SAFE',
    });
    expect(parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 26.5 Min')?.tyres).toEqual([
      '26.5',
      'Min',
    ]);
    expect(
      parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 27.0 26.5 20.5 21.0')?.tyres,
    ).toHaveLength(4);
  });

  it('lehnt Unvollständiges ab', () => {
    expect(parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100')).toBeNull();
    expect(parseSetup('Hallo')).toBeNull();
    expect(parseSetup('50-7 100-100 LLLL 41-41-1 57-100 27-20')).toBeNull();
  });
});

describe('compareSetups', () => {
  it('markiert Unterschiede nur, wenn beide da sind', () => {
    const quali = parseSetup('50-8 100-80 LLLL 41-41-1-21-22-44 56-100 26.5-20.5')!;
    const race = parseSetup('50-7 100-100 LLLL 41-41-1-15-24-42 57-100 27.0-20.5')!;
    const rows = compareSetups({ quali, race });
    expect(rows.find((r) => r.label === 'Geometrie')?.differs).toBe(false);
    expect(rows.find((r) => r.label === 'Aero')?.differs).toBe(true);
    expect(rows.find((r) => r.label === 'Bremsen')?.race).toBe('100/57');
    expect(compareSetups({ race }).every((r) => !r.differs && r.quali === null)).toBe(true);
  });
});

describe('baseRaceSetup', () => {
  const base = {
    suspension_geometry: 'LLLL',
    suspension: '41-38-1-5-21-47',
    creation_date: '2026-06-24',
  };

  it('nimmt die Rennwerte aus q/r-Angaben', () => {
    const setup = baseRaceSetup({
      ...base,
      aero: '30-0q / 42-15r',
      differential: '100-45q 60r',
      brakes: '98q 97r/56-57',
      tires_race: '29.5-20.5',
    });
    expect(setup.aero).toBe('42-15');
    expect(setup.differential).toBe('100-60');
    expect(compareSetups({ race: setup }).find((r) => r.label === 'Bremsen')?.race).toBe(
      '97/56-57',
    );
    expect(setup.tyres).toEqual(['29.5', '20.5']);
    expect(setup.base).toBe(true);
  });

  it('übernimmt einfache Werte', () => {
    const setup = baseRaceSetup({
      ...base,
      aero: '50-12q 50-24r',
      differential: '100-50',
      brakes: '98/56',
      tires_race: '29.5 20.5',
    });
    expect(setup.aero).toBe('50-24');
    expect(setup.differential).toBe('100-50');
    expect(compareSetups({ race: setup }).find((r) => r.label === 'Bremsen')?.race).toBe('98/56');
  });

  it('funktioniert für jede Strecke', () => {
    for (const track of trackData.tracks) {
      const setup = baseRaceSetup(track);
      expect(setup.aero, track.id).toMatch(/^\d+-\d+$/);
      expect(setup.differential, track.id).toMatch(/^\d+-\d+$/);
      expect(setup.brakes, track.id).toMatch(/^\d+(-\d+)?-\d+$/);
      expect(setup.tyres.length, track.id).toBe(2);
    }
  });
});
