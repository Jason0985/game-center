// Roulette: Anzeige-Logik. Die Regeln (Einsätze prüfen, drehen, auszahlen) laufen nur in der
// Datenbank (supabase/migrations/20261224170000_chips_roulette.sql); hier wird gespiegelt, was
// Tableau, Kessel und Meldungen brauchen.

import { CHIP_MIN } from '../table/chip-refill';
import { formatDelta, formatMoney } from '../blackjack/blackjack.model';

// Schlüssel wie in _roulette_numbers: n:17, s:17-20, t:13, c:13, l:13, doz:1, col:1, red …
export type RouletteBets = Record<string, number>;

export type RouletteEventType =
  'ready' | 'spin' | 'result' | 'broke' | 'refill' | 'gift' | 'gave' | 'left' | 'end';

export interface RouletteEvent {
  t: RouletteEventType;
  seat?: number;
  // gift: Platz des Schenkenden, wenn er am selben Tisch sitzt
  from?: number;
  // ready: Einsatz; spin: Zahl; result: Gewinn (negativ = verloren); refill: 500
  n?: number;
  stake?: number;
  r?: number;
  at?: string;
}

export interface RoulettePlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  balance: number;
  start_balance: number;
  refilled: number;
  // Pleite: ab dann gibt es 500 neue Chips
  refill_at: string | null;
  ready: boolean;
  bets: RouletteBets;
  last_bets: RouletteBets;
  last_stake: number;
  last_payout: number;
  name: string;
}

export interface RouletteGame {
  id: string;
  status: 'playing' | 'finished';
  seat_count: number;
  round_no: number;
  last_number: number | null;
  history: number[];
  last_events: RouletteEvent[];
  round_log: RouletteEvent[];
  turn_seat: number | null;
  waiting_since: string | null;
  players: RoulettePlayer[];
}

export const ROULETTE_MAX_PLAYERS = 8;

// Kessel im Uhrzeigersinn ab der Null (europäisch)
export const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n: number): 'green' | 'red' | 'black' =>
  n === 0 ? 'green' : RED.has(n) ? 'red' : 'black';

export const RACETRACK_RULES = [
  'Die Rennbahn zeigt die Zahlen in der Reihenfolge, in der sie im Kessel liegen. Ein Tipp legt mehrere Chips auf einmal aufs Tableau, jeder so viel wert wie dein gewählter Chip.',
  'Gedrückt halten zeigt, was gesetzt wird. Du kannst den Finger noch verschieben, erst beim Loslassen liegt der Einsatz. „Rückgängig“ nimmt ihn ganz zurück.',
  'Zahl im Ring: die Zahl und je zwei Nachbarn links und rechts im Kessel – 5 Chips.',
  '0-Spiel: 7 Zahlen rund um die Null (12, 35, 3, 26, 0, 32, 15) – 4 Chips.',
  'Serie 0/2/3: die 17 Zahlen von 22 bis 25 rund um die Null – 9 Chips.',
  'Orph. (Orphelins): die 8 Zahlen zwischen den beiden Serien (17, 34, 6 und 1, 20, 14, 31, 9) – 5 Chips.',
  'Serie 5/8: die 12 Zahlen gegenüber der Null, von 27 bis 33 – 6 Chips.',
  'Gewinne zahlen wie immer: Einzelzahl 35:1, zwei Zahlen 17:1, drei 11:1, vier 8:1.',
] as const;

export const ROULETTE_RULES = [
  'Europäisches Roulette mit einer Null (0–36). Alle setzen gleichzeitig und tippen „Bereit“. Gedreht wird erst, wenn alle am Tisch bereit sind – keine Zeitlimits.',
  'Die Chips passen sich deinem Guthaben an, ganz rechts stellst du eigene Werte ein. Chip wählen und aufs Tableau tippen: Mitte einer Zahl = Plein (35:1), Linie zwischen zwei Zahlen = Cheval (17:1), Außenkante einer Reihe = Transversale (11:1), Kreuzung von vier Zahlen = Carré (8:1), Außenkante zwischen zwei Reihen = Sechserreihe (5:1).',
  'Rechts daneben liegt die Rennbahn mit der Reihenfolge des Kessels: Damit setzt du eine Zahl mit ihren Nachbarn oder eine ganze Serie auf einmal. Das Info-Symbol darunter erklärt sie.',
  'Dutzend und Kolonne zahlen 2:1. Rot/Schwarz, Gerade/Ungerade und 1–18/19–36 zahlen 1:1 – fällt die Null, verlieren sie.',
  '„Rückgängig“ nimmt den letzten Chip weg, „Nochmal“ setzt die Einsätze der letzten Runde. Nach „Bereit“ kannst du mit „Ändern“ zurück, solange noch nicht gedreht wird.',
  'Du spielst mit deinen Konto-Chips: Gewinne und Verluste bleiben in deinem Konto. Wer keine Chips mehr hat, ist pleite, setzt aus und bekommt um 0 Uhr 500 neue Chips. Mitspieler und Freunde können sich Chips schenken (Menü ⋮). Als Gast werden Chips nicht gespeichert.',
  'Der Host beendet das Spiel. Es gewinnt, wer seit dem Start am meisten dazugewonnen hat.',
];

