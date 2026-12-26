import { Profile } from '../profile/profile.model';
import { UNO_DEFAULT_SETTINGS, UNO_HOUSE_RULES, UNO_RULES, UnoSettings } from './uno/uno.model';
import { FLIP7_DEFAULT_TARGET, FLIP7_RULES } from './flip7/flip7.model';
import { SKIPBO_RULES } from './skipbo/skipbo.model';
import { BLACKJACK_RULES } from './blackjack/blackjack.model';
import { ROULETTE_MAX_PLAYERS, ROULETTE_RULES } from './roulette/roulette.model';
import { NIMM6_RULES } from './nimm6/nimm6.model';
import { SKYJO_DEFAULT_SETTINGS, skyjoRules, SkyjoSettings } from './skyjo/skyjo.model';
import { KNIFFEL_RULES } from './kniffel/kniffel.model';
import { SCHIFFE_RULES } from './schiffe/schiffe.model';
import { MENSCH_RULES } from './mensch/mensch.model';
import { DURAK_MAX_PLAYERS, durakRules } from './durak/durak.model';
import {
  categoryLabel,
  IMPOSTER_DEFAULT_SETTINGS,
  IMPOSTER_RULES,
  ImpSettings,
} from './imposter/imposter.model';
import { WERWOLF_DEFAULT_SETTINGS, WERWOLF_RULES, WwSettings } from './werwolf/werwolf.model';

export type LobbyStatus = 'open' | 'started';

// Rahmenbedingungen des Spiels (set_lobby_game). Flip 7: targetScore null = offen ohne
// Punkteziel; Uno: die drei Hausregeln; Skip-Bo: stockSize 5–50, ohne = Standard;
// Blackjack: keine (Konto-Chips; startMoney nur noch in alten Lobbys); Skyjo: endScore 50/100/150 und zwei
// Regeln, ohne = 100 und beide an; Imposter: Tipp, Kategorie, Imposter- und Rundenzahl;
// Werwölfe: Anzahl Werwölfe (0 = automatisch) und die drei Sonderrollen; Durak: Schieben
export interface LobbyGameSettings {
  transfer?: boolean;
  targetScore?: number | null;
  stockSize?: number;
  startMoney?: number;
  stacking?: boolean;
  sevenZero?: boolean;
  drawUntilPlayable?: boolean;
  endScore?: number;
  clearColumns?: boolean;
  doubleEnder?: boolean;
  hints?: boolean;
  showCategory?: boolean;
  imposters?: number;
  rounds?: number;
  category?: string;
  wolves?: number;
  seer?: boolean;
  witch?: boolean;
  hunter?: boolean;
}

// Glücksspiele mit Konto-Chips (Hinweis in der Lobby)
export const CHIP_GAMES = ['blackjack', 'roulette'];
export const isChipGame = (gameKey: string | null | undefined): boolean =>
  CHIP_GAMES.includes(gameKey ?? '');

// Gleiche Grenze wie in der DB (_add_lobby_member); die Mindestzahl hängt vom Spiel ab
export const LOBBY_MAX_MEMBERS = 8;

// Nur die Profilfelder, die die Lobby anzeigt
export type LobbyProfile = Pick<Profile, 'id' | 'username' | 'display_name' | 'is_guest'>;

export interface LobbySummary {
  id: string;
  host_user_id: string;
  hostName: string;
  status: LobbyStatus;
  game_key: string | null;
  game_settings: LobbyGameSettings | null;
  created_at: string;
  memberCount: number;
}

export interface LobbyMember {
  user_id: string;
  ready: boolean;
  joined_at: string;
  name: string;
  profile: LobbyProfile | null;
}

export interface LobbyDetail {
  id: string;
  host_user_id: string;
  status: LobbyStatus;
  game_key: string | null;
  game_settings: LobbyGameSettings | null;
  created_at: string;
  started_at: string | null;
  // Nur für den Host lesbar (RLS), sonst null
  code: string | null;
  // Siege seit Eröffnen der Lobby je user_id (Uno: je Runde), zählen die Ergebnis-Trigger
  wins: Record<string, number>;
  members: LobbyMember[];
}

