// Routen-Check: reine Logik ohne Deno und Netz, damit sie auch die Tests der App prüfen
// können (route-logic.spec.ts). Strecke vereinfachen, Autobahn-Meldungen der Strecke
// zuordnen (mit Richtung), TomTom-Verkehrsabschnitte lesen, fällige Check-Zeiten und
// Texte der Mitteilungen.

export type LatLon = [number, number];

export interface Schedule {
  // "06:45", Uhrzeit in Deutschland
  time: string;
  // 1 = Montag … 7 = Sonntag
  days: number[];
  // false = Hinweg (Start -> Ziel), true = Rückweg
  reverse: boolean;
}

export type IncidentKind = 'jam' | 'closure' | 'roadworks' | 'warning';

export interface Incident {
  id: string;
  source: 'tomtom' | 'autobahn';
  kind: IncidentKind;
  road: string | null;
  title: string;
  detail: string;
  delayMinutes: number | null;
  // 0–1 entlang des Hinwegs (Start = 0, Ziel = 1)
  position: number;
  // Fahrtrichtung: false = Hinweg, true = Rückweg, null = unbekannt/beide
  reverse: boolean | null;
  // Gilt erst später (geplante Sperrung)
  future: boolean;
}

export interface CheckResult {
  checkedAt: string;
  reverse: boolean;
  // Mit TomTom: Fahrzeit jetzt, Verzögerung durch Verkehr, Fahrzeit ohne Verkehr
  travelMinutes: number | null;
  delayMinutes: number | null;
  baseMinutes: number | null;
  lengthKm: number | null;
  incidents: Incident[];
  // Quellen, die geantwortet haben
  sources: ('tomtom' | 'autobahn')[];
}

// ---------------------------------------------------------------- Geometrie

const EARTH_M = 6_371_000;
const RAD = Math.PI / 180;

// Abstand in Metern (gleichabstandige Näherung, für kurze Abstände genau genug)
export function distanceM(a: LatLon, b: LatLon): number {
  const x = (b[1] - a[1]) * RAD * Math.cos(((a[0] + b[0]) / 2) * RAD);
  const y = (b[0] - a[0]) * RAD;
  return Math.hypot(x, y) * EARTH_M;
}

// Punkte mindestens minM auseinander; Start und Ziel bleiben
export function simplifyPath(points: LatLon[], minM = 150): LatLon[] {
  if (points.length <= 2) return points.map(round);
  const out: LatLon[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    if (distanceM(out[out.length - 1], points[i]) >= minM) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out.map(round);
}

const round = (p: LatLon): LatLon => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];

export function pathLengthM(path: LatLon[]): number {
  let sum = 0;
  for (let i = 1; i < path.length; i++) sum += distanceM(path[i - 1], path[i]);
  return sum;
}

// Gefahrene Meter bis zu jedem Punkt der Strecke
export function cumulativeM(path: LatLon[]): number[] {
  const along = [0];
  for (let i = 1; i < path.length; i++) along.push(along[i - 1] + distanceM(path[i - 1], path[i]));
  return along;
}

// Meter bis zu einem gebrochenen Abschnittsindex (wie ihn nearestOnPath liefert)
function metersAt(along: number[], index: number): number {
  const i = Math.max(0, Math.min(along.length - 1, Math.floor(index)));
  const next = Math.min(along.length - 1, i + 1);
  return along[i] + (along[next] - along[i]) * (index - i);
}

/**
 * Lage eines Punkts als Anteil der Streckenlänge (0 = Start, 1 = Ziel). Nach Metern, nicht
 * nach Punktnummer: Die Punkte der Strecke liegen in Kurven dicht und auf Geraden weit
 * auseinander, nach Punktnummer landeten Meldungen auf der Karte kilometerweit daneben.
 */
export function fractionAlong(point: LatLon, path: LatLon[]): number {
  if (path.length < 2) return 0;
  const along = cumulativeM(path);
  const total = along[along.length - 1];
  return total ? clamp01(metersAt(along, nearestOnPath(point, path).index) / total) : 0;
}

