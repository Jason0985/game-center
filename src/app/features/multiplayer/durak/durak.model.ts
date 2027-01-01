// Durak: Anzeige-Logik. Die Spielregeln selbst laufen nur in der Datenbank
// (supabase/migrations/20261224120000_durak.sql); hier wird nur gespiegelt, was die Anzeige,
// die Sortierung der Hand und die Meldungen bei einem falschen Zug brauchen.

import { cardName as bjCardName, suitOf } from '../blackjack/blackjack.model';
import { cardCount, FlatLayout } from '../table/table.model';

export type DurakSuit = 'S' | 'H' | 'D' | 'C';
// Wert + Farbe wie bei Blackjack: '6H', '10S', 'QD', 'AC'
export type DurakCard = string;

export type DurakEventType =
  | 'start'
  | 'attack'
  | 'defend'
  | 'transfer'
  | 'taking'
  | 'take'
  | 'beaten'
  | 'draw'
  | 'pass'
  | 'out'
  | 'durak'
  | 'tie'
  | 'skip'
  | 'left'
  | 'end';

export interface DurakEvent {
  t: DurakEventType;
  seat?: number;
  card?: DurakCard;
  // defend: auf welche Angriffskarte
  on?: DurakCard;
  // transfer: an wen weitergeschoben wurde
  to?: number;
  // take/beaten/draw: Anzahl
  n?: number;
  round?: number;
  // Nur im round_log: Angriff und Zeitpunkt (Serverzeit)
  r?: number;
  at?: string;
}

// Ein Angriff auf dem Tisch: Angriffskarte, Abwehr (null = offen), wer sie gelegt hat
export interface DurakPair {
  a: DurakCard;
  d: DurakCard | null;
  s: number;
}

export interface DurakPlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  hand_count: number;
  // Reihenfolge des Rausgehens (1 = zuerst), null = noch dabei
  out_rank: number | null;
  name: string;
}

// Nur die Spalten, die die Anzeige braucht (durak.service.ts lädt genau diese)
export interface DurakGame {
  id: string;
  status: 'playing' | 'finished';
  seat_count: number;
  round_no: number;
  trump_card: DurakCard | null;
  trump_suit: DurakSuit | null;
  talon_count: number;
  discard_count: number;
  attacker_seat: number | null;
  defender_seat: number | null;
  table_cards: DurakPair[];
  // Lobby-Regel „Schieben“: der Verteidiger darf mit gleichem Wert weiterschieben
  transfer: boolean;
  bout_limit: number;
  taking: boolean;
  passed: number[];
  durak_seat: number | null;
  // Angriff, auf den sich Züge beziehen
  turn_no: number;
  last_events: DurakEvent[];
  round_log: DurakEvent[];
  waiting_since: string | null;
  players: DurakPlayer[];
  // Eigene Hand (RLS); in der Reihenfolge, in der gezogen wurde
  hand: DurakCard[];
  // Wer gerade etwas tun muss (für Ton, Überspringen und Zeiger), aus dem Stand berechnet
  turn_seat: number | null;
}

export const DURAK_SKIP_AFTER_S = 30;
export const DURAK_MAX_PLAYERS = 6;