export const displayNameOf = (profile: LobbyProfile | null | undefined): string =>
  profile ? profile.display_name || profile.username : 'Unbekannt';

// Nachricht im Lobby-Chat; game_key: Spielvorschlag aus der Übersicht
export interface LobbyMessage {
  id: number;
  user_id: string;
  body: string;
  game_key: string | null;
  created_at: string;
}

// Lesebestätigung: bis zu welcher Nachricht jemand den Chat gelesen hat und wann
export interface LobbyChatRead {
  user_id: string;
  last_read_id: number;
  read_at: string;
}

// So viele Nachrichten lädt der Chat (die Datenbank hält je Lobby 200)
export const LOBBY_CHAT_LIMIT = 100;

// Abend-Gewinner: die Mitglieder mit den meisten Siegen (Gleichstand = mehrere); null ohne Siege
export function eveningWinners(
  lobby: Pick<LobbyDetail, 'wins' | 'members'>,
): { names: string[]; wins: number } | null {
  const wins = Math.max(0, ...lobby.members.map((member) => lobby.wins[member.user_id] ?? 0));
  if (!wins) return null;
  const names = lobby.members
    .filter((member) => lobby.wins[member.user_id] === wins)
    .map((member) => member.name);
  return { names, wins };
}

// Wie start_lobby: alle bereit (Spielerzahl prüft startBlocker je Spiel)
export const canStartLobby = (members: LobbyMember[]): boolean =>
  members.length > 0 && members.every((member) => member.ready);

// Reiter der Spielauswahl, in dieser Reihenfolge
export const GAME_KINDS = [
  { key: 'karten', label: 'Karten' },
  { key: 'casino', label: 'Casino' },
  { key: 'brett', label: 'Brett & Würfel' },
  { key: 'party', label: 'Party' },
] as const;