// Nächster Punkt auf der Strecke: Abstand und Lage als gebrochener Abschnittsindex
export function nearestOnPath(point: LatLon, path: LatLon[]): { distance: number; index: number } {
  let best = { distance: Infinity, index: 0 };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    // In lokale Meter umrechnen, Punkt auf die Strecke a-b projizieren
    const cos = Math.cos(a[0] * RAD);
    const bx = (b[1] - a[1]) * cos;
    const by = b[0] - a[0];
    const px = (point[1] - a[1]) * cos;
    const py = point[0] - a[0];
    const len2 = bx * bx + by * by;
    const t = len2 ? Math.max(0, Math.min(1, (px * bx + py * by) / len2)) : 0;
    const foot: LatLon = [a[0] + by * t, a[1] + (bx * t) / (cos || 1)];
    const distance = distanceM(point, foot);
    if (distance < best.distance) best = { distance, index: i - 1 + t };
  }
  if (path.length === 1) best = { distance: distanceM(point, path[0]), index: 0 };
  return best;
}

// Höchstens so weit neben der Strecke zählt eine Meldung noch dazu
export const MATCH_DISTANCE_M = 200;

/**
 * Liegt eine Meldung (Linie in GeoJSON-Reihenfolge [lon, lat]) auf der Strecke? Dann Lage
 * entlang des Hinwegs und Richtung: Die Linien der Autobahn GmbH folgen der Fahrtrichtung,
 * läuft sie entlang der Strecke rückwärts, betrifft sie den Rückweg.
 */
export function matchLine(
  coordinates: [number, number][],
  path: LatLon[],
): { position: number; reverse: boolean | null } | null {
  if (path.length < 2 || !coordinates.length) return null;
  const step = Math.max(1, Math.floor(coordinates.length / 12));
  const samples: LatLon[] = [];
  for (let i = 0; i < coordinates.length; i += step)
    samples.push([coordinates[i][1], coordinates[i][0]]);
  const last = coordinates[coordinates.length - 1];
  samples.push([last[1], last[0]]);

  const near = samples
    .map((sample) => nearestOnPath(sample, path))
    .filter((hit) => hit.distance <= MATCH_DISTANCE_M);
  // Mehr als die Hälfte der Linie muss an der Strecke liegen (sonst nur Kreuzung/Parallele)
  if (!near.length || near.length * 2 < samples.length) return null;

  const along = cumulativeM(path);
  const total = along[along.length - 1] || 1;
  const first = metersAt(along, near[0].index);
  const end = metersAt(along, near[near.length - 1].index);
  const moved = end - first;
  const reverse = Math.abs(moved) < 50 ? null : moved < 0;
  return { position: clamp01(Math.min(first, end) / total), reverse };
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

// ---------------------------------------------------------------- Autobahn GmbH

export interface AutobahnItem {
  identifier?: string;
  startTimestamp?: string;
  title?: string;
  subtitle?: string;
  description?: string[];
  display_type?: string;
  abnormalTrafficType?: string | null;
  delayTimeValue?: string | number | null;
  future?: boolean;
  averageSpeed?: string | number | null;
  coordinate?: { lat: number | string; long: number | string };
  geometry?: { type?: string; coordinates?: unknown };
}

export type AutobahnService = 'warning' | 'closure' | 'roadworks';

// Die Kennung ändert sich bei jeder Aktualisierung (Zeitstempel hinten), die Ereignisnummer
// vorne bleibt
export function autobahnId(identifier: string): string {
  return `ab:${identifier.split('--')[0]}`.slice(0, 200);
}

function lineOf(item: AutobahnItem): [number, number][] {
  const coords = item.geometry?.coordinates;
  if (item.geometry?.type === 'LineString' && Array.isArray(coords)) {
    return (coords as unknown[]).filter(
      (c): c is [number, number] => Array.isArray(c) && typeof c[0] === 'number',
    );
  }
  const lat = Number(item.coordinate?.lat);
  const lon = Number(item.coordinate?.long);
  return Number.isFinite(lat) && Number.isFinite(lon) ? [[lon, lat]] : [];
}

// "- Im Stillstand", "- Reisezeitverlust: 17 Minuten": die Stichpunkte der Meldung
function bulletLines(description: string[] = []): string[] {
  return description
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2).trim())
    .filter((line) => line && !/^Reisezeitverlust/i.test(line));
}

