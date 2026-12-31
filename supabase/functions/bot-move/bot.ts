// Gemeinsames der Bots: was sie sehen (bot_view), was sie tun, Zufall, Denkpausen

export type BotLevel = 'leicht' | 'mittel' | 'schwer';

export interface BotCall {
  /** Datenbankfunktion, z. B. uno_play */
  fn: string;
  args: Record<string, unknown>;
}

export interface BotMove {
  bot: string;
  calls: BotCall[];
  /** Denkpause: frühestens so viele ms nach der letzten Änderung am Tisch */
  wait: number;
}

/** Zeile aus der Datenbank; die Felder stehen in der jeweiligen Spieldatei */
// deno-lint-ignore no-explicit-any
export type Row = any;

/** Antwort von bot_view: offener Stand plus Hände der Bots, nie fremde Karten */
export interface BotView {
  key: string;
  /** ms seit der letzten Änderung */
  idle: number;
  game: Row;
  players: Row[];
  /** Konto → Stärke */
  bots: Record<string, BotLevel>;
  /** Platz → Hand (nur Plätze von Bots) */
  hands: Record<string, Row>;
  /** Imposter und Werwolf: Konto → Ansicht dieses Bots */
  own: Record<string, Row>;
  extra: Row;
}

export interface Bot {
  id: string;
  seat: number;
  level: BotLevel;
  player: Row;
}

export type Rng = () => number;

/** Zufall aus einem Text: Derselbe Spielstand ergibt immer dieselbe Entscheidung */
export function seededRng(seed: string): Rng {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

export const between = (rng: Rng, min: number, max: number): number =>
  Math.round(min + rng() * (max - min));

export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Eintrag mit dem höchsten Wert (bei Gleichstand der erste) */
export function best<T>(list: readonly T[], score: (item: T) => number): T {
  let top = list[0];
  let topScore = -Infinity;
  for (const item of list) {
    const value = score(item);
    if (value > topScore) [top, topScore] = [item, value];
  }
  return top;
}

export const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

/** Bots am Tisch, die noch mitspielen */
export const activeBots = (view: BotView): Bot[] =>
  view.players
    .filter((p) => view.bots[p.user_id] && p.state !== 'left')
    .map((p) => ({ id: p.user_id, seat: p.seat, level: view.bots[p.user_id], player: p }));

export const botAt = (view: BotView, seat: number | null): Bot | undefined =>
  activeBots(view).find((bot) => bot.seat === seat);

/** Liste als Postgres-Array: bot_act reicht Werte als Text weiter */
export const pgArray = (list: readonly unknown[]): string => `{${list.join(',')}}`;

/** Zugschlüssel: Hat inzwischen jemand gezogen, verpufft der Zug in der Datenbank */
export const turnArgs = (game: Row): Record<string, unknown> => ({
  p_game_id: game.id,
  p_waiting_since: game.waiting_since,
});

/** Spiele mit geheimen Rollen: jeder Bot mit seiner eigenen Ansicht */
export const activeBotsOf = (view: BotView): { id: string; level: BotLevel; own: Row }[] =>
  Object.entries(view.own)
    .filter(
      ([, own]) =>
        own?.me && own.players.some((p: Row) => p.seat === own.me.seat && p.state === 'active'),
    )
    .map(([id, own]) => ({ id, level: view.bots[id], own }))
    .sort((a, b) => a.own.me.seat - b.own.me.seat);