export const DURAK_RULES = [
  'Gespielt wird mit 36 Karten (6 bis Ass), jeder hat 6 Karten. Die Karte quer unter dem Stapel bestimmt Trumpf. Wer am Ende als Letzter noch Karten hat, ist der Durak.',
  'Wer den niedrigsten Trumpf hat, greift zuerst an und legt eine beliebige Karte. Der Nächste im Uhrzeigersinn verteidigt.',
  'Verteidigen: jede Angriffskarte mit einer höheren Karte derselben Farbe schlagen oder mit Trumpf. Trumpf schlägt man nur mit höherem Trumpf.',
  'Danach dürfen alle außer dem Verteidiger zulegen – nur Werte, die schon auf dem Tisch liegen. Höchstens 6 Karten je Angriff und nie mehr, als der Verteidiger Karten hat.',
  'Jeder Angreifer entscheidet selbst, wann er aufhört: Der Angreifer tippt „Angriff beenden“, die anderen „Fertig“ – man muss nicht alles legen, was passt.',
  'Alles geschlagen und alle sind fertig: Die Karten kommen weg, der Verteidiger greift als Nächster an.',
  'Wer nicht schlagen kann oder will, nimmt alles auf. Pech gehabt: Die anderen dürfen vorher noch zulegen, bis alle fertig sind. Dann greift der Spieler nach ihm an.',
  'Nach jedem Angriff füllen alle auf 6 Karten auf, der Angreifer zuerst, der Verteidiger zuletzt. Ist der Stapel leer, ist raus, wer keine Karten mehr hat.',
];

export const DURAK_TRANSFER_RULE =
  'Schieben (in der Lobby einstellbar): Solange der Verteidiger noch nichts geschlagen hat, darf er eine Karte vom gleichen Wert wie die Angriffskarten dazulegen. Dann verteidigt der Nächste alle Karten – wenn er genug Karten hat und höchstens 6 auf dem Tisch liegen. Der kann wieder weiterschieben.';

/** Regeln für die Lobby bzw. das Spiel, mit Schieben, wenn es eingestellt ist. */
export function durakRules(transfer: boolean): readonly string[] {
  return transfer ? [...DURAK_RULES, DURAK_TRANSFER_RULE] : DURAK_RULES;
}

// Werte und Farben
const VALUES: Record<string, number> = { J: 11, Q: 12, K: 13, A: 14 };
export const valueOf = (card: DurakCard): number => {
  const rank = card.slice(0, -1);
  return VALUES[rank] ?? Number(rank);
};
export const suitKey = (card: DurakCard): DurakSuit => card.slice(-1) as DurakSuit;
export const cardName = (card: DurakCard): string => bjCardName(card);
export const suitName = (suit: DurakSuit): string => suitOf(`A${suit}`).name;
export const suitPath = (suit: DurakSuit): string => suitOf(`A${suit}`).path;
export const isRed = (suit: DurakSuit): boolean => suit === 'H' || suit === 'D';

// Schlägt defense die Karte attack? Wie _durak_beats in der Datenbank
export function beats(attack: DurakCard, defense: DurakCard, trump: DurakSuit | null): boolean {
  if (suitKey(defense) === suitKey(attack)) return valueOf(defense) > valueOf(attack);
  return suitKey(defense) === trump;
}

// Werte, die gerade auf dem Tisch liegen (nur diese darf man zulegen)
export function tableValues(pairs: readonly DurakPair[]): Set<number> {
  const values = new Set<number>();
  for (const pair of pairs) {
    values.add(valueOf(pair.a));
    if (pair.d) values.add(valueOf(pair.d));
  }
  return values;
}

export const openPairs = (pairs: readonly DurakPair[]): number =>
  pairs.filter((pair) => !pair.d).length;

// Sortierung der eigenen Hand (⋮-Menü); own = wie selbst gezogen
export type DurakSort = 'suit' | 'rank' | 'own';

export const SORT_OPTIONS: { key: DurakSort; label: string; sub: string; icon: string }[] = [
  { key: 'suit', label: 'Nach Farbe', sub: 'Trumpf rechts', icon: 'style' },
  { key: 'rank', label: 'Nach Wert', sub: 'Trumpf rechts', icon: 'format_list_numbered' },
  {
    key: 'own',
    label: 'Eigene Reihenfolge',
    sub: 'Karten ziehen zum Sortieren',
    icon: 'pan_tool',
  },
];

// Farben abwechselnd rot/schwarz, Trumpf immer zuletzt
const SUIT_ORDER: DurakSuit[] = ['S', 'H', 'C', 'D'];

