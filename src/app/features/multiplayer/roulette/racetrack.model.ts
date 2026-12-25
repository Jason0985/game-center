import { RouletteBets, WHEEL_ORDER } from './roulette.model';

// Rennbahn: die Zahlen in der Reihenfolge des Kessels, hochkant. Außen der Ring mit den Zahlen
// (Nachbarn setzen), innen die Serien. Alles wird zu normalen Einsätzen auf dem Tableau.
export const RIGHT = [32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30] as const;
export const LEFT = [35, 12, 28, 7, 29, 18, 22, 9, 31, 14, 20, 1, 33, 16, 24] as const;
export const TOP = [3, 26, 0] as const;
export const BOTTOM = [8, 23, 10, 5] as const;
// Grenzen der Serien auf den Geraden (in Feldern von oben)
export const VOISINS_END = 7;
export const ORPH_END_RIGHT = 10;
export const ORPH_END_LEFT = 12;

export type SeriesKey = 'zero' | 'voisins' | 'orph' | 'tiers';

// Einsätze einer Serie: Anzahl Chips je Feld des Tableaus
export const SERIES: Record<SeriesKey, { name: string; pieces: RouletteBets }> = {
  zero: { name: '0-Spiel', pieces: { 'n:26': 1, 's:0-3': 1, 's:12-15': 1, 's:32-35': 1 } },
  voisins: {
    name: 'Serie 0/2/3',
    pieces: {
      'd:2': 2,
      's:4-7': 1,
      's:12-15': 1,
      's:18-21': 1,
      's:19-22': 1,
      'c:25': 2,
      's:32-35': 1,
    },
  },
  orph: {
    name: 'Orphelins',
    pieces: { 'n:1': 1, 's:6-9': 1, 's:14-17': 1, 's:17-20': 1, 's:31-34': 1 },
  },
  tiers: {
    name: 'Serie 5/8',
    pieces: { 's:5-8': 1, 's:10-11': 1, 's:13-16': 1, 's:23-24': 1, 's:27-30': 1, 's:33-36': 1 },
  },
};

export type TrackSpot = { n: number } | { series: SeriesKey };

// Zahl mit je zwei Nachbarn links und rechts im Kessel
export function neighboursOf(n: number): number[] {
  const at = WHEEL_ORDER.findIndex((value) => value === n);
  const size = WHEEL_ORDER.length;
  return [-2, -1, 0, 1, 2].map((step) => WHEEL_ORDER[(at + step + size) % size]);
}

export function trackBet(spot: TrackSpot): { name: string; pieces: RouletteBets } {
  return 'series' in spot
    ? SERIES[spot.series]
    : {
        name: `${spot.n} und Nachbarn`,
        pieces: Object.fromEntries(neighboursOf(spot.n).map((n) => [`n:${n}`, 1])),
      };
}

export interface TrackSize {
  width: number;
  height: number;
  // Halbkreise außen und innen (Ring dazwischen)
  outer: number;
  inner: number;
  // Länge der Geraden und eines Feldes darauf
  straight: number;
  cell: number;
  // Untere Kante des 0-Spiels
  zeroEnd: number;
}

export function trackSize(width: number, height: number): TrackSize {
  const outer = width / 2;
  const inner = outer * 0.42;
  const straight = Math.max(0, height - 2 * outer);
  const cell = straight / RIGHT.length;
  return { width, height, outer, inner, straight, cell, zeroEnd: outer + cell * 2.2 };
}

// Was an einer Stelle der Rennbahn liegt (Pixel ab links oben); null = daneben
export function trackSpotAt(x: number, y: number, size: TrackSize): TrackSpot | null {
  const { width, height, outer, inner, straight, cell } = size;
  if (x < 0 || x > width || y < 0 || y > height || !straight) return null;
  const dx = x - outer;
  const end = outer + straight;
  const pick = (list: readonly number[], share: number): TrackSpot => ({
    n: list[Math.min(list.length - 1, Math.max(0, Math.floor(share * list.length)))],
  });

  if (y < outer) {
    const distance = Math.hypot(dx, outer - y);
    if (distance > outer) return null;
    if (distance > inner) return pick(TOP, 1 - Math.atan2(outer - y, dx) / Math.PI);
    return { series: 'zero' };
  }
  if (y > end) {
    const distance = Math.hypot(dx, y - end);
    if (distance > outer) return null;
    if (distance > inner) return pick(BOTTOM, Math.atan2(y - end, dx) / Math.PI);
    return { series: 'tiers' };
  }
  if (Math.abs(dx) > inner) return pick(dx > 0 ? RIGHT : LEFT, (y - outer) / straight);
  if (y < size.zeroEnd) return { series: 'zero' };
  if (y < outer + VOISINS_END * cell) return { series: 'voisins' };
  const share = (dx + inner) / (2 * inner);
  const border = ORPH_END_LEFT + (ORPH_END_RIGHT - ORPH_END_LEFT) * share;
  return { series: y < outer + border * cell ? 'orph' : 'tiers' };
}