// "Beginn: 18.03.26 um 08:00 Uhr" -> "2026-03-18 08:00" (Ortszeit, vergleichbar als Text)
function stampOf(description: string[], label: 'Beginn' | 'Ende'): string | null {
  for (const line of description) {
    const m = line.match(
      new RegExp(
        `^\\s*${label}:\\s*(\\d{1,2})\\.(\\d{1,2})\\.(\\d{2,4})(?:\\D+(\\d{1,2}):(\\d{2}))?`,
      ),
    );
    if (!m) continue;
    const year = m[3].length === 2 ? `20${m[3]}` : m[3];
    const pad = (v: string) => v.padStart(2, '0');
    return `${year}-${pad(m[2])}-${pad(m[1])} ${pad(m[4] ?? (label === 'Ende' ? '23' : '00'))}:${m[5] ?? (label === 'Ende' ? '59' : '00')}`;
  }
  return null;
}

function localStamp(now: Date): string {
  const local = berlinNow(now);
  const hh = String(Math.floor(local.minutes / 60)).padStart(2, '0');
  const mm = String(local.minutes % 60).padStart(2, '0');
  return `${local.date} ${hh}:${mm}`;
}

// Staus kommen nicht immer mit abnormalTrafficType; dann verraten sie Verzögerung oder Text
const JAM_TEXT = /\bStau\b|stockend|zähflüssig|Stillstand|Verkehrsüberlastung/i;

export function autobahnIncident(
  item: AutobahnItem,
  service: AutobahnService,
  road: string,
  path: LatLon[],
  now: Date = new Date(),
): Incident | null {
  if (!item.identifier) return null;
  const description = item.description ?? [];

  // Schon vorbei? Dann nicht mehr zeigen (die Liste enthält auch abgelaufene Tagesbaustellen)
  const current = localStamp(now);
  const ends = stampOf(description, 'Ende');
  if (ends && ends < current) return null;
  const begins = stampOf(description, 'Beginn');
  const startMs = item.startTimestamp ? Date.parse(item.startTimestamp) : NaN;
  const notYet =
    (Number.isFinite(startMs) && startMs > now.getTime()) || (!!begins && begins > current);

  const hit = matchLine(lineOf(item), path);
  if (!hit) return null;

  const display = item.display_type ?? '';
  const delay = Number(item.delayTimeValue);
  const text = [item.title, item.subtitle, ...description].filter(Boolean).join(' ');
  const jamLike =
    !!item.abnormalTrafficType || (Number.isFinite(delay) && delay > 0) || JAM_TEXT.test(text);
  const kind: IncidentKind =
    service === 'closure' || display.includes('CLOSURE')
      ? 'closure'
      : service === 'roadworks'
        ? 'roadworks'
        : jamLike
          ? 'jam'
          : 'warning';
  const direction = (item.subtitle ?? '').trim();
  // "Köln <-> Dortmund": beide Richtungen, egal wie die Linie gezeichnet ist
  const both = /<->|beide[n]? Richtung/i.test(text);
  const bullets = bulletLines(item.description);
  const detail = [direction, ...bullets.slice(0, 2)].filter(Boolean).join(', ');

  return {
    id: autobahnId(item.identifier),
    source: 'autobahn',
    kind,
    road,
    title: (item.title ?? road)
      .replace(/\s*\|\s*/, ' ')
      .trim()
      .slice(0, 120),
    detail: detail.slice(0, 200),
    delayMinutes: Number.isFinite(delay) && delay > 0 ? Math.round(delay) : null,
    position: hit.position,
    reverse: both ? null : hit.reverse,
    future: item.future === true || notYet,
  };
}

// Autobahnen aus TomTom-Straßennummern ("A5", "A 5", "E35/A5")
export function autobahnRoads(roadNumbers: string[]): string[] {
  const roads = new Set<string>();
  for (const value of roadNumbers) {
    for (const part of value.split(/[/,;]/)) {
      const match = part.trim().match(/^A\s?(\d{1,3}[a-z]?)$/i);
      if (match) roads.add(`A${match[1].toLowerCase()}`);
    }
  }
  return [...roads].sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)));
}

// ---------------------------------------------------------------- TomTom

