import {
  applyAccountState,
  dealRound,
  initialLocalState,
  imposterCount,
  LOCAL_DEFAULT_SETTINGS,
  LocalWord,
  parseWordList,
  rememberWord,
  restoreLocalState,
  settingsFromLobby,
  turnOrder,
} from './imposter-local.model';

const words: LocalWord[] = [
  { category: 'tiere', word: 'Hund', hint: 'Gassi' },
  { category: 'tiere', word: 'Katze', hint: 'schnurren' },
  { category: 'essen', word: 'Pizza', hint: 'Ofen' },
];

// Wiederholt eine feste Zahlenfolge statt echtem Zufall
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('Imposter lokal', () => {
  it('liest die Wortliste und ignoriert kaputte Zeilen', () => {
    expect(parseWordList([['tiere', 'Hund', 'Gassi'], ['kaputt'], 5])).toEqual([words[0]]);
    expect(parseWordList(null)).toEqual([]);
  });

  it('erlaubt zwei Imposter erst ab fünf Spielern', () => {
    expect(imposterCount(4, 2)).toBe(1);
    expect(imposterCount(5, 2)).toBe(2);
    expect(imposterCount(8, 1)).toBe(1);
  });

  it('verteilt Wort, Imposter und Startspieler', () => {
    for (let run = 0; run < 50; run++) {
      const round = dealRound(6, words, { ...LOCAL_DEFAULT_SETTINGS, imposters: 2 }, [])!;
      expect(round.imposters).toHaveLength(2);
      expect(new Set(round.imposters).size).toBe(2);
      expect(round.imposters).not.toContain(round.starter);
    }
  });

  it('nimmt nur Wörter der gewählten Kategorie und meidet kürzlich gespielte', () => {
    const settings = { ...LOCAL_DEFAULT_SETTINGS, category: 'tiere' };
    expect(dealRound(3, words, settings, ['Hund'], sequence(0.9, 0.1))!.word.word).toBe('Katze');
    // Alle schon gespielt: dann wieder aus der ganzen Kategorie
    expect(dealRound(3, words, settings, ['Hund', 'Katze'])!.word.category).toBe('tiere');
    expect(dealRound(2, words, settings, [])).toBeNull();
    expect(dealRound(3, words, { ...settings, category: 'orte' }, [])).toBeNull();
  });

  it('merkt sich gespielte Wörter ohne Doppelte', () => {
    expect(rememberWord(['Hund', 'Katze'], 'Katze')).toEqual(['Katze', 'Hund']);
  });

  it('beginnt die Reihenfolge beim Startspieler', () => {
    expect(turnOrder(['A', 'B', 'C', 'D'], 2)).toEqual(['C', 'D', 'A', 'B']);
  });

  it('stellt einen gespeicherten Stand wieder her, mit verdeckter Karte', () => {
    const restored = restoreLocalState({
      players: ['A', 'B', 'C'],
      settings: { hints: false },
      round: { word: words[0], imposters: [1], starter: 0 },
      phase: { kind: 'pass', index: 1, revealed: true, again: false },
      recent: ['Hund'],
    });
    expect(restored.settings.hints).toBe(false);
    expect(restored.settings.category).toBe('mix');
    expect(restored.phase).toEqual({ kind: 'pass', index: 1, revealed: false, again: false });
  });

  it('fängt bei unpassendem Stand von vorn an', () => {
    const restored = restoreLocalState({
      players: ['A', 'B', 'C'],
      round: { word: words[0], imposters: [7], starter: 0 },
      phase: { kind: 'play' },
    });
    expect(restored.round).toBeNull();
    expect(restored.phase).toEqual({ kind: 'setup' });
    expect(restoreLocalState('quatsch').players).toEqual([]);
  });

  it('übernimmt Spieler und Einstellungen aus dem Konto', () => {
    const playing = {
      ...initialLocalState(),
      players: ['A', 'B', 'C'],
      round: { word: words[0], imposters: [1], starter: 0 },
      phase: { kind: 'play' as const },
    };
    // Gleiche Spieler: Runde läuft weiter, Einstellungen kommen aus dem Konto
    const same = applyAccountState(playing, {
      players: ['A', 'B', 'C'],
      settings: { hints: false },
      recent: ['Hund'],
    });
    expect(same.phase).toEqual({ kind: 'play' });
    expect(same.settings.hints).toBe(false);
    expect(same.recent).toEqual(['Hund']);

    // Andere Spieler: zurück zur Einrichtung
    const other = applyAccountState(playing, { players: ['X', 'Y', 'Z'] });
    expect(other.players).toEqual(['X', 'Y', 'Z']);
    expect(other.round).toBeNull();
    expect(other.phase).toEqual({ kind: 'setup' });

    expect(applyAccountState(playing, null)).toBe(playing);
  });
});

describe('settingsFromLobby', () => {
  const categories = [{ key: 'mix' }, { key: 'tiere' }];

  it('übernimmt gültige Werte aus der Lobby', () => {
    expect(
      settingsFromLobby({ kategorie: 'tiere', imposter: '2', tipp: '0', zeigen: '1' }, categories),
    ).toEqual({ category: 'tiere', imposters: 2, hints: false, showCategory: true });
  });

  it('ignoriert unbekannte Werte', () => {
    expect(
      settingsFromLobby({ kategorie: 'xyz', imposter: '7', tipp: 'ja' }, categories),
    ).toBeNull();
    expect(settingsFromLobby({}, categories)).toBeNull();
  });
});
