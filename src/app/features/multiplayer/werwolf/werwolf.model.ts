// Werwölfe: Anzeige-Logik. Die Regeln laufen nur in der Datenbank
// (supabase/migrations/20261201120100_werwolf.sql); werwolf_load liefert jedem nur, was er
// sehen darf (eigene Rolle, Mit-Werwölfe, Tote, Blick der Seherin, Opfer für die Hexe).

export type WwRole = 'wolf' | 'villager' | 'seer' | 'witch' | 'hunter';
export type WwPhase = 'night' | 'witch' | 'day' | 'hunter' | 'done';

export interface WwPlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  alive: boolean;
  // Nur wenn man sie sehen darf
  role: WwRole | null;
  // Tag: Stimme (-1 = niemand); Nacht: nur Werwölfe untereinander
  target_seat: number | null;
  name: string;
}

export interface WwDeath {
  seat: number;
  role: WwRole;
  cause: 'wolves' | 'poison';
}

export interface WwEvent {
  id: number;
  day_no: number;
  kind: 'dawn' | 'lynch' | 'nolynch' | 'shot' | 'seer' | 'left';
  payload: {
    deaths?: WwDeath[];
    seat?: number;
    role?: WwRole;
    by?: number;
    skipped?: number;
    wolf?: boolean;
    votes?: Record<string, number>;
  };
  at: string;
}

export interface WwSettings {
  wolves: number;
  seer: boolean;
  witch: boolean;
  hunter: boolean;
}

export interface WwGame {
  id: string;
  status: 'playing' | 'finished';
  phase: WwPhase;
  settings: WwSettings;
  seat_count: number;
  day_no: number;
  hunter_seat: number | null;
  winner: 'village' | 'wolves' | null;
  waiting_since: string | null;
  // Für den gemeinsamen Spieltisch: wer gerade allein dran ist (nur der Jäger)
  turn_seat: number | null;
  me: {
    seat: number;
    role: WwRole;
    alive: boolean;
    acted: boolean;
    target_seat: number | null;
  } | null;
  witch: { victim_seat: number | null; heal_used: boolean; poison_used: boolean } | null;
  players: WwPlayer[];
  events: WwEvent[];
}

export const WERWOLF_SKIP_AFTER_S = 30;

export const WW_ROLES: Record<
  WwRole,
  { name: string; icon: string; team: 'village' | 'wolves'; text: string }
> = {
  wolf: {
    name: 'Werwolf',
    icon: 'pets',
    team: 'wolves',
    text: 'Nachts wählt ihr Werwölfe gemeinsam ein Opfer. Tagsüber tarnst du dich als harmloser Dorfbewohner.',
  },
  villager: {
    name: 'Dorfbewohner',
    icon: 'cottage',
    team: 'village',
    text: 'Du schläfst nachts. Finde tagsüber mit den anderen heraus, wer die Werwölfe sind.',
  },
  seer: {
    name: 'Seherin',
    icon: 'visibility',
    team: 'village',
    text: 'Jede Nacht siehst du bei einer Person, ob sie ein Werwolf ist. Verrate dich nicht zu früh!',
  },
  witch: {
    name: 'Hexe',
    icon: 'science',
    team: 'village',
    text: 'Du siehst nachts das Opfer der Werwölfe. Einmal im Spiel kannst du heilen, einmal vergiften.',
  },
  hunter: {
    name: 'Jäger',
    icon: 'gps_fixed',
    team: 'village',
    text: 'Wenn du stirbst, nimmst du mit deinem letzten Schuss eine Person deiner Wahl mit.',
  },
};

export const WERWOLF_DEFAULT_SETTINGS: WwSettings = {
  wolves: 0,
  seer: true,
  witch: true,
  hunter: true,
};

export const WERWOLF_WOLF_OPTIONS = [0, 1, 2, 3] as const;

export const WERWOLF_RULES = [
  'Jeder bekommt eine geheime Rolle: Werwolf, Dorfbewohner, Seherin, Hexe oder Jäger. Die App ist der Erzähler.',
  'Nachts wählen die Werwölfe gemeinsam ein Opfer. Die Seherin prüft eine Person, ob sie ein Werwolf ist.',
  'Danach sieht die Hexe das Opfer: Einmal im Spiel darf sie heilen, einmal jemanden vergiften.',
  'Am Morgen werden die Toten verkündet und ihre Rollen aufgedeckt. Tote reden nicht mehr mit.',
  'Tagsüber diskutiert ihr und stimmt offen ab. Wer die meisten Stimmen hat, scheidet aus – bei Gleichstand oder mehr „Niemand“-Stimmen niemand.',
  'Stirbt der Jäger, nimmt er sofort jemanden mit.',
  'Das Dorf gewinnt, wenn alle Werwölfe tot sind. Die Werwölfe gewinnen, sobald sie mindestens so viele sind wie alle anderen.',
];
