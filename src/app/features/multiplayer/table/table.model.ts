import { computed, inject, Signal } from '@angular/core';
import { BreakpointObserver } from '@angular/cdk/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';

// Gemeinsame Tisch-Logik der Kartenspiele (Flip 7, Skip-Bo, Uno): Layouts, Sitzbogen, Uhrzeit,
// Handkarten-Keys

// Spieltisch: vier Layouts (Handy, iPad hoch, iPad quer, Laptop). Maße in Design-Pixeln
// der Tischplatte; die Anzeige rechnet sie in Prozent der Platte um.
export type TableLayout = 'phone' | 'hoch' | 'quer' | 'laptop';
// flach: Handy quer mit eigenem Tisch (Blackjack, Uno, Durak); die übrigen Spiele bleiben bei
// „phone“ und ordnen es dann per CSS nebeneinander an
export type FlatLayout = TableLayout | 'flach';
export const FLAT_QUERY = '(orientation: landscape) and (max-height: 520px)';

export interface TableGeometry {
  w: number;
  h: number;
  // Ellipse, auf der die Plätze sitzen; Bogen von `from` nach `to` (Grad, im Uhrzeigersinn)
  cx: number;
  cy: number;
  a: number;
  b: number;
  from: number;
  to: number;
}

export interface SeatSpot {
  x: number;
  y: number;
}

// Feste Farbe pro Sitz, weiße Initiale jeweils >= 4.5:1
export const AVATAR_COLORS = [
  '#3b6aa0',
  '#6d45a8',
  '#23705f',
  '#8f4c1f',
  '#4351a8',
  '#4c6379',
  '#655a1f',
  '#8a3a5c',
] as const;

// Breakpoints der vier Layouts; alles andere ist Handy
const QUERIES = {
  laptop: '(min-width: 1280px) and (orientation: landscape)',
  quer: '(min-width: 900px) and (max-width: 1279.98px) and (orientation: landscape)',
  hoch: '(min-width: 600px) and (orientation: portrait)',
} as const;

// Handy quer. Nur im Injection Context (Feld-Initialisierer einer Komponente)
export function injectFlat(): Signal<boolean> {
  return toSignal(
    inject(BreakpointObserver)
      .observe(FLAT_QUERY)
      .pipe(map((state) => state.matches)),
    { requireSync: true },
  );
}

// Wie injectTableLayout, am Handy quer aber „flach“
export function injectFlatLayout(): Signal<FlatLayout> {
  const flat = injectFlat();
  const layout = injectTableLayout();
  return computed(() => (flat() ? 'flach' : layout()));
}

// Nur im Injection Context (Feld-Initialisierer einer Komponente)
export function injectTableLayout(): Signal<TableLayout> {
  return toSignal(
    inject(BreakpointObserver)
      .observe([FLAT_QUERY, ...Object.values(QUERIES)])
      .pipe(
        map((state): TableLayout =>
          state.breakpoints[FLAT_QUERY]
            ? 'phone'
            : state.breakpoints[QUERIES.laptop]
              ? 'laptop'
              : state.breakpoints[QUERIES.quer]
                ? 'quer'
                : state.breakpoints[QUERIES.hoch]
                  ? 'hoch'
                  : 'phone',
        ),
      ),
    { requireSync: true },
  );
}

// Plätze der Mitspieler (ab dem Platz nach mir, erster links von mir), gleichmäßig nach
// Bogenlänge verteilt: Auf einem Oval lägen sie nach Winkel oben gedrängt.
// gap null: je Platz ein gleich langes Stück, Platz in dessen Mitte (Handy/iPad).
// gap als Zahl: gleichmäßig um den Tisch, neben mir aber mindestens gap frei (Laptop).
export function arcSpots(table: TableGeometry, count: number, gap: number | null): SeatSpot[] {
  const steps = 360;
  const points: [number, number][] = [];
  const lengths = [0];
  for (let i = 0; i <= steps; i++) {
    const t = ((table.from + ((table.to - table.from) * i) / steps) * Math.PI) / 180;
    points.push([table.cx + table.a * Math.cos(t), table.cy - table.b * Math.sin(t)]);
    if (i) {
      const [x0, y0] = points[i - 1];
      lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - x0, points[i][1] - y0));
    }
  }

  let shares = Array.from({ length: count }, (_, i) => (i + 0.5) / count);
  if (gap !== null) {
    shares = Array.from({ length: count }, (_, i) => (i + 1) / (count + 1));
    if (count > 1 && shares[0] < gap) {
      shares = shares.map((_, i) => gap + ((1 - 2 * gap) * i) / (count - 1));
    }
  }

  return shares.map((share) => {
    const target = share * lengths[steps];
    const i = Math.max(
      1,
      lengths.findIndex((length) => length >= target),
    );
    const ratio = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return {
      x: points[i - 1][0] + (points[i][0] - points[i - 1][0]) * ratio,
      y: points[i - 1][1] + (points[i][1] - points[i - 1][1]) * ratio,
    };
  });
}

// Tischgeometrie der Bogen-Tische (Skip-Bo, Uno; Design-Pixel der Platte). Laptop: voller
// Kreis, Plätze weiter innen als bei Flip 7 und immer 28 % Lücke um mich (Platz für die Auslage)
export const ARC_TABLES: Record<
  FlatLayout,
  TableGeometry & { gap: number | null; top: number | null }