export function sortHand(
  cards: readonly DurakCard[],
  mode: 'suit' | 'rank',
  trump: DurakSuit | null,
): DurakCard[] {
  const suits = SUIT_ORDER.filter((suit) => suit !== trump);
  const suitRank = (card: DurakCard) =>
    suitKey(card) === trump ? 9 : suits.indexOf(suitKey(card));
  return [...cards].sort((a, b) => {
    const trumpA = suitKey(a) === trump ? 1 : 0;
    const trumpB = suitKey(b) === trump ? 1 : 0;
    if (mode === 'rank') {
      return trumpA - trumpB || valueOf(a) - valueOf(b) || suitRank(a) - suitRank(b);
    }
    return suitRank(a) - suitRank(b) || valueOf(a) - valueOf(b);
  });
}

// Hand in der gewählten Sortierung. Eigene Reihenfolge: Was schon da war (before), bleibt
// stehen; neue Karten rutschen an ihren Platz in der Farbe.
export function arrangeHand(
  cards: readonly DurakCard[],
  mode: DurakSort,
  trump: DurakSuit | null,
  before: readonly DurakCard[] = [],
): DurakCard[] {
  if (mode !== 'own') return sortHand(cards, mode, trump);
  const known = before.filter((card) => cards.includes(card));
  const fresh = cards.filter((card) => !known.includes(card));
  return sortHand(fresh, 'suit', trump).reduce(
    (hand, card) => insertCard(hand, card, trump),
    known,
  );
}

// Hinter die nächstkleinere Karte derselben Farbe, sonst vor die nächstgrößere; eine neue Farbe
// kommt ans Ende, aber vor die Trümpfe rechts
function insertCard(
  hand: readonly DurakCard[],
  card: DurakCard,
  trump: DurakSuit | null,
): DurakCard[] {
  const value = valueOf(card);
  const mates = hand
    .map((item, index) => ({ index, suit: suitKey(item), value: valueOf(item) }))
    .filter((item) => item.suit === suitKey(card))
    .sort((a, b) => a.value - b.value);
  const below = mates.filter((item) => item.value < value).at(-1);
  let at = below ? below.index + 1 : (mates[0]?.index ?? hand.length);
  if (!mates.length && suitKey(card) !== trump) {
    while (at > 0 && suitKey(hand[at - 1]) === trump) at--;
  }
  return [...hand.slice(0, at), card, ...hand.slice(at)];
}

// Eine Karte innerhalb der Hand verschieben (Ziehen zum Sortieren)
export function moveCard(cards: readonly DurakCard[], card: DurakCard, to: number): DurakCard[] {
  const rest = cards.filter((item) => item !== card);
  const index = Math.max(0, Math.min(rest.length, to));
  return [...rest.slice(0, index), card, ...rest.slice(index)];
}

// Was ich gerade bin
export type DurakRole = 'attacker' | 'defender' | 'thrower' | 'out' | 'watching';

export function roleOf(game: DurakGame, seat: number | null): DurakRole {
  const player = game.players.find((item) => item.seat === seat);
  if (game.status !== 'playing' || !player || player.state !== 'active') return 'watching';
  if (player.out_rank !== null) return 'out';
  if (seat === game.defender_seat) return 'defender';
  if (seat === game.attacker_seat) return 'attacker';
  return 'thrower';
}

// Wer etwas tun muss: Angreifer bei leerem Tisch, Verteidiger bei offener Karte (außer beim
// Aufnehmen); sonst warten alle auf die Zuleger (null)
export function activeSeatOf(
  game: Pick<DurakGame, 'status' | 'attacker_seat' | 'defender_seat' | 'table_cards' | 'taking'>,
): number | null {
  if (game.status !== 'playing') return null;
  if (!game.table_cards.length) return game.attacker_seat;
  if (!game.taking && openPairs(game.table_cards) > 0) return game.defender_seat;
  return null;
}