// Zahlen eines Einsatzes; null = ungültig (wie _roulette_numbers)
export function betNumbers(key: string): number[] | null {
  const range = (from: number, to: number, step = 1) =>
    Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
  if (key === 'red') return range(1, 36).filter((n) => RED.has(n));
  if (key === 'black') return range(1, 36).filter((n) => !RED.has(n));
  if (key === 'even') return range(2, 36, 2);
  if (key === 'odd') return range(1, 35, 2);
  if (key === 'low') return range(1, 18);
  if (key === 'high') return range(19, 36);
  const match = /^(n|s|t|c|l|d|doz|col):(\d{1,2})(?:-(\d{1,2}))?$/.exec(key);
  if (!match) return null;
  const a = Number(match[2]);
  const b = match[3] === undefined ? null : Number(match[3]);
  switch (match[1]) {
    case 'n':
      return b === null && a <= 36 ? [a] : null;
    case 's':
      return b !== null &&
        ((a >= 1 && a <= 33 && b === a + 3) ||
          (a >= 1 && a <= 35 && b === a + 1 && a % 3 !== 0) ||
          (a === 0 && b >= 1 && b <= 3))
        ? [a, b]
        : null;
    case 't':
      return b === null && a >= 1 && a <= 34 && a % 3 === 1 ? [a, a + 1, a + 2] : null;
    // Drei Zahlen an der Null: 0/1/2 oder 0/2/3
    case 'd':
      return b === null && a >= 1 && a <= 2 ? [0, a, a + 1] : null;
    case 'c':
      return b === null && a >= 1 && a <= 32 && a % 3 !== 0 ? [a, a + 1, a + 3, a + 4] : null;
    case 'l':
      return b === null && a >= 1 && a <= 31 && a % 3 === 1 ? range(a, a + 5) : null;
    case 'doz':
      return b === null && a >= 1 && a <= 3 ? range(a * 12 - 11, a * 12) : null;
    case 'col':
      return b === null && a >= 1 && a <= 3 ? range(a, 36, 3) : null;
  }
  return null;
}

// Auszahlung inklusive Einsatz, wenn n fällt
export function payoutFor(bets: RouletteBets, n: number): number {
  return Object.entries(bets).reduce((sum, [key, amount]) => {
    const numbers = betNumbers(key);
    return numbers?.includes(n) ? sum + (amount * 36) / numbers.length : sum;
  }, 0);
}

export const stakeOf = (bets: RouletteBets): number =>
  Object.values(bets).reduce((sum, amount) => sum + amount, 0);

// Zahl an Zeile (0 = oben: 1, 2, 3) und Spalte des Tableaus
export const numberAt = (row: number, col: number): number => row * 3 + col + 1;

// Einsatz aus einem Tipp auf das Zahlenfeld (x, y in Zellen, 0/0 = links oben bei der 1).
// Nah an einer Linie (edge) gilt der Einsatz auf der Linie, nah an einer Kreuzung die Kreuzung.
export function insideBetAt(x: number, y: number, edge = 0.24): string | null {
  if (x < 0 || x > 3 || y < -1 || y > 12) return null;
  if (y < 0) {
    // Null-Feld; unten an seiner Kante: Cheval mit 1, 2 oder 3
    const col = Math.min(2, Math.max(0, Math.floor(x)));
    return y > -edge ? `s:0-${col + 1}` : 'n:0';
  }
  const col = Math.min(2, Math.floor(x));
  const row = Math.min(11, Math.floor(y));
  const dx = x - col;
  const dy = y - row;
  const left = dx < edge;
  const right = dx > 1 - edge;
  const top = dy < edge;
  const bottom = dy > 1 - edge;
  const n = numberAt(row, col);

  if ((left || right) && (top || bottom)) {
    const tlCol = left ? col - 1 : col;
    const tlRow = top ? row - 1 : row;
    if (tlRow >= 0 && tlRow <= 10) {
      if (tlCol === -1) return `l:${numberAt(tlRow, 0)}`;
      if (tlCol <= 1 && tlCol >= 0) return `c:${numberAt(tlRow, tlCol)}`;
    }
    if (tlRow === -1 && (tlCol === 0 || tlCol === 1)) return `d:${tlCol + 1}`;
    if (tlRow === -1 && tlCol >= 0 && tlCol <= 2) return `s:0-${numberAt(0, tlCol)}`;
  }
  if (left && col === 0) return `t:${numberAt(row, 0)}`;
  if (left) return `s:${n - 1}-${n}`;
  if (right && col < 2) return `s:${n}-${n + 1}`;
  if (top && row === 0) return `s:0-${n}`;
  if (top) return `s:${n - 3}-${n}`;
  if (bottom && row < 11) return `s:${n}-${n + 3}`;
  return `n:${n}`;
}