export interface TomTomRoute {
  summary?: {
    lengthInMeters?: number;
    travelTimeInSeconds?: number;
    trafficDelayInSeconds?: number;
    noTrafficTravelTimeInSeconds?: number;
  };
  legs?: { points?: { latitude: number; longitude: number }[] }[];
  sections?: {
    sectionType?: string;
    startPointIndex?: number;
    endPointIndex?: number;
    simpleCategory?: string;
    effectiveSpeedInKmh?: number;
    delayInSeconds?: number;
    magnitudeOfDelay?: number;
    eventId?: string;
  }[];
  guidance?: {
    instructions?: { pointIndex?: number; roadNumbers?: string[]; street?: string }[];
  };
}

export function tomtomPoints(route: TomTomRoute): LatLon[] {
  return (route.legs ?? []).flatMap((leg) =>
    (leg.points ?? []).map((p): LatLon => [p.latitude, p.longitude]),
  );
}

export function tomtomRoadNumbers(route: TomTomRoute): string[] {
  return (route.guidance?.instructions ?? []).flatMap((i) => i.roadNumbers ?? []);
}

const TOMTOM_KIND: Record<string, IncidentKind> = {
  JAM: 'jam',
  ROAD_WORK: 'roadworks',
  ROAD_CLOSURE: 'closure',
};

// Straße an einem Punkt der Route: letzte Anweisung davor
function roadAt(route: TomTomRoute, pointIndex: number): string | null {
  let road: string | null = null;
  for (const instruction of route.guidance?.instructions ?? []) {
    if ((instruction.pointIndex ?? 0) > pointIndex) break;
    road = instruction.roadNumbers?.[0] ?? instruction.street ?? road;
  }
  return road;
}

const MAGNITUDE = ['', 'leicht', 'mäßig', 'stark', 'gesperrt'];

// Ab so viel Verzögerung ist ein Abschnitt ein Stau, auch wenn TomTom ihn als Baustelle führt
const JAM_DELAY_S = 60;

/**
 * Verkehrsabschnitte einer TomTom-Route. path ist der gespeicherte Hinweg: Lage dort nach
 * Metern (für Karte und Abgleich mit der Autobahn GmbH); ohne path nach Metern dieser Route.
 */
export function tomtomIncidents(
  route: TomTomRoute,
  reverse: boolean,
  path: LatLon[] = [],
): Incident[] {
  const points = tomtomPoints(route);
  const along = cumulativeM(points);
  const total = along[along.length - 1] || 1;
  return (route.sections ?? [])
    .filter((section) => section.sectionType === 'TRAFFIC')
    .map((section) => {
      const start = section.startPointIndex ?? 0;
      const category = TOMTOM_KIND[section.simpleCategory ?? ''] ?? 'warning';
      // Stau vor einer Baustelle führt TomTom als ROAD_WORK: mit echter Verzögerung ist es Stau
      const slowed =
        (section.delayInSeconds ?? 0) >= JAM_DELAY_S || (section.magnitudeOfDelay ?? 0) >= 2;
      const kind: IncidentKind = category !== 'closure' && slowed ? 'jam' : category;
      const road = roadAt(route, start);
      const delay = Math.round((section.delayInSeconds ?? 0) / 60);
      const speed = section.effectiveSpeedInKmh;
      const label =
        kind === 'jam'
          ? 'Stau'
          : kind === 'closure'
            ? 'Sperrung'
            : kind === 'roadworks'
              ? 'Baustelle'
              : 'Behinderung';
      const detail = [
        MAGNITUDE[section.magnitudeOfDelay ?? 0] ?? '',
        speed && kind !== 'closure' ? `${Math.round(speed)} km/h` : '',
        kind === 'jam' && category === 'roadworks' ? 'an einer Baustelle' : '',
      ]
        .filter(Boolean)
        .join(', ');
      const point = points[Math.min(start, points.length - 1)];
      const position =
        path.length > 1 && point
          ? fractionAlong(point, path)
          : clamp01(
              reverse
                ? 1 - along[Math.min(start, along.length - 1)] / total
                : along[Math.min(start, along.length - 1)] / total,
            );
      return {
        id: `tt:${section.eventId ?? `${reverse ? 'r' : 'h'}${start}`}`.slice(0, 200),
        source: 'tomtom' as const,
        kind,
        road,
        title: road ? `${label} ${road}` : label,
        detail,
        delayMinutes: delay > 0 ? delay : null,
        position,
        reverse,
        future: false,
      };
    });
}