// Prüfungen vor dem Zug (die Datenbank prüft dasselbe noch einmal). null = erlaubt
export function attackProblem(
  game: DurakGame,
  seat: number | null,
  card: DurakCard,
): string | null {
  const role = roleOf(game, seat);
  if (role === 'defender') return 'Du verteidigst – leg die Karte auf eine Angriffskarte.';
  if (role === 'out' || role === 'watching') return 'Du spielst gerade nicht mit.';
  if (!game.table_cards.length) {
    return role === 'attacker' ? null : 'Die erste Karte legt der Angreifer.';
  }
  if (!tableValues(game.table_cards).has(valueOf(card))) {
    return 'Zulegen geht nur mit einem Wert, der schon auf dem Tisch liegt.';
  }
  if (game.table_cards.length >= game.bout_limit) {
    return 'In diesem Angriff geht keine Karte mehr dazu.';
  }
  const defender = game.players.find((player) => player.seat === game.defender_seat);
  if (!game.taking && defender && openPairs(game.table_cards) >= defender.hand_count) {
    return 'Der Verteidiger hat nicht mehr Karten.';
  }
  return null;
}

export function defendProblem(
  game: DurakGame,
  seat: number | null,
  index: number,
  card: DurakCard,
): string | null {
  if (roleOf(game, seat) !== 'defender') return 'Schlagen darf nur, wer angegriffen wird.';
  if (game.taking) return 'Du nimmst die Karten schon auf.';
  const pair = game.table_cards[index];
  if (!pair) return 'Diese Angriffskarte gibt es nicht.';
  if (pair.d) return 'Diese Karte ist schon geschlagen.';
  if (!beats(pair.a, card, game.trump_suit)) {
    return suitKey(card) === suitKey(pair.a)
      ? 'Die Karte ist zu niedrig.'
      : 'Nur eine höhere Karte derselben Farbe oder Trumpf sticht.';
  }
  return null;
}

// Schieben erlaubt? null = ja (die Datenbank prüft dasselbe noch einmal)
export function transferProblem(
  game: DurakGame,
  seat: number | null,
  card: DurakCard,
): string | null {
  if (!game.transfer) return 'Schieben ist in diesem Spiel aus.';
  if (roleOf(game, seat) !== 'defender') return 'Schieben kann nur, wer angegriffen wird.';
  if (game.taking) return 'Du nimmst die Karten schon auf.';
  if (!game.table_cards.length) return 'Erst muss angegriffen werden.';
  if (game.table_cards.some((pair) => pair.d)) {
    return 'Schieben geht nur, bevor du eine Karte geschlagen hast.';
  }
  if (game.table_cards.some((pair) => valueOf(pair.a) !== valueOf(card))) {
    return 'Schieben geht nur mit dem gleichen Wert wie die Angriffskarten.';
  }
  const count = game.table_cards.length + 1;
  if (count > 6) return 'Mehr als 6 Karten gehen nicht.';
  const next = nextActiveSeat(game, seat);
  const nextPlayer = game.players.find((player) => player.seat === next);
  if (!nextPlayer || nextPlayer.hand_count < count) {
    return 'Der Nächste hat nicht genug Karten zum Verteidigen.';
  }
  return null;
}

export type DefenderMove =
  { act: 'defend'; index: number } | { act: 'transfer' } | { act: null; problem: string };