// Mittelpunkt eines Innen-Einsatzes in Zellen (wie insideBetAt), null für Außen-Einsätze
export function insideBetPoint(key: string): { x: number; y: number } | null {
  const numbers = betNumbers(key);
  if (!numbers || !/^(n|s|t|c|l|d):/.test(key)) return null;
  if (key === 'n:0') return { x: 1.5, y: -0.5 };
  const cell = (n: number) => ({ x: ((n - 1) % 3) + 0.5, y: Math.floor((n - 1) / 3) + 0.5 });
  if (key.startsWith('s:0-')) return { x: cell(numbers[1]).x, y: 0 };
  if (key.startsWith('d:')) return { x: numbers[1], y: 0 };
  if (key.startsWith('t:')) return { x: 0, y: cell(numbers[0]).y };
  if (key.startsWith('l:')) return { x: 0, y: cell(numbers[0]).y + 0.5 };
  const points = numbers.map(cell);
  return {
    x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
    y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
  };
}

// Pleite: setzt aus, beim „Bereit“ wartet niemand auf ihn
export const isBroke = (player: Pick<RoulettePlayer, 'balance' | 'ready'>): boolean =>
  !player.ready && player.balance < CHIP_MIN;

export function betLabel(key: string): string {
  const numbers = betNumbers(key) ?? [];
  const names: Record<string, string> = {
    red: 'Rot',
    black: 'Schwarz',
    even: 'Gerade',
    odd: 'Ungerade',
    low: '1–18',
    high: '19–36',
  };
  if (names[key]) return names[key];
  const kind = key.split(':')[0];
  const n = Number(key.split(':')[1]?.split('-')[0]);
  switch (kind) {
    case 'n':
      return `Plein ${numbers[0]}`;
    case 's':
      return `Cheval ${numbers.join('/')}`;
    case 't':
      return `Transversale ${numbers[0]}–${numbers[2]}`;
    case 'd':
      return `Trio ${numbers.join('/')}`;
    case 'c':
      return `Carré ${numbers.join('/')}`;
    case 'l':
      return `Sechserreihe ${numbers[0]}–${numbers[5]}`;
    case 'doz':
      return `${n}. Dutzend`;
    case 'col':
      return `${n}. Kolonne`;
  }
  return key;
}

// Gewinn seit dem Start; Chips nach einem Bankrott zählen nicht als Gewinn
export const profitOf = (player: Pick<RoulettePlayer, 'balance' | 'start_balance' | 'refilled'>) =>
  player.balance - player.start_balance - player.refilled;

export function describeEvent(
  event: RouletteEvent,
  players: readonly Pick<RoulettePlayer, 'seat' | 'name'>[],
  mySeat: number | null,
): string {
  const me = event.seat !== undefined && event.seat === mySeat;
  const name = me ? 'Du' : (players.find((p) => p.seat === event.seat)?.name ?? 'Jemand');
  const verb = (du: string, er: string) => `${name} ${me ? du : er}`;
  const n = event.n ?? 0;
  switch (event.t) {
    case 'ready':
      return n ? `${verb('setzt', 'setzt')} ${formatMoney(n)}` : `${verb('setzt', 'setzt')} aus`;
    case 'spin': {
      const color = { green: 'Grün', red: 'Rot', black: 'Schwarz' }[colorOf(n)];
      return `Die Kugel fällt auf ${n} ${color}`;
    }
    case 'result':
      return n > 0
        ? `${verb('gewinnst', 'gewinnt')} ${formatDelta(n)}`
        : n === 0
          ? `${name}: Einsatz zurück`
          : `${verb('verlierst', 'verliert')} ${formatMoney(-n)}`;
    case 'broke':
      return `${verb('bist', 'ist')} pleite – neue Chips um 0 Uhr`;
    case 'refill':
      return `${verb('bekommst', 'bekommt')} ${formatMoney(n)} neue Chips`;
    case 'gift': {
      const from = players.find((p) => p.seat === event.from)?.name;
      const giver = event.from !== undefined && event.from === mySeat ? 'dir' : from;
      return `${verb('bekommst', 'bekommt')} ${formatMoney(n)} Chips ${giver ? `von ${giver} ` : ''}geschenkt`;
    }
    case 'gave':
      return `${verb('verschenkst', 'verschenkt')} ${formatMoney(n)} Chips`;
    case 'left':
      return `${name} hat das Spiel verlassen`;
    case 'end':
      return 'Der Host hat das Spiel beendet';
  }
}

const MUTED = 'var(--color-text-muted)';

export function eventIcon(event: RouletteEvent): { icon: string; color: string } {
  switch (event.t) {
    case 'ready':
      return { icon: 'check', color: MUTED };
    case 'spin':
      return { icon: 'autorenew', color: 'var(--table-gold)' };
    case 'result':
      return (event.n ?? 0) > 0
        ? { icon: 'emoji_events', color: 'var(--table-gold)' }
        : { icon: 'block', color: 'var(--table-danger)' };
    case 'broke':
      return { icon: 'hourglass_top', color: 'var(--table-danger)' };
    case 'refill':
      return { icon: 'paid', color: 'var(--table-gold)' };
    case 'gift':
    case 'gave':
      return { icon: 'redeem', color: 'var(--table-gold)' };
    case 'left':
      return { icon: 'logout', color: MUTED };
    case 'end':
      return { icon: 'stop_circle', color: MUTED };
  }
}