// Wählbare Spiele; Grenzen wie in der DB (start_lobby)
export const GAMES = [
  {
    key: 'flip-7',
    kind: 'karten',
    tile: 'var(--tile-pink)',
    tagline: 'Karten ziehen, nicht doppeln',
    name: 'Flip 7',
    icon: 'style',
    blurb: 'Karten ziehen, Punkte sammeln – aber keine Zahl doppelt!',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  {
    key: 'skip-bo',
    kind: 'karten',
    tile: 'var(--tile-blue)',
    tagline: 'Stapel leer spielen',
    name: 'Skip-Bo',
    icon: 'layers',
    blurb: 'Spielstapel leer spielen – Karten von 1 bis 12 in die Mitte legen.',
    minPlayers: 2,
    maxPlayers: 6,
    url: null,
  },
  {
    key: 'uno',
    kind: 'karten',
    tile: 'var(--tile-orange)',
    tagline: 'Farbe oder Zahl bedienen',
    name: 'Uno',
    icon: 'view_carousel',
    blurb: 'Farbe oder Zahl bedienen – wer zuerst alle Karten los ist, gewinnt.',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  // Russisches Kartenspiel: angreifen, verteidigen, nicht der Letzte sein
  {
    key: 'durak',
    kind: 'karten',
    tile: 'var(--tile-red)',
    tagline: 'Nicht als Letzter Karten halten',
    name: 'Durak',
    icon: 'shield',
    blurb: 'Angreifen, schlagen, zulegen – wer am Ende noch Karten hat, ist der Durak.',
    minPlayers: 2,
    maxPlayers: DURAK_MAX_PLAYERS,
    url: null,
  },
  // Gegen den Dealer, daher auch allein
  {
    key: 'blackjack',
    kind: 'casino',
    tile: 'var(--tile-purple)',
    tagline: 'Gegen den Dealer bis 21',
    name: 'Blackjack',
    icon: 'casino',
    blurb: 'Gegen den Dealer an 21 heran, ohne zu überkaufen – allein oder zu fünft.',
    minPlayers: 1,
    maxPlayers: 5,
    url: null,
  },
  // Europäisches Roulette, mit denselben Konto-Chips wie Blackjack
  {
    key: 'roulette',
    kind: 'casino',
    tile: 'var(--tile-green)',
    tagline: 'Setzen, drehen, hoffen',
    name: 'Roulette',
    icon: 'track_changes',
    blurb: 'Alle setzen gleichzeitig – gedreht wird, wenn alle bereit sind.',
    minPlayers: 1,
    maxPlayers: ROULETTE_MAX_PLAYERS,
    url: null,
  },
  {
    key: 'nimm-6',
    kind: 'karten',
    tile: 'var(--tile-blue)',
    tagline: 'Wer die 6. Karte legt, nimmt',
    name: 'Nimm 6',
    icon: 'view_week',
    blurb: 'Alle legen gleichzeitig – wer die 6. Karte einer Reihe legt, kassiert Hornochsen.',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  {
    key: 'skyjo',
    kind: 'karten',
    tile: 'var(--tile-teal)',
    tagline: 'Raster aufdecken, wenig Punkte',
    name: 'Skyjo',
    icon: 'grid_view',
    blurb: 'Karten aufdecken und tauschen – wer am wenigsten Punkte hat, gewinnt.',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  {
    key: 'kniffel',
    kind: 'brett',
    tile: 'var(--tile-red)',
    tagline: 'Würfeln, halten, eintragen',
    name: 'Kniffel',
    icon: 'table_chart',
    blurb: 'Dreimal würfeln, Würfel halten und den Block füllen – die höchste Summe gewinnt.',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  // Klassisches Brett mit vier Farben
  {
    key: 'mensch',
    kind: 'brett',
    tile: 'var(--tile-green)',
    tagline: 'Würfeln, ziehen, rauswerfen',
    name: 'Mensch ärgere dich nicht',
    icon: 'apps',
    blurb:
      'Mit einer 6 raus aus dem Haus, Gegner rauswerfen und alle vier Figuren ins Ziel bringen.',
    minPlayers: 2,
    maxPlayers: 4,
    url: null,
  },
  {
    key: 'schiffe',
    kind: 'brett',
    tile: 'var(--tile-teal)',
    tagline: 'Zu zweit zielen und treffen',
    name: 'Schiffe versenken',
    icon: 'directions_boat',
    blurb: 'Fünf Schiffe verstecken und abwechselnd schießen. Wer trifft, darf nochmal.',
    minPlayers: 2,
    maxPlayers: 2,
    url: null,
  },
  // Rede-Spiele: geheime Rollen, die App ist der Erzähler
  {
    key: 'imposter',
    kind: 'party',
    tile: 'var(--tile-orange)',
    tagline: 'Wer kennt das Wort nicht?',
    name: 'Imposter',
    icon: 'theater_comedy',
    blurb:
      'Alle kennen das geheime Wort – nur der Imposter nicht. Hinweise geben, bluffen und entlarven.',
    minPlayers: 3,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  {
    key: 'werwolf',
    kind: 'party',
    tile: 'var(--tile-gray)',
    tagline: 'Nachts fressen, tagsüber lügen',
    name: 'Werwölfe',
    icon: 'pets',
    blurb: 'Werwölfe, Seherin, Hexe und Jäger – die App erzählt, ihr diskutiert und stimmt ab.',
    minPlayers: 4,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: null,
  },
  // Läuft extern; die Lobby zeigt nur den Link
  {
    key: 'monopoly',
    kind: 'brett',
    tile: 'var(--tile-green)',
    tagline: 'Extern auf richup.io',
    name: 'Monopoly',
    icon: 'apartment',
    blurb: 'Straßen kaufen, Häuser bauen, Miete kassieren – gespielt auf richup.io.',
    minPlayers: 2,
    maxPlayers: LOBBY_MAX_MEMBERS,
    url: 'https://richup.io',
  },
] as const;

export const gameOf = (gameKey: string | null | undefined) =>
  GAMES.find((game) => game.key === gameKey) ?? null;

// Passt die Runde nicht zum Spiel, steht hier warum. Allein zählt „zu wenige“ nicht: Dann kommen
// die anderen meist erst noch
export function playerMismatch(game: (typeof GAMES)[number], players: number): string | null {
  if (players > game.maxPlayers) return `höchstens ${game.maxPlayers} Spieler, ihr seid ${players}`;
  if (players > 1 && players < game.minPlayers)
    return `ab ${game.minPlayers} Spielern, ihr seid ${players}`;
  return null;
}

// Spiele mit eigenem Einstellungs-Sheet (Zahnrad in der Lobby); die übrigen haben keine
const GAMES_WITH_SETTINGS = ['flip-7', 'skip-bo', 'uno', 'durak', 'skyjo', 'imposter', 'werwolf'];
export const hasGameSettings = (gameKey: string | null | undefined): boolean =>
  GAMES_WITH_SETTINGS.includes(gameKey ?? '');

export const gameName = (gameKey: string | null | undefined): string | null =>
  gameOf(gameKey)?.name ?? null;

// Warum der Host (noch) nicht starten kann, unabhängig von der Bereitschaft; null = Spiel passt
export function startBlocker(
  gameKey: string | null | undefined,
  memberCount: number,
): string | null {
  const game = gameOf(gameKey);
  if (!game) return 'Der Host muss noch ein Spiel auswählen.';
  if (game.url) return `${game.name} spielt ihr direkt über den Link oben.`;
  if (memberCount < game.minPlayers) {
    return `${game.name} braucht mindestens ${game.minPlayers} Spieler.`;
  }
  return memberCount > game.maxPlayers
    ? `${game.name} geht mit höchstens ${game.maxPlayers} Spielern.`
    : null;
}

// Einstellungen kurz, z. B. "bis 200 Punkte", "Offen", "15 Karten", "Stapeln, 7-0" oder
// "1.000 Startgeld"; null ohne
export function settingsLabel(
  gameKey: string | null | undefined,
  settings: LobbyGameSettings | null | undefined,
): string | null {
  if (gameKey === 'uno') {
    const rules = UNO_HOUSE_RULES.filter((rule) => settings?.[rule.key]).map((rule) => rule.short);
    return rules.length ? rules.join(', ') : null;
  }
  if (gameKey === 'skip-bo') {
    return settings?.stockSize ? `${settings.stockSize} Karten` : null;
  }
  if (gameKey === 'durak') return settings?.transfer ? 'mit Schieben' : null;
  if (gameKey === 'skyjo') {
    const skyjo = skyjoSettingsOf(settings);
    const off = [
      !skyjo.clearColumns && 'ohne Spalten',
      !skyjo.doubleEnder && 'ohne Verdoppeln',
    ].filter(Boolean);
    return [`bis ${skyjo.endScore} Punkte`, ...off].join(', ');
  }
  if (gameKey === 'imposter') {
    const imposter = imposterSettingsOf(settings);
    return [
      categoryLabel(imposter.category),
      imposter.hints ? 'mit Tipp' : 'ohne Tipp',
      `${imposter.rounds} ${imposter.rounds === 1 ? 'Runde' : 'Runden'}`,
      imposter.imposters > 1 && '2 Imposter',
    ]
      .filter(Boolean)
      .join(', ');
  }
  if (gameKey === 'werwolf') {
    const werwolf = werwolfSettingsOf(settings);
    const specials = [
      werwolf.seer && 'Seherin',
      werwolf.witch && 'Hexe',
      werwolf.hunter && 'Jäger',
    ].filter(Boolean);
    const wolves = werwolf.wolves ? `${werwolf.wolves} Werw.` : 'Werwölfe auto';
    return [wolves, ...specials].join(', ');
  }
  if (gameKey !== 'flip-7') return null;

  const target = settings?.targetScore;
  return typeof target === 'number' ? `bis ${target} Punkte` : 'Offen';
}

// Punkteziel einer Flip-7-Lobby: ohne Eintrag der Standard, null = offen
export const flip7TargetOf = (settings: LobbyGameSettings | null | undefined): number | null =>
  settings?.targetScore === undefined ? FLIP7_DEFAULT_TARGET : settings.targetScore;

export const skyjoSettingsOf = (settings: LobbyGameSettings | null | undefined): SkyjoSettings => ({
  endScore: settings?.endScore ?? SKYJO_DEFAULT_SETTINGS.endScore,
  clearColumns: settings?.clearColumns ?? SKYJO_DEFAULT_SETTINGS.clearColumns,
  doubleEnder: settings?.doubleEnder ?? SKYJO_DEFAULT_SETTINGS.doubleEnder,
});

export const imposterSettingsOf = (
  settings: LobbyGameSettings | null | undefined,
): ImpSettings => ({
  hints: settings?.hints ?? IMPOSTER_DEFAULT_SETTINGS.hints,
  showCategory: settings?.showCategory ?? IMPOSTER_DEFAULT_SETTINGS.showCategory,
  imposters: settings?.imposters ?? IMPOSTER_DEFAULT_SETTINGS.imposters,
  rounds: settings?.rounds ?? IMPOSTER_DEFAULT_SETTINGS.rounds,
  category: settings?.category ?? IMPOSTER_DEFAULT_SETTINGS.category,
});

export const werwolfSettingsOf = (settings: LobbyGameSettings | null | undefined): WwSettings => ({
  wolves: settings?.wolves ?? WERWOLF_DEFAULT_SETTINGS.wolves,
  seer: settings?.seer ?? WERWOLF_DEFAULT_SETTINGS.seer,
  witch: settings?.witch ?? WERWOLF_DEFAULT_SETTINGS.witch,
  hunter: settings?.hunter ?? WERWOLF_DEFAULT_SETTINGS.hunter,
});

export const unoRulesOf = (settings: LobbyGameSettings | null | undefined): UnoSettings => ({
  stacking: settings?.stacking ?? UNO_DEFAULT_SETTINGS.stacking,
  sevenZero: settings?.sevenZero ?? UNO_DEFAULT_SETTINGS.sevenZero,
  drawUntilPlayable: settings?.drawUntilPlayable ?? UNO_DEFAULT_SETTINGS.drawUntilPlayable,
});

// Kurzregeln je Spiel (Uno mit den aktiven Hausregeln); leer für externe Spiele
export function rulesOf(
  gameKey: string | null | undefined,
  settings: LobbyGameSettings | null | undefined,
): readonly string[] {
  if (gameKey === 'flip-7') return FLIP7_RULES;
  if (gameKey === 'skip-bo') return SKIPBO_RULES;
  if (gameKey === 'blackjack') return BLACKJACK_RULES;
  if (gameKey === 'roulette') return ROULETTE_RULES;
  if (gameKey === 'nimm-6') return NIMM6_RULES;
  if (gameKey === 'kniffel') return KNIFFEL_RULES;
  if (gameKey === 'mensch') return MENSCH_RULES;
  if (gameKey === 'schiffe') return SCHIFFE_RULES;
  if (gameKey === 'durak') return durakRules(!!settings?.transfer);
  if (gameKey === 'imposter') return IMPOSTER_RULES;
  if (gameKey === 'werwolf') return WERWOLF_RULES;
  if (gameKey === 'skyjo') return skyjoRules(skyjoSettingsOf(settings));
  if (gameKey !== 'uno') return [];
  const active = unoRulesOf(settings);
  return [...UNO_RULES, ...UNO_HOUSE_RULES.filter((rule) => active[rule.key]).map((r) => r.rule)];
}