// Was eine abgelegte Karte des Verteidigers bewirkt. over: offene Angriffskarte, auf der sie
// liegt (null = daneben); nearest: die nächste offene. Geht nur eins von beiden, gilt das, egal
// wo die Karte liegt; geht beides (Trumpf mit gleichem Wert), heißt „darauf“ schlagen und
// „daneben“ schieben.
export function defenderMove(
  game: DurakGame,
  seat: number | null,
  card: DurakCard,
  over: number | null,
  nearest: number | null,
): DefenderMove {
  const beatable = (index: number | null) =>
    index !== null && defendProblem(game, seat, index, card) === null;
  if (over !== null && beatable(over)) return { act: 'defend', index: over };
  const transfer = transferProblem(game, seat, card);
  if (transfer === null) return { act: 'transfer' };
  if (over === null) {
    if (nearest !== null && beatable(nearest)) return { act: 'defend', index: nearest };
    // Die nächste sticht sie nicht, aber genau eine andere
    const others = game.table_cards.map((_, index) => index).filter(beatable);
    if (others.length === 1) return { act: 'defend', index: others[0] };
  }
  const target = over ?? nearest;
  if (target === null) {
    return {
      act: null,
      problem: game.taking
        ? 'Du nimmst die Karten schon auf.'
        : 'Gerade gibt es nichts zu schlagen.',
    };
  }
  // Gleicher Wert: Da war Schieben gemeint, also sagen, warum es nicht geht
  const sameValue = game.table_cards.every((pair) => valueOf(pair.a) === valueOf(card));
  return {
    act: null,
    problem:
      game.transfer && sameValue && !game.taking
        ? transfer
        : (defendProblem(game, seat, target, card) ?? transfer),
  };
}

// Nächster Sitz reihum, der noch mitspielt (wie _durak_next_in)
export function nextActiveSeat(
  game: Pick<DurakGame, 'players' | 'seat_count'>,
  from: number | null,
): number | null {
  if (from === null) return null;
  for (let step = 1; step < game.seat_count; step++) {
    const seat = (from + step) % game.seat_count;
    const player = game.players.find((item) => item.seat === seat);
    if (player && player.state === 'active' && player.out_rank === null) return seat;
  }
  return null;
}

// Hilfetext beim ersten Spiel: was ich jetzt tun kann (ohne zu verraten, welche Karte passt)
export function helpText(game: DurakGame, seat: number | null): string | null {
  const role = roleOf(game, seat);
  const passed = seat !== null && game.passed.includes(seat);
  const empty = !game.table_cards.length;
  switch (role) {
    case 'attacker':
    case 'thrower': {
      const stop = role === 'attacker' ? '„Angriff beenden“' : '„Fertig“';
      if (empty) {
        return role === 'attacker'
          ? 'Du greifst an: Zieh eine Karte irgendwohin auf den Tisch.'
          : 'Gleich legt der Angreifer die erste Karte. Danach darfst du zulegen.';
      }
      if (passed) return 'Du bist fertig. Die Runde geht weiter, bis alle fertig sind.';
      return game.taking
        ? `Der Verteidiger nimmt auf. Du darfst ihm noch Karten mit Werten vom Tisch mitgeben – oder ${stop}.`
        : `Zulegen: nur Werte, die schon auf dem Tisch liegen. Willst du nicht mehr: ${stop}.`;
    }
    case 'defender':
      if (game.taking) return 'Du nimmst alles auf, sobald die anderen fertig sind.';
      if (empty) return 'Du wirst angegriffen. Warte auf die erste Karte.';
      if (game.transfer && !game.table_cards.some((pair) => pair.d)) {
        return 'Schlag die Angriffskarte: höher in derselben Farbe oder Trumpf. Mit gleichem Wert schiebst du weiter. Sonst „Aufnehmen“.';
      }
      return openPairs(game.table_cards)
        ? 'Du verteidigst: Zieh eine Karte auf die Angriffskarte – höher in derselben Farbe oder Trumpf. Sonst „Aufnehmen“.'
        : 'Alles geschlagen. Jetzt legen die anderen nach oder sind fertig.';
    case 'out':
      return 'Du bist raus – schau zu, wer der Durak wird.';
    default:
      return null;
  }
}

