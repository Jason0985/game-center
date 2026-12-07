// Persönliche Setups (Quali und Rennen) je Strecke, aus einer Discord-Nachricht eingefügt:
//
//   50-7               Aero vorne–hinten
//   100-100            Differential Gas an–Gas aus
//   LLLL               Aufhängungsgeometrie
//   41-41-1-15-24-42   Aufhängung
//   57-100             Bremsen
//   27.0-20.5          Reifendruck: 2 Werte vorne/hinten, 4 Werte jeder Reifen einzeln
//
// Beim Reifendruck dürfen Leerzeichen, „/“ und Komma stehen (27.0 / 20.5, 27,0-20,5).
// Zeilen dürfen auch mit Leerzeichen getrennt sein (Vorschau in Discord), vorne darf der Name
// stehen („Dustin Vincent 91: …“), Werte in Klammern (Alternativen) werden übergangen, Text
// dahinter bleibt als Notiz.

export type SetupKind = 'quali' | 'race';

export interface F1Setup {
  aero: string;
  differential: string;
  geometry: string;
  suspension: string;
  brakes: string;
  // 2 Werte (vorne, hinten) oder 4 (vorne links, vorne rechts, hinten links, hinten rechts)
  tyres: string[];
  note: string;
  updatedAt: string;
  // Aus den Streckenwerten (tracks.json), nicht selbst eingefügt
  base?: true;
}

export type TrackSetups = Partial<Record<SetupKind, F1Setup>>;

const PAIR = /^\d{1,3}-\d{1,3}$/;
const GEOMETRY = /^[a-z]{4}$/i;
const SUSPENSION = /^\d{1,3}(-\d{1,3}){5}$/;
const PRESSURE = /^(\d{1,2}(\.\d)?|min|max)$/i;
const TYRE_PART = /^([\d.,-]|min|max)+$/i;

// Trenner vereinheitlichen: 41/41/1/8 oder 100:100 wie 41-41-1-8 bzw. 100-100
const normalize = (token: string) => token.replace(/[/:–]/g, '-');

const pressure = (value: string) =>
  /^(min|max)$/i.test(value) ? value[0].toUpperCase() + value.slice(1).toLowerCase() : value;

export function parseSetup(text: string, now = new Date()): F1Setup | null {
  const tokens = text
    .split(/\s+/)
    .filter((token) => token && !token.startsWith('('))
    .map(normalize);

  // Anfang: zwei Zahlenpaare, dann die Geometrie (davor steht ggf. der Name)
  const start = tokens.findIndex(
    (token, i) =>
      PAIR.test(token) && PAIR.test(tokens[i + 1] ?? '') && GEOMETRY.test(tokens[i + 2] ?? ''),
  );
  if (start < 0) return null;

  const [aero, differential, geometry, suspension, brakes] = tokens.slice(start, start + 5);
  if (!SUSPENSION.test(suspension ?? '') || !PAIR.test(brakes ?? '')) return null;

  // Reifendruck darf beim Kopieren zerfallen: „27.0 20.5“, „27.0 - 20.5“, „27,0/20,5“. Alles
  // aus Zahlen, Min/Max und Trennern gehört dazu, das Erste mit anderem Text ist die Notiz.
  let end = start + 5;
  while (end < tokens.length && TYRE_PART.test(tokens[end])) end++;
  const tyres = tokens
    .slice(start + 5, end)
    .join('-')
    .replace(/,/g, '.')
    .split('-')
    .filter(Boolean);
  if (![2, 4].includes(tyres.length) || !tyres.every((value) => PRESSURE.test(value))) return null;

  return {
    aero,
    differential,
    geometry: geometry.toUpperCase(),
    suspension,
    brakes,
    tyres: tyres.map(pressure),
    note: tokens.slice(end).join(' ').slice(0, 200),
    updatedAt: now.toISOString(),
  };
}

export interface SetupRow {
  label: string;
  quali: string | null;
  race: string | null;
  differs: boolean;
}

// Darstellung im Stil der Streckenwerte (Aero „50-7“, Bremsen „57/100“, Druck „27.0 20.5“)
export function formatTyres(tyres: string[]): string {
  return tyres.length === 4 ? `${tyres[0]} ${tyres[1]} · ${tyres[2]} ${tyres[3]}` : tyres.join(' ');
}

// Bremsen werden wie in Discord als „Balance-Druck“ gespeichert (57-100, Balance auch als
// Spanne 56-57-97), angezeigt im Stil der Streckenwerte als „Druck/Balance“ (100/57)
export function formatBrakes(brakes: string): string {
  const parts = brakes.split('-');
  const pressure = parts.pop();
  return `${pressure}/${parts.join('-')}`;
}

export interface BaseTrackSetup {
  aero: string;
  differential: string;
  suspension_geometry: string;
  suspension: string;
  brakes: string;
  tires_race: string;
  creation_date: string;
}

// Rennwert aus Angaben wie „30-0q / 42-15r“ oder „100-45q 60r“ (ohne q/r gilt der Wert für beides)
const raceValue = (value: string) => {
  const race = value.match(/(\d[\d-]*)r\b/)?.[1];
  if (!race) return value.trim();
  return race.includes('-') ? race : `${value.split('-')[0]}-${race}`;
};

// Basis-Setup der Strecke als Renn-Setup
export function baseRaceSetup(track: BaseTrackSetup): F1Setup {
  // Bremsen „98/56“, „98q 97r/56-57“: Druck vor dem Schrägstrich, Balance dahinter
  const [pressure, bias] = track.brakes.split('/');
  return {
    aero: raceValue(track.aero),
    differential: raceValue(track.differential),
    geometry: track.suspension_geometry,
    suspension: track.suspension,
    brakes: `${bias.trim()}-${pressure.match(/(\d+)r/)?.[1] ?? pressure.trim()}`,
    tyres: track.tires_race.trim().split(/[\s-]+/),
    note: '',
    updatedAt: track.creation_date,
    base: true,
  };
}

const FIELDS: [string, (setup: F1Setup) => string][] = [
  ['Aero', (s) => s.aero],
  ['Differential', (s) => s.differential],
  ['Geometrie', (s) => s.geometry],
  ['Aufhängung', (s) => s.suspension],
  ['Bremsen', (s) => formatBrakes(s.brakes)],
  ['Reifendruck', (s) => formatTyres(s.tyres)],
];

// Zeilen für den Vergleich nebeneinander; „differs“ nur, wenn beide Setups da sind
export function compareSetups(setups: TrackSetups): SetupRow[] {
  return FIELDS.map(([label, value]) => {
    const quali = setups.quali ? value(setups.quali) : null;
    const race = setups.race ? value(setups.race) : null;
    return { label, quali, race, differs: quali !== null && race !== null && quali !== race };
  });
}
