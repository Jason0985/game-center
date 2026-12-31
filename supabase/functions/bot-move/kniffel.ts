import {
  best,
  between,
  type BotLevel,
  type BotMove,
  botAt,
  type BotView,
  pgArray,
  type Rng,
  sum,
  turnArgs,
} from './bot.ts';

type Scores = (number | null)[];
/** Was ein Feld bei gutem Spiel im Schnitt bringt: Mehr davon lohnt sich, weniger nicht */
const PAR = [2.1, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22];

export function points(dice: number[], category: number, scores: Scores): number {
  const counts = [1, 2, 3, 4, 5, 6].map((f) => dice.filter((d) => d === f).length);
  const most = Math.max(...counts);
  const total = sum(dice);
  if (most === 5 && scores[11] !== null && category >= 8 && category <= 10) {
    return [25, 30, 40][category - 8];
  }
  const run = (length: number) =>
    [0, 1, 2].some(
      (from) => from + length <= 6 && counts.slice(from, from + length).every((n) => n > 0),
    );
  if (category < 6) return (category + 1) * counts[category];
  if (category === 6) return most >= 3 ? total : 0;
  if (category === 7) return most >= 4 ? total : 0;
  if (category === 8) return counts.includes(3) && counts.includes(2) ? 25 : 0;
  if (category === 9) return run(4) ? 30 : 0;
  if (category === 10) return run(5) ? 40 : 0;
  if (category === 11) return most === 5 ? 50 : 0;
  return total;
}

/** Wert eines Eintrags für das ganze Spiel, nicht nur die Punkte */
function worth(dice: number[], category: number, scores: Scores, level: BotLevel): number {
  const value = points(dice, category, scores);
  if (level === 'leicht') return value;
  let result = value - PAR[category];
  if (category < 6 && level === 'schwer') {
    const upper = sum(scores.slice(0, 6).map((v) => v ?? 0));
    const left = sum(
      [0, 1, 2, 3, 4, 5]
        .filter((c) => c !== category && scores[c] === null)
        .map((c) => (c + 1) * 3),
    );
    const missing = 63 - upper - value - left;
    // Bonus ab 63: Drei Gleiche je Feld halten den Kurs
    if (upper < 63 && missing <= 8) result += Math.min(4, -missing * 0.9);
  }
  return result;
}

const free = (scores: Scores) => scores.flatMap((v, i) => (v === null ? [i] : []));
const bestValue = (dice: number[], scores: Scores, level: BotLevel) =>
  Math.max(...free(scores).map((c) => worth(dice, c, scores, level)));

/** Erwarteter Wert je Auswahl behaltener Würfel, wenn danach noch einmal gewürfelt wird */
function keepValues(full: (dice: number[]) => number): (kept: number[]) => number {
  const memo = new Map<string, number>();
  const value = (kept: number[]): number => {
    const key = kept.join('');
    let known = memo.get(key);
    if (known === undefined) {
      known =
        kept.length === 5
          ? full(kept)
          : [1, 2, 3, 4, 5, 6].reduce(
              (acc, d) => acc + value([...kept, d].sort((a, b) => a - b)) / 6,
              0,
            );
      memo.set(key, known);
    }
    return known;
  };
  return value;
}

/** Alle Auswahlen als Ja/Nein je Würfel */
const masks = Array.from({ length: 32 }, (_, m) => [0, 1, 2, 3, 4].map((i) => (m >> i) % 2 === 1));
const kept = (dice: number[], mask: boolean[]) =>
  dice.filter((_, i) => mask[i]).sort((a, b) => a - b);

export function chooseHeld(
  dice: number[],
  rolls: number,
  scores: Scores,
  level: BotLevel,
): boolean[] {
  if (level === 'leicht') {
    // Einfach die häufigste Zahl behalten
    const face = best([6, 5, 4, 3, 2, 1], (f) => dice.filter((d) => d === f).length);
    return dice.map((d) => d === face);
  }
  const last = keepValues((d) => bestValue(d, scores, level));
  const value =
    level === 'schwer' && rolls === 1
      ? keepValues((d) => Math.max(...masks.map((m) => last(kept(d, m)))))
      : last;
  return best(masks, (mask) => value(kept(dice, mask)));
}

export const chooseCategory = (dice: number[], scores: Scores, level: BotLevel): number =>
  best(free(scores), (c) => worth(dice, c, scores, level) - (level === 'leicht' ? c * 0.01 : 0));

export function kniffelMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const bot = botAt(view, game.turn_seat);
  if (!bot) return [];
  const { level } = bot;
  const scores: Scores = bot.player.scores;
  const roll = (held: boolean[], wait: number): BotMove[] => [
    {
      bot: bot.id,
      wait,
      calls: [{ fn: 'kniffel_roll', args: { ...turnArgs(game), p_held: pgArray(held) } }],
    },
  ];
  if (game.rolls === 0) return roll([false, false, false, false, false], between(rng, 1300, 1900));

  // Der Wurf rollt gut zwei Sekunden, danach kurz überlegen
  const wait = between(rng, 3300, 4200);
  if (game.rolls < 3) {
    const held = chooseHeld(game.dice, game.rolls, scores, level);
    if (!held.every(Boolean)) return roll(held, wait);
  }
  return [
    {
      bot: bot.id,
      wait,
      calls: [
        {
          fn: 'kniffel_score',
          args: { ...turnArgs(game), p_category: chooseCategory(game.dice, scores, level) },
        },
      ],
    },
  ];
}