// Der Verteidiger nimmt auf, aber erst, wenn alle anderen fertig sind: Aufforderung an jeden,
// der noch zulegen oder aufhören muss. null = nichts zu tun
export function takingPrompt(
  game: DurakGame,
  seat: number | null,
): { title: string; text: string } | null {
  const role = roleOf(game, seat);
  if (!game.taking || !game.table_cards.length || (role !== 'attacker' && role !== 'thrower')) {
    return null;
  }
  if (seat !== null && game.passed.includes(seat)) return null;
  const name = game.players.find((player) => player.seat === game.defender_seat)?.name;
  const full = game.table_cards.length >= game.bout_limit;
  const attacker = role === 'attacker';
  return {
    title: `${name ?? 'Der Verteidiger'} nimmt auf`,
    text: full
      ? attacker
        ? 'Beende jetzt den Angriff'
        : 'Tippe auf „Fertig“'
      : `Leg noch was nach oder ${attacker ? 'beende den Angriff' : 'tippe „Fertig“'}`,
  };
}

// Verlauf und Kopfzeile
export function describeEvent(
  event: DurakEvent,
  players: readonly Pick<DurakPlayer, 'seat' | 'name'>[],
  mySeat: number | null,
): string {
  const nameOf = (seat: number | undefined, du: string) =>
    seat !== undefined && seat === mySeat
      ? du
      : (players.find((player) => player.seat === seat)?.name ?? 'Jemand');
  const me = event.seat !== undefined && event.seat === mySeat;
  const verb = (du: string, er: string) => `${nameOf(event.seat, 'Du')} ${me ? du : er}`;
  const card = event.card ? cardName(event.card) : 'eine Karte';

  switch (event.t) {
    case 'start':
      return `Runde ${event.round ?? 1} beginnt – ${nameOf(event.seat, 'du')} ${me ? 'greifst' : 'greift'} an`;
    case 'attack':
      return `${verb('legst', 'legt')} ${card}`;
    case 'defend':
      return `${verb('schlägst', 'schlägt')} ${event.on ? cardName(event.on) : 'eine Karte'} mit ${card}`;
    case 'transfer':
      return `${verb('schiebst', 'schiebt')} mit ${card} weiter an ${nameOf(event.to, 'dich')}`;
    case 'taking':
      return `${verb('nimmst', 'nimmt')} auf`;
    case 'take':
      return `${verb('nimmst', 'nimmt')} ${cardCount(event.n ?? 0)} auf`;
    case 'beaten':
      return `${verb('hast', 'hat')} alles abgewehrt`;
    case 'draw':
      return `${verb('ziehst', 'zieht')} ${cardCount(event.n ?? 0)}`;
    case 'pass':
      return `${verb('bist', 'ist')} fertig`;
    case 'out':
      return `${verb('bist', 'ist')} raus`;
    case 'durak':
      return me ? 'Du bist der Durak!' : `${nameOf(event.seat, 'Du')} ist der Durak!`;
    case 'tie':
      return 'Unentschieden – kein Durak';
    case 'skip':
      return me ? 'Du wurdest übersprungen' : `${nameOf(event.seat, 'Du')} wurde übersprungen`;
    case 'left':
      return `${nameOf(event.seat, 'Du')} hat das Spiel verlassen`;
    case 'end':
      return 'Der Host hat das Spiel beendet';
  }
}

const MUTED = 'var(--color-text-muted)';

export function eventIcon(event: DurakEvent): { icon: string; color: string } {
  switch (event.t) {
    case 'attack':
      return { icon: 'swords', color: 'var(--table-danger)' };
    case 'defend':
      return { icon: 'shield', color: 'var(--color-primary-light)' };
    case 'transfer':
      return { icon: 'swap_horiz', color: 'var(--color-primary-light)' };
    case 'taking':
    case 'take':
      return { icon: 'back_hand', color: 'var(--table-gold)' };
    case 'beaten':
      return { icon: 'verified_user', color: 'var(--table-green, #43b77a)' };
    case 'draw':
      return { icon: 'style', color: MUTED };
    case 'pass':
      return { icon: 'check', color: MUTED };
    case 'out':
      return { icon: 'emoji_events', color: 'var(--table-gold)' };
    case 'durak':
      return { icon: 'sentiment_very_dissatisfied', color: 'var(--table-danger)' };
    case 'tie':
      return { icon: 'handshake', color: MUTED };
    case 'start':
      return { icon: 'play_arrow', color: MUTED };
    case 'skip':
      return { icon: 'skip_next', color: MUTED };
    case 'left':
      return { icon: 'logout', color: MUTED };
    case 'end':
      return { icon: 'stop_circle', color: MUTED };
  }
}

