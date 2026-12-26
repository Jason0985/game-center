// Schiffe versenken: Anzeige-Logik und Aufstellung. Die Spielregeln selbst laufen nur in der
// Datenbank (supabase/migrations/20261226130000_schiffe_versenken.sql); hier wird gespiegelt,
// wie Schiffe stehen dürfen, damit man sie passend verschieben kann.

export const SEA_SIZE = 10;
// Reihenfolge wie in der Datenbank
export const SHIP_LENGTHS = [5, 4, 3, 3, 2] as const;
// Host kann danach überspringen (die Datenbank lässt je 5 s weniger zu)
export const SCHIFFE_SKIP_AFTER_S = 30;
export const SCHIFFE_PLACE_SKIP_AFTER_S = 90;

export interface SvPlayer {
  user_id: string;
  seat: number;
  state: 'active' | 'left';
  // Aufstellung bestätigt
  ready: boolean;
  // Schüsse aufs andere Feld (0–99), davon Treffer, und versenkte Schiffe
  shots: number[];
  hits: number[];
  sunk: number[][];
  name: string;
}

export interface SvShot {
  seat: number;
  cell: number;
  hit: boolean;
  // Länge des versenkten Schiffs
  sunk: number | null;
}

// Nur die Spalten, die die Anzeige braucht (schiffe.service.ts lädt genau diese)
export interface SvGame {
  id: string;
  status: 'playing' | 'finished';
  phase: 'place' | 'shoot';
  seat_count: number;
  turn_seat: number | null;
  last_shot: SvShot | null;
  shot_seq: number;
  winner_seat: number | null;
  waiting_since: string | null;
  players: SvPlayer[];
  // Bis zum Ende nur die eigene Aufstellung
  fleets: { user_id: string; ships: number[][] }[];
}

// Schiff beim Aufstellen: Feld oben links und Richtung
export interface Ship {
  start: number;
  vertical: boolean;
  length: number;
}

export const SCHIFFE_RULES = [
  'Ihr stellt beide fünf Schiffe auf: eins mit 5 Feldern, eins mit 4, zwei mit 3 und eins mit 2. Ziehen verschiebt ein Schiff, Antippen dreht es.',
  'Schiffe dürfen sich nicht berühren, auch nicht über Eck.',
  'Dann schießt ihr abwechselnd auf das Feld des anderen. Wer trifft, darf nochmal.',
  'Ist ein Schiff versenkt, markiert die App das Wasser rundherum.',
  'Wer zuerst alle fünf Schiffe des anderen versenkt, gewinnt.',
];

const rowOf = (cell: number) => Math.floor(cell / SEA_SIZE);
const colOf = (cell: number) => cell % SEA_SIZE;

/** „B7“: Spalte als Buchstabe, Zeile ab 1. */
export const cellName = (cell: number) =>
  `${String.fromCharCode(65 + colOf(cell))}${rowOf(cell) + 1}`;

export const cellsOf = (ship: Ship): number[] =>
  Array.from({ length: ship.length }, (_, i) => ship.start + i * (ship.vertical ? SEA_SIZE : 1));

/** Schiff mit dem Anfang bei Spalte x, Zeile y, notfalls zurück aufs Feld geschoben. */
export function shipAt(ship: Ship, x: number, y: number): Ship {
  const clamp = (value: number, size: number) => Math.max(0, Math.min(SEA_SIZE - size, value));
  const col = clamp(x, ship.vertical ? 1 : ship.length);
  const row = clamp(y, ship.vertical ? ship.length : 1);
  return { ...ship, start: row * SEA_SIZE + col };
}

/** Alle Felder um die gegebenen herum (auch über Eck), ohne sie selbst. */
export function waterAround(cells: readonly number[]): number[] {
  const around = new Set<number>();
  for (const cell of cells) {
    for (let row = rowOf(cell) - 1; row <= rowOf(cell) + 1; row++) {
      for (let col = colOf(cell) - 1; col <= colOf(cell) + 1; col++) {
        if (row >= 0 && col >= 0 && row < SEA_SIZE && col < SEA_SIZE) {
          around.add(row * SEA_SIZE + col);
        }
      }
    }
  }
  for (const cell of cells) around.delete(cell);
  return [...around];
}

/** Passt das Schiff neben die anderen, ohne sie zu berühren? */
export function fits(ship: Ship, others: readonly Ship[]): boolean {
  const cells = cellsOf(ship);
  const blocked = new Set([...cells, ...waterAround(cells)]);
  return !others.some((other) => cellsOf(other).some((cell) => blocked.has(cell)));
}

/** Zufällige, immer gültige Aufstellung. */
export function randomFleet(random: () => number = Math.random): Ship[] {
  for (;;) {
    const fleet: Ship[] = [];
    for (const length of SHIP_LENGTHS) {
      const options = placements(length).filter((ship) => fits(ship, fleet));
      if (!options.length) break;
      fleet.push(options[Math.floor(random() * options.length)]);
    }
    if (fleet.length === SHIP_LENGTHS.length) return fleet;
  }
}

function placements(length: number, vertical?: boolean): Ship[] {
  return [false, true]
    .filter((v) => vertical === undefined || v === vertical)
    .flatMap((v) =>
      Array.from({ length: SEA_SIZE * SEA_SIZE }, (_, start) => ({ start, vertical: v, length })),
    )
    .filter((ship) => shipAt(ship, colOf(ship.start), rowOf(ship.start)).start === ship.start);
}

/** Dreht ein Schiff um seine Mitte; ist dort kein Platz, an die nächste freie Stelle. */
export function rotateShip(fleet: readonly Ship[], index: number): Ship | null {
  const ship = fleet[index];
  const others = fleet.filter((_, i) => i !== index);
  const middle = (s: Ship) => {
    const half = Math.floor((s.length - 1) / 2);
    return {
      x: colOf(s.start) + (s.vertical ? 0 : half),
      y: rowOf(s.start) + (s.vertical ? half : 0),
    };
  };
  const from = middle(ship);
  const distance = (s: Ship) => Math.hypot(middle(s).x - from.x, middle(s).y - from.y);
  return (
    placements(ship.length, !ship.vertical)
      .filter((option) => fits(option, others))
      .sort((a, b) => distance(a) - distance(b))[0] ?? null
  );
}

/** Noch schwimmende Schiffe des Gegners als Längen, je mit „versenkt“. */
export function fleetState(sunk: readonly number[][]): { length: number; sunk: boolean }[] {
  const lengths = sunk.map((ship) => ship.length);
  return SHIP_LENGTHS.map((length) => {
    const at = lengths.indexOf(length);
    if (at >= 0) lengths.splice(at, 1);
    return { length, sunk: at >= 0 };
  });
}