// TomTom und Autobahn melden oft denselben Stau: an derselben Stelle und Art nur einmal
// zeigen, die Autobahn-Meldung (mit Anschlussstellen) gewinnt
export function mergeIncidents(
  tomtom: Incident[],
  autobahn: Incident[],
  lengthM: number,
): Incident[] {
  const sameSpot = (a: Incident, b: Incident) =>
    a.kind === b.kind &&
    Math.abs(a.position - b.position) * lengthM < 3000 &&
    (a.reverse === null || b.reverse === null || a.reverse === b.reverse);
  const merged = [...autobahn];
  for (const incident of tomtom) {
    const twin = merged.find((other) => sameSpot(other, incident));
    if (twin) {
      twin.delayMinutes = Math.max(twin.delayMinutes ?? 0, incident.delayMinutes ?? 0) || null;
    } else {
      merged.push(incident);
    }
  }
  return merged.sort((a, b) => a.position - b.position);
}

// ---------------------------------------------------------------- Zeitplan

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseSchedules(value: unknown): Schedule[] | null {
  if (!Array.isArray(value) || value.length > 8) return null;
  const out: Schedule[] = [];
  for (const entry of value) {
    const time = typeof entry?.time === 'string' ? entry.time : '';
    const days = Array.isArray(entry?.days) ? [...new Set(entry.days as unknown[])] : [];
    if (!TIME.test(time)) return null;
    if (
      !days.length ||
      !days.every((d) => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7)
    ) {
      return null;
    }
    out.push({ time, days: (days as number[]).sort(), reverse: entry?.reverse === true });
  }
  return out;
}

export interface LocalNow {
  // 1 = Montag … 7 = Sonntag
  weekday: number;
  minutes: number;
  date: string;
}

// Uhrzeit in Deutschland, unabhängig von der Zeitzone des Servers
export function berlinNow(date: Date): LocalNow {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Berlin',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts['weekday']) + 1;
  return {
    weekday,
    minutes: Number(parts['hour']) * 60 + Number(parts['minute']),
    date: `${parts['year']}-${parts['month']}-${parts['day']}`,
  };
}

/**
 * Check-Zeiten, die gerade dran sind: im Fenster der letzten windowMin Minuten (der Cron läuft
 * alle 5 Minuten). Kennung je Tag und Zeit, damit jede Zeit nur einmal meldet.
 */
export function dueSchedules(
  schedules: Schedule[],
  now: LocalNow,
  windowMin = 5,
): { schedule: Schedule; slot: string }[] {
  return schedules
    .filter((schedule) => schedule.days.includes(now.weekday))
    .filter((schedule) => {
      const [h, m] = schedule.time.split(':').map(Number);
      const age = now.minutes - (h * 60 + m);
      return age >= 0 && age < windowMin;
    })
    .map((schedule) => ({
      schedule,
      slot: `${now.date} ${schedule.time} ${schedule.reverse ? 'r' : 'h'}`,
    }));
}

/**
 * Ist die Route gerade pausiert? paused_until: null = aktiv, 'infinity' = bis man sie wieder
 * einschaltet, sonst Zeitpunkt, ab dem sie wieder läuft.
 */
export function isPaused(pausedUntil: string | null | undefined, now: Date): boolean {
  if (!pausedUntil) return false;
  if (pausedUntil === 'infinity') return true;
  const until = Date.parse(pausedUntil);
  return Number.isFinite(until) && until > now.getTime();
}

// ---------------------------------------------------------------- Texte

const KIND_LABEL: Record<IncidentKind, string> = {
  jam: 'Stau',
  closure: 'Sperrung',
  roadworks: 'Baustelle',
  warning: 'Hinweis',
};

export const directionLabel = (reverse: boolean) => (reverse ? 'Rückweg' : 'Hinweg');

// Für eine Richtung relevant: gleiche Richtung oder unbekannt; geplante zählen nicht
export function forDirection(incidents: Incident[], reverse: boolean): Incident[] {
  return incidents.filter((i) => !i.future && (i.reverse === null || i.reverse === reverse));
}