export interface DurakRankedPlayer {
  player: DurakPlayer;
  // null = verlassen
  rank: number | null;
}

// Wer zuerst raus war, oben; der Durak unten; gleichzeitig raus = gleicher Platz
export function rankPlayers(players: readonly DurakPlayer[]): DurakRankedPlayer[] {
  const key = (player: DurakPlayer) => player.out_rank ?? Number.MAX_SAFE_INTEGER;
  const active = players
    .filter((player) => player.state !== 'left')
    .sort((a, b) => key(a) - key(b) || a.seat - b.seat);
  return [
    ...active.map((player) => ({
      player,
      rank: active.findIndex((other) => key(other) === key(player)) + 1,
    })),
    ...players
      .filter((player) => player.state === 'left')
      .map((player) => ({ player, rank: null })),
  ];
}

// Handkarten: wenige im Bogen (wie bei Uno, Karten etwas schmaler), viele in Reihen
// übereinander. max: Breite des Bogens, wide: Breite der Reihen (höchstens so breit wie der Platz)
export const HAND_SPEC: Record<
  FlatLayout,
  { w: number; h: number; max: number; wide: number; deg: number; sag: number; lift: number }
> = {
  phone: { w: 56, h: 80, max: 300, wide: 420, deg: 6, sag: 14, lift: 12 },
  hoch: { w: 74, h: 106, max: 620, wide: 700, deg: 5, sag: 18, lift: 18 },
  quer: { w: 68, h: 98, max: 900, wide: 900, deg: 5, sag: 16, lift: 16 },
  laptop: { w: 80, h: 116, max: 900, wide: 900, deg: 5, sag: 20, lift: 18 },
  flach: { w: 50, h: 72, max: 380, wide: 380, deg: 3, sag: 8, lift: 8 },
};

const MAX_ARC_DEG = 44;
const CARD_GAP = 6;
// So viel von jeder Karte ist mindestens zu sehen (Anteil der Breite); passt das nicht, kommt
// eine Reihe dazu. Von den hinteren Reihen schaut der obere Teil mit Wert und Farbe heraus.
const MIN_VISIBLE = 0.42;
const ROW_PEEK = 0.45;

export interface HandPlace {
  x: number;
  y: number;
  deg: number;
}

export interface HandView {
  w: number;
  h: number;
  // Abstand der Reihen; starts: erste Karte jeder Reihe
  peek: number;
  starts: number[];
  places: HandPlace[];
}