> = {
  phone: {
    w: 378,
    h: 590,
    cx: 189,
    cy: 495.5,
    a: 150,
    b: 455.5,
    from: 158,
    to: 22,
    gap: null,
    top: 76,
  },
  hoch: { w: 788, h: 860, cx: 394, cy: 752, a: 330, b: 700, from: 176, to: 4, gap: null, top: 72 },
  quer: {
    w: 1140,
    h: 520,
    cx: 570,
    cy: 262,
    a: 488,
    b: 238,
    from: 212,
    to: -32,
    gap: null,
    top: 42,
  },
  laptop: {
    w: 1220,
    h: 720,
    cx: 610,
    cy: 360,
    a: 560,
    b: 362,
    from: 270,
    to: -90,
    gap: 0.28,
    top: null,
  },
  // Platte füllt den Bildschirm, Maße in Prozent; Plätze aus FLAT_SPOTS
  flach: { w: 100, h: 100, cx: 50, cy: 50, a: 0, b: 0, from: 0, to: 0, gap: null, top: null },
};

// Handy quer: Mitspieler in einer Reihe oben, ab 6 sitzt links und rechts je einer an der Seite
function flatSpots(count: number): SeatSpot[] {
  const top = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      x: n < 4 ? (100 * (i + 1)) / (n + 1) : 10 + (80 * i) / (n - 1),
      y: 14,
    }));
  if (count < 6) return top(count);
  return [{ x: 10, y: 42 }, ...top(count - 2), { x: 90, y: 42 }];
}

// top: so tief liegt ein Schild mindestens, damit es nicht über die Kopfzeile ragt (am Scheitel
// des Bogens, z. B. der einzige Gegner bei 2 Spielern)
export function seatSpots(layout: FlatLayout, count: number): SeatSpot[] {
  if (layout === 'flach') return flatSpots(count);
  const table = ARC_TABLES[layout];
  const spots = arcSpots(table, count, table.gap);
  const top = table.top;
  return top === null ? spots : spots.map((spot) => ({ ...spot, y: Math.max(spot.y, top) }));
}

// Mitspieler-Schilder: ≤ 3 Spieler groß, 4 mittel, ab 5 klein
export function sizeClass(seatCount: number): 'l' | 'm' | 's' {
  return seatCount <= 3 ? 'l' : seatCount === 4 ? 'm' : 's';
}

// Handanzahl als kleiner Rückenfächer (Werte bleiben geheim)
export const BACK_TILTS = [[0], [-5, 5], [-10, 0, 10]];

// "1 Karte" bzw. "5 Karten"
export const cardCount = (n: number): string => (n === 1 ? '1 Karte' : `${n} Karten`);

export interface KeyedCard<C> {
  card: C;
  // Stabil pro Handkarte, damit nur neu gezogene Karten fliegen
  key: string;
}

// Der Server nimmt Handkarten heraus und fügt neue ein: Karten in gleicher Reihenfolge
// wiederfinden, alles Übrige bekommt einen neuen Key
export function keyCards<C>(
  prev: readonly KeyedCard<C>[],
  next: readonly C[],
  newKey: () => string,
): KeyedCard<C>[] {
  let from = 0;
  return next.map((card) => {
    const found = prev.findIndex((item, i) => i >= from && item.card === card);
    if (found < 0) return { card, key: newKey() };
    from = found + 1;
    return prev[found];
  });
}

// Feste Plätze für die Hand: Karten behalten ihren Platz, eine ausgespielte hinterlässt
// eine Lücke (null), statt dass alles nachrückt; neue Karten füllen Lücken von links
export function slotCards<T extends { key: string }>(
  prev: readonly (T | null)[],
  cards: readonly T[],
  size: number,
): (T | null)[] {
  const byKey = new Map(cards.map((item) => [item.key, item]));
  const slots = prev.map((item) => (item && byKey.get(item.key)) ?? null);
  while (slots.length < size) slots.push(null);
  const placed = new Set(slots.map((item) => item?.key));
  for (const item of cards) {
    if (placed.has(item.key)) continue;
    const free = slots.indexOf(null);
    if (free < 0) slots.push(item);
    else slots[free] = item;
  }
  return slots;
}

// Reihum ab dem Platz nach mir; verlassene Spieler behalten ihren Platz
export function seatsAfter<T extends { seat: number }>(
  players: readonly T[],
  mySeat: number,
  count: number,
): T[] {
  return players
    .filter((player) => player.seat !== mySeat)
    .sort((a, b) => ((a.seat - mySeat + count) % count) - ((b.seat - mySeat + count) % count));
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Alter eines Verlaufseintrags ohne Uhrabweichung: gemessen ab dem Moment, in dem das
// neueste Ereignis hier ankam (seenAt), plus Abstand laut Server
export function eventAge(now: number, seenAt: number, latestAt?: string, at?: string): string {
  const ms = now - seenAt + (Date.parse(latestAt ?? '') - Date.parse(at ?? ''));
  return Number.isNaN(ms) ? '' : ms < 10_000 ? 'jetzt' : formatClock(ms / 1000);
}