export function incidentLine(incident: Incident): string {
  const head = incident.title.toLowerCase().startsWith(KIND_LABEL[incident.kind].toLowerCase())
    ? incident.title
    : `${KIND_LABEL[incident.kind]} ${incident.title}`;
  const delay = incident.delayMinutes ? ` (+${incident.delayMinutes} Min.)` : '';
  return `${head}${delay}`;
}

const minutesText = (minutes: number) =>
  minutes >= 60 ? `${Math.floor(minutes / 60)} Std. ${minutes % 60} Min.` : `${minutes} Min.`;

/** Mitteilung zur Check-Zeit: Fahrzeit, Verzögerung und was auf der Strecke los ist. */
export function departureMessage(
  name: string,
  result: CheckResult,
): { title: string; message: string; clear: boolean } {
  const relevant = forDirection(result.incidents, result.reverse);
  // Staus, Sperrungen und alles andere, das gerade Zeit kostet
  const urgent = relevant.filter(
    (i) => i.kind === 'jam' || i.kind === 'closure' || (i.delayMinutes ?? 0) >= 3,
  );
  const works = relevant.filter((i) => i.kind === 'roadworks');
  const delay = result.delayMinutes ?? 0;
  const clear = !urgent.length && delay < 5;

  const time = result.travelMinutes !== null ? minutesText(result.travelMinutes) : null;
  const state = clear
    ? `frei${time ? `, ${time}` : ''}`
    : delay >= 1
      ? `+${delay} Min.${time ? `, ${time}` : ''}`
      : `${urgent.length} Störung${urgent.length === 1 ? '' : 'en'}`;
  const title = `${name} (${directionLabel(result.reverse)}): ${state}`;

  const lines = urgent.slice(0, 3).map(incidentLine);
  if (urgent.length > 3) lines.push(`und ${urgent.length - 3} weitere`);
  if (works.length)
    lines.push(`${works.length} Baustelle${works.length === 1 ? '' : 'n'} auf dem Weg`);
  const message = lines.length ? lines.join(' · ') : 'Keine Staus oder Sperrungen auf der Strecke.';
  return { title: title.slice(0, 100), message: message.slice(0, 500), clear };
}

/** Sofort-Mitteilung bei neuem Stau oder neuer Sperrung. */
export function liveMessage(name: string, incident: Incident): { title: string; message: string } {
  const where = incident.reverse === null ? '' : ` (${directionLabel(incident.reverse)})`;
  return {
    title: `${KIND_LABEL[incident.kind]} auf ${name}${where}`.slice(0, 100),
    message: [incidentLine(incident), incident.detail].filter(Boolean).join(' – ').slice(0, 500),
  };
}

/** Sofort-Mitteilung, wenn die Fahrzeit laut TomTom deutlich länger wird. */
export function delayMessage(
  name: string,
  result: CheckResult,
): { title: string; message: string } {
  const relevant = forDirection(result.incidents, result.reverse).filter(
    (i) => i.kind === 'jam' || i.kind === 'closure',
  );
  const time =
    result.travelMinutes !== null ? `, ${minutesText(result.travelMinutes)} insgesamt` : '';
  return {
    title: `${name} (${directionLabel(result.reverse)}): +${result.delayMinutes} Min.`.slice(
      0,
      100,
    ),
    message: (
      (relevant.length
        ? relevant.slice(0, 3).map(incidentLine).join(' · ')
        : 'Mehr Verkehr als sonst') + time
    ).slice(0, 500),
  };
}

// ---------------------------------------------------------------- Eigene Strecke

// Zwischenziel, über das die Strecke führen soll
export interface Via {
  label: string;
  lat: number;
  lon: number;
}

export const MAX_VIAS = 3;

// Straßenverlauf für die Anzeige: Straße (Nummer oder Name) und Kilometer darauf
export interface RouteStep {
  road: string;
  km: number;
}

export function parseVias(value: unknown): Via[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > MAX_VIAS) return null;
  const out: Via[] = [];
  for (const entry of value) {
    const label = typeof entry?.label === 'string' ? entry.label.trim().slice(0, 160) : '';
    const lat = Number(entry?.lat);
    const lon = Number(entry?.lon);
    if (!label || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    out.push({ label, lat, lon });
  }
  return out;
}

