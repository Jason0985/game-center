// Imposter: Anzeige-Logik. Die Regeln laufen nur in der Datenbank
// (supabase/migrations/20261201120000_imposter.sql); imposter_load liefert jedem nur, was er
// sehen darf (Wort, Tipp, Stimmen, Imposter).

export interface ImpPlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  // Karte angesehen
  seen: boolean;
  // Hat abgestimmt (wofür, steht erst nach der Abstimmung in vote_seat)
  voted: boolean;
  vote_seat: number | null;
  // Erst am Ende bekannt
  imposter: boolean | null;
  name: string;
}

export interface ImpClue {
  round_no: number;
  seat: number;
  // null = übersprungen
  clue: string | null;
}

export interface ImpSettings {
  hints: boolean;
  showCategory: boolean;
  imposters: number;
  rounds: number;
  category: string;
}

export type ImpPhase = 'reveal' | 'clues' | 'vote' | 'guess' | 'done';

export interface ImpGame {
  id: string;
  status: 'playing' | 'finished';
  phase: ImpPhase;
  settings: ImpSettings;
  seat_count: number;
  round_no: number;
  start_seat: number;
  turn_seat: number | null;
  accused_seat: number | null;
  winner: 'crew' | 'imposter' | null;
  waiting_since: string | null;
  // Für alle (showCategory), für den Imposter (hints) bzw. am Ende
  category: string | null;
  // Erst am Ende
  word: string | null;
  guess: string | null;
  guess_options: { id: number; word: string }[] | null;
  me: {
    seat: number;
    imposter: boolean;
    word: string | null;
    hint: string | null;
    vote_seat: number | null;
  } | null;
  players: ImpPlayer[];
  clues: ImpClue[];
}

export const IMPOSTER_SKIP_AFTER_S = 30;
export const IMPOSTER_CLUE_MAX = 40;

// Gleiche Schlüssel wie imposter_words.category
export const IMPOSTER_CATEGORIES = [
  { key: 'mix', label: 'Alles gemischt' },
  { key: 'essen', label: 'Essen & Trinken' },
  { key: 'tiere', label: 'Tiere' },
  { key: 'orte', label: 'Orte' },
  { key: 'berufe', label: 'Berufe' },
  { key: 'sport', label: 'Sport & Hobbys' },
  { key: 'alltag', label: 'Haushalt & Alltag' },
  { key: 'natur', label: 'Natur & Wetter' },
  { key: 'verkehr', label: 'Verkehr & Reisen' },
  { key: 'feiern', label: 'Feste & Freizeit' },
  { key: 'fantasie', label: 'Film & Fantasie' },
  { key: 'technik', label: 'Technik' },
] as const;

export const categoryLabel = (key: string | null | undefined): string =>
  IMPOSTER_CATEGORIES.find((category) => category.key === key)?.label ?? key ?? '';

export const IMPOSTER_DEFAULT_SETTINGS: ImpSettings = {
  hints: true,
  showCategory: false,
  imposters: 1,
  rounds: 2,
  category: 'mix',
};

export const IMPOSTER_RULES = [
  'Alle bekommen dasselbe geheime Wort – nur der Imposter nicht. Schau dir deine Karte an, ohne dass andere mitlesen.',
  'Reihum gibt jeder ein Hinweiswort zum geheimen Wort ab. Nicht zu deutlich, sonst errät der Imposter das Wort – nicht zu vage, sonst wirkst du verdächtig.',
  'Der Imposter kennt das Wort nicht und muss so tun, als ob. Mit „Tipp für den Imposter“ sieht er Kategorie und ein Hilfswort.',
  'Nach den Hinweisrunden stimmen alle geheim ab, wer der Imposter ist.',
  'Bekommt ein Imposter die meisten Stimmen, darf er das Wort noch aus acht Möglichkeiten raten: richtig = Imposter gewinnt, falsch = alle anderen gewinnen.',
  'Trifft die Abstimmung den Falschen oder gibt es Gleichstand, gewinnen die Imposter.',
];
