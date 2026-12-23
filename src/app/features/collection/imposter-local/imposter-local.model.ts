// Imposter lokal: ein Handy wird herumgereicht. Alles läuft auf dem Gerät; nur die Wortliste
// kommt einmal aus Supabase (imposter_word_list) und wird hier zwischengespeichert.

export interface LocalWord {
  category: string;
  word: string;
  hint: string;
}

export interface LocalSettings {
  hints: boolean;
  showCategory: boolean;
  imposters: number;
  category: string;
}

export interface LocalRound {
  word: LocalWord;
  // Indizes in players
  imposters: number[];
  // Wer mit dem ersten Hinweis beginnt (nie ein Imposter)
  starter: number;
}

export type LocalPhase =
  // Spieler eintragen und Einstellungen
  | { kind: 'setup' }
  // Handy geht an players[index]; revealed = Karte gerade offen; again = nur nochmal ansehen
  | { kind: 'pass'; index: number; revealed: boolean; again: boolean }
  // Alle kennen ihre Karte: Hinweise reihum, dann abstimmen
  | { kind: 'play' }
  // Auflösung
  | { kind: 'reveal' };

export interface LocalState {
  players: string[];
  settings: LocalSettings;
  round: LocalRound | null;
  phase: LocalPhase;
  // Zuletzt gespielte Wörter, damit sie nicht gleich wieder kommen
  recent: string[];
}

export const LOCAL_MIN_PLAYERS = 3;
export const LOCAL_MAX_PLAYERS = 20;
export const LOCAL_NAME_MAX = 20;
const RECENT_KEEP = 60;

export const LOCAL_DEFAULT_SETTINGS: LocalSettings = {
  hints: true,
  showCategory: false,
  imposters: 1,
  category: 'mix',
};

export const initialLocalState = (): LocalState => ({
  players: [],
  settings: { ...LOCAL_DEFAULT_SETTINGS },
  round: null,
  phase: { kind: 'setup' },
  recent: [],
});

// Einstellungen, die aus einer Imposter-Lobby mitkommen (?kategorie=…&imposter=…&tipp=…&zeigen=…).
// Nur gültige Werte werden übernommen, der Rest bleibt, wie er ist.
export function settingsFromLobby(
  params: Record<string, string | undefined>,
  categories: readonly { key: string }[],
): Partial<LocalSettings> | null {
  const change: Partial<LocalSettings> = {};
  if (params['kategorie'] && categories.some((c) => c.key === params['kategorie'])) {
    change.category = params['kategorie'];
  }
  if (params['imposter'] === '1' || params['imposter'] === '2') {
    change.imposters = Number(params['imposter']);
  }
  if (params['tipp'] === '0' || params['tipp'] === '1') change.hints = params['tipp'] === '1';
  if (params['zeigen'] === '0' || params['zeigen'] === '1') {
    change.showCategory = params['zeigen'] === '1';
  }
  return Object.keys(change).length ? change : null;
}

// Wie online: zwei Imposter erst ab fünf Spielern
export const imposterCount = (players: number, wanted: number): number =>
  players >= 5 ? Math.min(Math.max(wanted, 1), 2) : 1;

// Spaltet die gespeicherte Liste ([Kategorie, Wort, Tipp]) in Wörter
export function parseWordList(raw: unknown): LocalWord[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (row): row is [string, string, string] =>
        Array.isArray(row) && row.length === 3 && row.every((part) => typeof part === 'string'),
    )
    .map(([category, word, hint]) => ({ category, word, hint }));
}

// Neue Runde: Wort (nicht kürzlich gespielt), Imposter und Startspieler zufällig.
// random ist für Tests austauschbar.
export function dealRound(
  playerCount: number,
  words: LocalWord[],
  settings: LocalSettings,
  recent: string[],
  random: () => number = Math.random,
): LocalRound | null {
  const pool = words.filter(
    (word) => settings.category === 'mix' || word.category === settings.category,
  );
  if (!pool.length || playerCount < LOCAL_MIN_PLAYERS) return null;

  const fresh = pool.filter((word) => !recent.includes(word.word));
  const choices = fresh.length ? fresh : pool;
  const word = choices[Math.floor(random() * choices.length)];

  const seats = Array.from({ length: playerCount }, (_, index) => index);
  shuffle(seats, random);
  const imposters = seats
    .slice(0, imposterCount(playerCount, settings.imposters))
    .sort((a, b) => a - b);
  const crew = seats.slice(imposters.length);
  const starter = crew[Math.floor(random() * crew.length)];
  return { word, imposters, starter };
}

export const rememberWord = (recent: string[], word: string): string[] =>
  [word, ...recent.filter((entry) => entry !== word)].slice(0, RECENT_KEEP);

// Reihenfolge der Hinweise ab dem Startspieler
export const turnOrder = (players: string[], starter: number): string[] =>
  players.map((_, offset) => players[(starter + offset) % players.length]);

function shuffle<T>(items: T[], random: () => number): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
}

// Gespeicherten Stand prüfen; alles Unpassende fällt auf den Anfang zurück
export function restoreLocalState(raw: unknown): LocalState {
  const base = initialLocalState();
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<LocalState>;
  const players = Array.isArray(value.players)
    ? value.players
        .filter((name): name is string => typeof name === 'string')
        .slice(0, LOCAL_MAX_PLAYERS)
    : [];
  const settings = { ...base.settings, ...(value.settings ?? {}) };
  const recent = Array.isArray(value.recent)
    ? value.recent.filter((word): word is string => typeof word === 'string')
    : [];
  const round = value.round;
  const roundOk =
    !!round &&
    typeof round.word?.word === 'string' &&
    Array.isArray(round.imposters) &&
    round.imposters.every((index) => index >= 0 && index < players.length) &&
    round.starter >= 0 &&
    round.starter < players.length;
  const phase = value.phase;
  const phaseOk =
    roundOk &&
    !!phase &&
    (phase.kind === 'play' ||
      phase.kind === 'reveal' ||
      (phase.kind === 'pass' && phase.index >= 0 && phase.index < players.length));
  return {
    players,
    settings,
    recent,
    round: roundOk ? round : null,
    // Eine offene Karte bleibt nach dem Neuladen verdeckt
    phase: phaseOk
      ? phase.kind === 'pass'
        ? { ...phase, revealed: false }
        : phase
      : { kind: 'setup' },
  };
}

// Was ins Konto geht: Spieler, Einstellungen und zuletzt gespielte Wörter – nicht die laufende
// Runde (das geheime Wort bleibt auf dem Handy, das gerade herumgeht)
export type LocalAccountState = Pick<LocalState, 'players' | 'settings' | 'recent'>;

export const accountStateOf = (state: LocalState): LocalAccountState => ({
  players: state.players,
  settings: state.settings,
  recent: state.recent,
});

// Stand aus dem Konto übernehmen. Ändern sich dabei die Spieler, passt eine laufende Runde
// nicht mehr: dann zurück zur Einrichtung.
export function applyAccountState(state: LocalState, value: unknown): LocalState {
  if (!value || typeof value !== 'object') return state;
  const stored = restoreLocalState(value);
  const samePlayers =
    stored.players.length === state.players.length &&
    stored.players.every((name, i) => name === state.players[i]);
  return samePlayers
    ? { ...state, settings: stored.settings, recent: stored.recent }
    : { ...state, ...accountStateOf(stored), round: null, phase: { kind: 'setup' } };
}