// Vom Gerät geschickte Strecke ([[lat, lon], …]); null, wenn kaputt
export function parsePath(value: unknown, maxPoints = 4000): LatLon[] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > maxPoints) return null;
  const out: LatLon[] = [];
  for (const point of value) {
    const lat = Number(Array.isArray(point) ? point[0] : NaN);
    const lon = Number(Array.isArray(point) ? point[1] : NaN);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    out.push([lat, lon]);
  }
  return out;
}

/**
 * Stützpunkte, an denen TomTom die gespeicherte Strecke nachbaut (statt die schnellste zu
 * suchen). Höchstens max Punkte, für den Rückweg in umgekehrter Reihenfolge.
 */
export function supportingPoints(
  path: LatLon[],
  reverse: boolean,
  max = 150,
): { latitude: number; longitude: number }[] {
  const step = Math.max(300, pathLengthM(path) / max);
  const points = simplifyPath(path, step);
  return (reverse ? [...points].reverse() : points).map(([latitude, longitude]) => ({
    latitude,
    longitude,
  }));
}

// Liegt der Punkt höchstens maxM von der Strecke entfernt?
export const nearPath = (point: LatLon, path: LatLon[], maxM: number) =>
  nearestOnPath(point, path).distance <= maxM;

/**
 * Zwischenziele in Fahrtrichtung sortieren (wie sie entlang der Strecke liegen), damit ein
 * nachträglich gesetzter Punkt keinen Umweg zurück erzwingt.
 */
export function orderVias<T extends { lat: number; lon: number }>(vias: T[], path: LatLon[]): T[] {
  if (path.length < 2) return vias;
  return vias
    .map((via) => ({ via, at: nearestOnPath([via.lat, via.lon], path).index }))
    .sort((a, b) => a.at - b.at)
    .map(({ via }) => via);
}

/**
 * Straßenverlauf aus den TomTom-Anweisungen: je Straße die gefahrenen Kilometer, gleiche
 * Straßen hintereinander zusammengefasst, kurze Stücke (Auffahrten, Kreisel) weggelassen.
 */
export function routeSteps(route: TomTomRoute, maxSteps = 14): RouteStep[] {
  const points = tomtomPoints(route);
  if (points.length < 2) return [];
  const along: number[] = [0];
  for (let i = 1; i < points.length; i++)
    along.push(along[i - 1] + distanceM(points[i - 1], points[i]));
  const total = along[along.length - 1];
  const at = (index: number) => along[Math.max(0, Math.min(points.length - 1, index))];

  const raw: { road: string; m: number }[] = [];
  const instructions = (route.guidance?.instructions ?? []).filter(
    (i) => typeof i.pointIndex === 'number',
  );
  instructions.forEach((instruction, n) => {
    const start = at(instruction.pointIndex!);
    const end = n + 1 < instructions.length ? at(instructions[n + 1].pointIndex!) : total;
    const road = roadLabel(instruction);
    if (end - start <= 0) return;
    if (!road) {
      // Ohne Namen: zählt zum Stück davor
      if (raw.length) raw[raw.length - 1].m += end - start;
      return;
    }
    raw.push({ road, m: end - start });
  });

  const merge = (list: { road: string; m: number }[]) =>
    list.reduce<{ road: string; m: number }[]>((out, step) => {
      const last = out[out.length - 1];
      if (last && last.road === step.road) last.m += step.m;
      else out.push({ ...step });
      return out;
    }, []);

  let steps = merge(raw);
  // Kurze Stücke fallen weg, solange es zu viele sind (ab 400 m, dann größer)
  for (let minM = 400; steps.length > 1; minM *= 2) {
    steps = merge(steps.filter((s, i) => s.m >= minM || i === 0 || i === steps.length - 1));
    if (steps.length <= maxSteps || minM > total) break;
  }
  return steps
    .slice(0, maxSteps)
    .map((s) => ({ road: s.road.slice(0, 60), km: Math.round(s.m / 100) / 10 }));
}

// "A5" vor "Mainzer Landstraße"; "E35/A5" -> "A5"
function roadLabel(instruction: { roadNumbers?: string[]; street?: string }): string {
  const numbers = (instruction.roadNumbers ?? []).flatMap((n) => n.split('/')).map((n) => n.trim());
  const national =
    numbers.find((n) => /^[ABLKS]\s?\d/i.test(n)) ?? numbers.find((n) => !/^E\s?\d/i.test(n));
  const road = national ?? numbers[0] ?? instruction.street ?? '';
  return road.replace(/^([A-Z])\s(\d)/, '$1$2').trim();
}

