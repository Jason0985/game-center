import trackData from './tracks.json';

export type TyreKind = 'soft' | 'medium' | 'hard';

export interface CompoundTyre {
  compound: string;
  kind: TyreKind;
  label: string;
  // Optimaler Bereich aus den F1-26-Spieldaten, z. B. „75–85 °C“
  temperature: string | null;
}

const LABELS: Record<TyreKind, string> = { soft: 'Soft', medium: 'Medium', hard: 'Hard' };

const temperatures = new Map(
  trackData.tire_temperatures.map((tyre) => [tyre.compound, tyre.temp_celsius]),
);

// „C3-C5“ (Spanne) oder „C1, C3, C4“ (Liste) → Mischungen, weichste zuerst. Die höchste Zahl ist
// Soft, die niedrigste Hard, die mittlere Medium.
export function compoundTyres(compounds: string): CompoundTyre[] {
  const range = compounds.match(/^\s*C(\d)\s*-\s*C(\d)\s*$/i);
  const numbers = range
    ? Array.from({ length: +range[2] - +range[1] + 1 }, (_, i) => +range[1] + i)
    : [...compounds.matchAll(/C(\d)/gi)].map((match) => +match[1]);
  if (numbers.length !== 3) return [];

  const kinds: TyreKind[] = ['soft', 'medium', 'hard'];
  return numbers
    .sort((a, b) => b - a)
    .map((number, i) => {
      const compound = `C${number}`;
      const temperature = temperatures.get(compound);
      return {
        compound,
        kind: kinds[i],
        label: LABELS[kinds[i]],
        temperature: temperature ? `${temperature.replace(/\s*-\s*/, '–')} °C` : null,
      };
    });
}
