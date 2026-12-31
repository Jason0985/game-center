import {
  best,
  between,
  type BotCall,
  type BotMove,
  botAt,
  type BotView,
  pick,
  type Rng,
  type Row,
  turnArgs,
} from './bot.ts';

const COLORS = ['R', 'Y', 'G', 'B'];
const isWild = (card: string) => card[0] === 'W';

/** Passt die Karte? Wie _uno_fits in der Datenbank */
export function unoFits(game: Row, card: string): boolean {
  const top: string = game.discard_top.at(-1);
  if (game.pending_draw > 0) {
    if (!game.settings.stacking) return false;
    return card === 'W+4' || (!isWild(top) && top.slice(1) === '+2' && card.slice(1) === '+2');
  }
  return isWild(card) || card[0] === game.color || card.slice(1) === top.slice(1);
}

function bestColor(hand: string[], level: string, rng: Rng): string {
  if (level === 'leicht') return pick(rng, COLORS);
  // Zahlen zählen mehr als Sonderkarten: Die wird man auch über das Symbol los
  return best(COLORS, (c) => hand.filter((card) => card[0] === c).length + rng() * 0.1);
}

export function unoMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const bot = botAt(view, game.turn_seat);
  const hand = bot && view.hands[bot.seat];
  if (!bot || !hand) return [];
  const cards: string[] = hand.cards;
  const turn = turnArgs(game);
  const { level } = bot;

  const options = [...new Set(game.drew ? [hand.drawn as string] : cards)].filter(
    (card) => card && unoFits(game, card),
  );
  if (options.length === 0) {
    const fn = game.drew ? 'uno_pass' : 'uno_draw';
    return [{ bot: bot.id, wait: between(rng, 1100, 1700), calls: [{ fn, args: turn }] }];
  }

  const active = view.players.filter((p) => p.state === 'active');
  const at = active.findIndex((p) => p.seat === bot.seat);
  const step = (n: number) => active[(at + n * game.direction + active.length * 2) % active.length];
  const next = step(1);
  const previous = step(-1);
  const sevenZero = !!game.settings.sevenZero && cards.length > 1;
  const smallest = best(
    active.filter((p) => p.seat !== bot.seat),
    (p) => -p.hand_count + rng() * 0.1,
  );
  const danger = next.hand_count <= 2;

  const score = (card: string): number => {
    const value = card.slice(1);
    const rest = cards.filter((_, i) => i !== cards.indexOf(card));
    if (rest.length === 0) return 100;
    let points = 0;
    if (isWild(card)) {
      // Joker aufheben, solange etwas anderes passt
      points -= level === 'schwer' ? 6 : 3;
      if (value === '+4' && danger) points += 14;
    } else {
      points += rest.filter((c) => c[0] === card[0]).length * 0.8;
      if (value === '+2') points += danger ? 10 : 1;
      if (value === 'S' || value === 'R') points += danger ? 7 : 1;
    }
    if (sevenZero && value === '7') points += (rest.length - smallest.hand_count) * 3;
    if (sevenZero && value === '0') points += (rest.length - previous.hand_count) * 3;
    if (level === 'schwer') {
      // Mit der übrigen Hand weiterspielen können
      const color = isWild(card) ? bestColor(rest, level, rng) : card[0];
      points += rest.filter((c) => isWild(c) || c[0] === color).length * 0.5;
      // Kurz vor Schluss sind Joker Trumpf: am besten als letzte Karte
      if (rest.length === 1 && isWild(rest[0])) points += 8;
      if (rest.length === 1 && !isWild(rest[0]) && rest[0][0] === color) points += 4;
    }
    return points + rng() * (level === 'schwer' ? 0.2 : 1.5);
  };

  const card = level === 'leicht' ? pick(rng, options) : best(options, score);
  const rest = cards.filter((_, i) => i !== cards.indexOf(card));
  const calls: BotCall[] = [];
  // Leichte Bots vergessen das „Uno!“ manchmal
  const forgets = rng() < (level === 'leicht' ? 0.35 : level === 'mittel' ? 0.08 : 0);
  if (cards.length === 2 && !bot.player.uno_called && !forgets) {
    calls.push({ fn: 'uno_call', args: { p_game_id: game.id } });
  }
  calls.push({
    fn: 'uno_play',
    args: {
      ...turn,
      p_card: card,
      p_color: isWild(card) ? bestColor(rest, level, rng) : null,
      p_target_seat: sevenZero && card.slice(1) === '7' && !isWild(card) ? smallest.seat : null,
    },
  });
  return [{ bot: bot.id, wait: between(rng, 1300, 2100), calls }];
}