// Platz jeder Handkarte (Design-Pixel, oben links in der Hand). width: verfügbare Breite
export function handView(
  cards: readonly DurakCard[],
  layout: FlatLayout,
  sort: DurakSort,
  width: number,
): HandView {
  const { w, h, max, wide, deg, sag } = HAND_SPEC[layout];
  const count = cards.length;
  const fit = (room: number, n: number) =>
    n < 2 ? w : Math.min(w + CARD_GAP, (room - w) / (n - 1));

  if (fit(max, count) >= w * MIN_VISIBLE) {
    const step = fit(max, count);
    const middle = (count - 1) / 2;
    const turn = count > 1 ? Math.min(deg, MAX_ARC_DEG / (count - 1)) : 0;
    return {
      w: w + step * Math.max(0, count - 1),
      h,
      peek: 0,
      starts: [0],
      places: cards.map((_, i) => ({
        x: i * step,
        y: sag * ((i - middle) / (middle || 1)) ** 2,
        deg: (i - middle) * turn,
      })),
    };
  }

  const room = Math.min(wide, width);
  const perRow = Math.max(2, Math.floor((room - w) / (w * MIN_VISIBLE)) + 1);
  const starts = rowStarts(cards, Math.max(2, Math.ceil(count / perRow)), perRow, sort);
  const sizes = starts.map((start, row) => (starts[row + 1] ?? count) - start);
  const step = fit(room, Math.max(...sizes));
  const rowWidth = (row: number) => w + step * (sizes[row] - 1);
  const total = Math.max(...starts.map((_, row) => rowWidth(row)));
  const peek = Math.round(h * ROW_PEEK);
  return {
    w: total,
    h: h + peek * (starts.length - 1),
    peek,
    starts,
    places: starts.flatMap((_, row) =>
      Array.from({ length: sizes[row] }, (_, i) => ({
        x: (total - rowWidth(row)) / 2 + i * step,
        y: row * peek,
        deg: 0,
      })),
    ),
  };
}

// Erste Karte jeder Reihe: gleich lange Reihen, aber möglichst keine Farbe (bzw. keinen Wert)
// zerreißen, solange der Umbruch dafür nur wenig wandert
function rowStarts(
  cards: readonly DurakCard[],
  rows: number,
  perRow: number,
  sort: DurakSort,
): number[] {
  const count = cards.length;
  const group = (index: number) =>
    sort === 'suit' ? suitKey(cards[index]) : sort === 'rank' ? valueOf(cards[index]) : 0;
  const starts = [0];
  for (let row = 1; row < rows; row++) {
    const ideal = Math.round((row * count) / rows);
    const cuts = [0, -1, 1, -2, 2, -3, 3]
      .map((shift) => ideal + shift)
      .filter(
        (cut) =>
          cut > starts[row - 1] &&
          cut < count &&
          cut - starts[row - 1] <= perRow &&
          count - cut <= perRow * (rows - row),
      );
    starts.push(cuts.find((cut) => group(cut) !== group(cut - 1)) ?? cuts[0] ?? ideal);
  }
  return starts;
}

// Einfügestelle beim Sortieren: vor der ersten Karte, deren Mitte rechts vom Finger liegt (bei
// mehreren Reihen in der Reihe unter dem Finger). index zählt ohne die gezogene Karte
// (dragged); x, y, deg: Lage des Strichs, der die Stelle zeigt.
export function handSlot(
  view: HandView,
  dragged: number,
  x: number,
  y: number,
  w: number,
): HandPlace & { index: number } {
  const last = view.starts.length - 1;
  const row = view.peek ? Math.max(0, Math.min(last, Math.floor(y / view.peek))) : 0;
  const end = view.starts[row + 1] ?? view.places.length;
  let at = view.starts[row];
  while (at < end && (at === dragged || x >= view.places[at].x + w / 2)) at++;
  const index = dragged >= 0 && dragged < at ? at - 1 : at;
  const place = view.places[Math.min(at, end - 1)] ?? { x: 0, y: 0, deg: 0 };
  return { ...place, x: at < end ? place.x : place.x + w, index };
}

// Mitte der Platte (Zeiger-Ring) je Layout, in Design-Pixeln wie ARC_TABLES
export const DURAK_CENTER: Record<
  FlatLayout,
  { x: number; y: number; r: number; meX: number; meY: number; before: number }
> = {
  phone: { x: 189, y: 434, r: 0, meX: 189, meY: 567, before: 30 },
  hoch: { x: 394, y: 630, r: 0, meX: 394, meY: 826, before: 80 },
  quer: { x: 570, y: 270, r: 0, meX: 570, meY: 528, before: 60 },
  laptop: { x: 610, y: 300, r: 0, meX: 610, meY: 562, before: 70 },
  flach: { x: 50, y: 44, r: 0, meX: 50, meY: 90, before: 0 },
};