// ---------------------------------------------------------------- Stundenplan (Rapla)

export interface RaplaLecture {
  // YYYY-MM-DD
  date: string;
  // HH:MM
  start: string;
  end: string;
  title: string;
}

// Rapla-Einträge, die ohne eigene Auswahl nicht als Vorlesung zählen (wie im Ankunftsplaner)
export const SKIP_LECTURE =
  /freie zeit|selbststudium|tech caf|langer abend|vorlesungsfrei|feiertag|ferien|urlaub|reserviert/i;

// So früh vor der Vorlesung will man da sein (für "Losfahren spätestens")
export const LECTURE_ARRIVE_EARLY_MIN = 10;

export const DEFAULT_RAPLA_LEAD_MIN = 60;

/** Zählt der Eintrag? Eigene Liste ausgeblendeter Titel oder, ohne Liste, SKIP_LECTURE. */
export function lectureCounts(title: string, hidden: string[] | null | undefined): boolean {
  return hidden ? !hidden.includes(title) : !SKIP_LECTURE.test(title);
}

// Vorlesungen eines Tages, die zählen, nach Beginn sortiert
export function lecturesOn(
  lectures: RaplaLecture[],
  date: string,
  hidden: string[] | null | undefined,
): RaplaLecture[] {
  return lectures
    .filter((l) => l.date === date && lectureCounts(l.title, hidden))
    .sort((a, b) => a.start.localeCompare(b.start));
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

const toClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export interface LectureCheck {
  schedule: Schedule;
  // Erste (Hinweg) bzw. letzte (Rückweg) Vorlesung des Tages
  lecture: RaplaLecture;
}

/**
 * Check-Zeiten eines Tages aus dem Stundenplan: Hinweg leadMinutes vor der ersten Vorlesung,
 * Rückweg zum Ende der letzten. Ohne Vorlesung keine.
 */
export function lectureChecks(
  lectures: RaplaLecture[],
  date: string,
  weekday: number,
  hidden: string[] | null | undefined,
  leadMinutes: number,
): LectureCheck[] {
  const day = lecturesOn(lectures, date, hidden);
  if (!day.length) return [];
  const first = day[0];
  const last = day.reduce((a, b) => (toMinutes(b.end) > toMinutes(a.end) ? b : a));
  const checks: LectureCheck[] = [];
  const before = toMinutes(first.start) - leadMinutes;
  if (before >= 0) {
    checks.push({
      schedule: { time: toClock(before), days: [weekday], reverse: false },
      lecture: first,
    });
  }
  checks.push({
    schedule: {
      time: toClock(Math.min(toMinutes(last.end), 23 * 60 + 59)),
      days: [weekday],
      reverse: true,
    },
    lecture: last,
  });
  return checks;
}

/** Zusatz zur Mitteilung: welche Vorlesung und bis wann man losfahren sollte. */
export function lectureNote(check: LectureCheck, travelMinutes: number | null): string {
  const { lecture, schedule } = check;
  if (schedule.reverse) return `Letzte Vorlesung bis ${lecture.end} (${lecture.title}).`;
  const leave =
    travelMinutes !== null
      ? toMinutes(lecture.start) - LECTURE_ARRIVE_EARLY_MIN - travelMinutes
      : null;
  const leaveText = leave !== null && leave >= 0 ? ` Losfahren spätestens ${toClock(leave)}.` : '';
  return `Erste Vorlesung ${lecture.start}: ${lecture.title}.${leaveText}`;
}

export function parseLectures(value: unknown): RaplaLecture[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (l) =>
        typeof l?.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(l.date) &&
        /^\d{2}:\d{2}$/.test(l?.start ?? '') &&
        /^\d{2}:\d{2}$/.test(l?.end ?? '') &&
        typeof l?.title === 'string',
    )
    .slice(0, 200)
    .map((l) => ({
      date: l.date,
      start: l.start,
      end: l.end,
      title: String(l.title).slice(0, 200),
    }));
}

// Montag der Woche (YYYY-MM-DD) zu einem Datum
export function mondayOfDate(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
