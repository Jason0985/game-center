import {
  activeBots,
  best,
  between,
  type BotMove,
  botAt,
  type BotView,
  pick,
  type Rng,
  type Row,
  sum,
  turnArgs,
} from './bot.ts';

const isNumber = (card: string) => /^\d+$/.test(card);
const numbers = (cards: string[]) => cards.filter(isNumber).map(Number);

/** Punkte dieser Runde, wenn man jetzt aufhört */
export function flip7Points(cards: string[]): number {
  const own = numbers(cards);
  return (
    sum(own) * (cards.includes('x2') ? 2 : 1) +
    sum(cards.filter((c) => /^\+\d/.test(c)).map(Number)) +
    (own.length >= 7 ? 15 : 0)
  );
}

function fullDeck(): Map<string, number> {
  const deck = new Map<string, number>([['0', 1]]);
  for (let n = 1; n <= 12; n++) deck.set(String(n), n);
  for (const card of ['+2', '+4', '+6', '+8', '+10', 'x2']) deck.set(card, 1);
  for (const card of ['FREEZE', 'FLIP3', 'SC']) deck.set(card, 3);
  return deck;
}

/** Karten, die noch kommen können: alle ohne die offenen auf dem Tisch und in der Ablage */
function remaining(view: BotView, count: boolean): Map<string, number> {
  const deck = fullDeck();
  if (!count) return deck;
  for (const card of [...view.players.flatMap((p) => p.cards as string[]), ...(view.extra ?? [])]) {
    deck.set(card, Math.max(0, (deck.get(card) ?? 0) - 1));
  }
  // Stapel gerade leer: Die Ablage wird neu gemischt
  return sum([...deck.values()]) > 0 ? deck : fullDeck();
}

export function bustChance(cards: string[], deck: Map<string, number>): number {
  const total = sum([...deck.values()]);
  return sum([...new Set(numbers(cards))].map((n) => deck.get(String(n)) ?? 0)) / total;
}

function shouldHit(view: BotView, me: Row, level: string, rng: Rng): boolean {
  const cards: string[] = me.cards;
  if (cards.length === 0) return true;
  const points = flip7Points(cards);
  const safe = cards.includes('SC');
  if (level === 'leicht') return safe || points < between(rng, 12, 38);

  const deck = remaining(view, level === 'schwer');
  const bust = bustChance(cards, deck);
  if (level === 'mittel') return safe || (bust < 0.3 && points < 32);

  if (safe) return true;
  // Wer schon über dem Ziel liegt und gesichert hat, muss überholt werden
  const target = view.game.target_score;
  const rivals = view.players
    .filter((p) => p.seat !== me.seat && ['stayed', 'frozen', 'flip7'].includes(p.state))
    .map((p) => p.total_score + flip7Points(p.cards));
  const lead = Math.max(0, ...rivals);
  if (target && lead >= target && me.total_score + points <= lead) return true;
  if (target && me.total_score + points >= target && me.total_score + points > lead) return false;

  const total = sum([...deck.values()]);
  const own = new Set(numbers(cards));
  const double = cards.includes('x2') ? 2 : 1;
  let gain = 0;
  for (const [card, n] of deck) {
    const chance = n / total;
    if (isNumber(card)) {
      if (own.has(Number(card))) gain -= chance * points;
      else gain += chance * (Number(card) * double + (own.size === 6 ? 15 : 0) + 1);
    } else if (card === 'x2') gain += chance * sum([...own]);
    else if (card.startsWith('+')) gain += chance * Number(card);
    else if (card === 'SC') gain += chance * points * 0.25;
  }
  return gain > 0;
}

function chooseTarget(view: BotView, seat: number, level: string, rng: Rng): number {
  const card: string = view.game.pending_card;
  const allowed = view.players.filter(
    (p) => p.state === 'active' && (card !== 'SC' || (p.seat !== seat && !p.cards.includes('SC'))),
  );
  if (level === 'leicht') return pick(rng, allowed).seat;
  const others = allowed.filter((p) => p.seat !== seat);
  if (others.length === 0) return seat;
  if (level === 'mittel') return pick(rng, others).seat;

  const me = view.players.find((p) => p.seat === seat);
  const strength = (p: Row) => p.total_score + flip7Points(p.cards);
  if (card === 'SC') return best(others, (p) => -strength(p)).seat;
  if (card === 'FREEZE') return best(others, (p) => strength(p) + p.cards.length * 2).seat;
  // Drei Karten ziehen: gut für eine leere Hand, schlecht für eine volle
  const deck = remaining(view, true);
  if (numbers(me.cards).length <= 1 && bustChance(me.cards, deck) < 0.06) return seat;
  return best(others, (p) => bustChance(p.cards, deck) * 60 + strength(p) * 0.2).seat;
}

export function flip7Moves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  if (game.pending_card) {
    const bot = botAt(view, game.pending_seat);
    if (!bot) return [];
    const target = chooseTarget(view, bot.seat, bot.level, rng);
    return [
      {
        bot: bot.id,
        wait: between(rng, 1500, 2200),
        calls: [{ fn: 'flip7_choose_target', args: { ...turnArgs(game), p_target_seat: target } }],
      },
    ];
  }
  const bot = activeBots(view).find((b) => b.seat === game.turn_seat);
  if (!bot || game.phase !== 'turn') return [];
  const fn = shouldHit(view, bot.player, bot.level, rng) ? 'flip7_hit' : 'flip7_stay';
  return [{ bot: bot.id, wait: between(rng, 1300, 2000), calls: [{ fn, args: turnArgs(game) }] }];
}
