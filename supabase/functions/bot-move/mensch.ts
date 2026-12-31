import {
  best,
  between,
  type BotMove,
  botAt,
  type BotView,
  pick,
  type Rng,
  turnArgs,
} from './bot.ts';

/** Erlaubte Zielfelder je Figur, wie _mensch_moves in der Datenbank */
export function menschTargets(pieces: number[], die: number): (number | null)[] {
  const targets = pieces.map((from) => {
    const to = from < 0 ? (die === 6 ? 0 : null) : from + die;
    if (to === null || to > 43) return null;
    return pieces.some((q) => q === to || (q >= 40 && q > from && q < to)) ? null : to;
  });
  const start = pieces.indexOf(0);
  if (!pieces.includes(-1)) return targets;
  if (die === 6 && start < 0) return targets.map((t, i) => (pieces[i] < 0 ? t : null));
  if (start >= 0 && targets[start] !== null) return targets.map((t, i) => (i === start ? t : null));
  return targets;
}

const field = (color: number, position: number) => (color * 10 + position) % 40;

export function menschMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const bot = botAt(view, game.turn_seat);
  if (!bot) return [];
  if (game.phase === 'roll') {
    // Nach dem letzten Wurf erst die Figur ankommen lassen
    const wait = between(rng, 1500, 2000) + (game.die ? game.die * 120 : 0);
    return [{ bot: bot.id, wait, calls: [{ fn: 'mensch_roll', args: turnArgs(game) }] }];
  }

  const { level } = bot;
  const pieces: number[] = bot.player.pieces;
  const color: number = bot.player.color;
  const rivals = view.players.filter((p) => p.state === 'active' && p.seat !== bot.seat);
  const targets = menschTargets(pieces, game.die);
  const options = targets.flatMap((to, i) => (to === null ? [] : [i]));

  /** Gefahr auf einem Feld: Wer steht 1 bis 6 dahinter oder kann hier rauskommen? */
  const threat = (position: number): number => {
    if (position < 0 || position >= 40) return 0;
    const at = field(color, position);
    let danger = 0;
    for (const rival of rivals) {
      for (const p of rival.pieces as number[]) {
        if (p < 0) {
          if (rival.color * 10 === at) danger += 1 / 6;
          continue;
        }
        if (p >= 40) continue;
        const gap = (at - field(rival.color, p) + 40) % 40;
        // Biegt er vorher in sein Ziel ab, kommt er hier nicht mehr vorbei
        if (gap >= 1 && gap <= 6 && p + gap < 40) danger += 1 / 6;
      }
    }
    return Math.min(1, danger);
  };
  const victim = (position: number): number => {
    if (position < 0 || position >= 40) return 0;
    const at = field(color, position);
    for (const rival of rivals) {
      for (const p of rival.pieces as number[]) {
        if (p >= 0 && p < 40 && field(rival.color, p) === at) return p + 8;
      }
    }
    return 0;
  };

  const score = (i: number): number => {
    const from = pieces[i];
    const to = targets[i]!;
    const hit = victim(to);
    if (level === 'leicht') return rng() + (hit && rng() < 0.4 ? 1 : 0);
    let points = hit ? 20 + hit : 0;
    if (from < 0) points += 25;
    if (from < 40 && to >= 40) points += level === 'schwer' ? 2 : 20;
    if (level === 'mittel') return points + from * 0.2 + rng();
    // Verlust, wenn die Figur geschlagen wird: der ganze Weg bis dahin
    points += 1.6 * (threat(from) * (from + 8) - threat(to) * (to + 8));
    // Im Ziel aufrücken macht den Platz davor frei, dafür kostet es keine Figur auf der Strecke
    if (from >= 40) points += 10;
    return points + Math.min(from, 40) * 0.3 + rng() * 0.1;
  };
  const piece = options.length > 1 ? best(options, score) : (options[0] ?? pick(rng, [0, 1, 2, 3]));
  return [
    {
      bot: bot.id,
      wait: between(rng, 1500, 2100),
      calls: [{ fn: 'mensch_move', args: { ...turnArgs(game), p_piece: piece } }],
    },
  ];
}
