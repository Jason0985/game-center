import {
  activeBots,
  best,
  between,
  type Bot,
  type BotMove,
  type BotView,
  pick,
  type Rng,
  type Row,
} from './bot.ts';

const RANKS = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const rankOf = (card: string) => RANKS.indexOf(card.slice(0, -1));
const suitOf = (card: string) => card.slice(-1);
const beats = (attack: string, card: string, trump: string) =>
  suitOf(card) === suitOf(attack) ? rankOf(card) > rankOf(attack) : suitOf(card) === trump;

interface Pair {
  a: string;
  d: string | null;
}

/** Wie ungern man eine Karte hergibt: hohe ungern, Trümpfe sehr ungern */
const price = (card: string, trump: string) => rankOf(card) + (suitOf(card) === trump ? 11 : 0);

/** Billigste Abwehr aller offenen Karten; null, wenn es nicht reicht */
export function defence(hand: string[], open: string[], trump: string): string[] | null {
  let bestCost = Infinity;
  let result: string[] | null = null;
  const walk = (index: number, used: string[], cost: number) => {
    if (cost >= bestCost) return;
    if (index === open.length) {
      bestCost = cost;
      result = used;
      return;
    }
    for (const card of hand) {
      if (!used.includes(card) && beats(open[index], card, trump)) {
        walk(index + 1, [...used, card], cost + price(card, trump));
      }
    }
  };
  walk(0, [], 0);
  return result;
}

// ---------------------------------------------------------------------------
// Endspiel zu zweit: Ist der Stapel leer, steht fest, was der andere hat. Dann lässt sich der
// Rest des Spiels durchrechnen (Alpha-Beta, 1 = ich gewinne, −1 = ich bin der Durak).
// ---------------------------------------------------------------------------
interface EndState {
  attacker: string[];
  defender: string[];
  table: Pair[];
  limit: number;
  taking: boolean;
  /** Greife ich gerade an? */
  mine: boolean;
}
export type EndMove = { kind: 'attack' | 'defend' | 'take' | 'pass'; card?: string };
const END_NODES = 12_000;

function endMoves(state: EndState, trump: string): EndMove[] {
  const open = state.table.find((p) => !p.d);
  if (open && !state.taking) {
    return [
      ...state.defender
        .filter((card) => beats(open.a, card, trump))
        .sort((x, y) => price(x, trump) - price(y, trump))
        .map((card): EndMove => ({ kind: 'defend', card })),
      { kind: 'take' },
    ];
  }
  const values = new Set(state.table.flatMap((p) => [rankOf(p.a), p.d ? rankOf(p.d) : -1]));
  const room = state.table.length < state.limit && (state.taking || state.defender.length > 0);
  const attacks = room
    ? state.attacker
        .filter((card) => state.table.length === 0 || values.has(rankOf(card)))
        .sort((x, y) => price(x, trump) - price(y, trump))
        .map((card): EndMove => ({ kind: 'attack', card }))
    : [];
  return state.table.length ? [...attacks, { kind: 'pass' }] : attacks;
}

function endApply(state: EndState, move: EndMove): EndState {
  const without = (cards: string[]) => cards.filter((c) => c !== move.card);
  switch (move.kind) {
    case 'attack':
      return {
        ...state,
        attacker: without(state.attacker),
        table: [...state.table, { a: move.card!, d: null }],
      };
    case 'defend': {
      const at = state.table.findIndex((p) => !p.d);
      return {
        ...state,
        defender: without(state.defender),
        table: state.table.map((p, i) => (i === at ? { a: p.a, d: move.card! } : p)),
      };
    }
    case 'take':
      return { ...state, taking: true };
    case 'pass': {
      // Angriff vorbei: Wer aufnimmt, setzt aus, sonst wechselt der Angriff
      if (state.taking) {
        const cards = [
          ...state.defender,
          ...state.table.flatMap((p) => (p.d ? [p.a, p.d] : [p.a])),
        ];
        return {
          ...state,
          defender: cards,
          table: [],
          taking: false,
          limit: Math.min(6, cards.length),
        };
      }
      return {
        attacker: state.defender,
        defender: state.attacker,
        table: [],
        taking: false,
        limit: Math.min(6, state.attacker.length),
        mine: !state.mine,
      };
    }
  }
}

/** Bester Zug im Endspiel oder null, wenn es zu verzweigt ist */
export function solveEnd(start: EndState, trump: string): { move: EndMove; score: number } | null {
  let nodes = 0;
  const memo = new Map<string, number>();
  const keyOf = (s: EndState) =>
    `${[...s.attacker].sort().join()}|${[...s.defender].sort().join()}|${s.table.map((p) => p.a + (p.d ?? '-')).join()}|${s.taking}|${s.mine}|${s.limit}`;

  const value = (state: EndState, alpha: number, beta: number, depth: number): number => {
    if (state.table.length === 0) {
      const a = state.attacker.length === 0;
      const d = state.defender.length === 0;
      if (a && d) return 0;
      // Früher gewinnen, später verlieren
      if (a || d) return (a === state.mine ? 1 : -1) * (1 - depth * 0.001);
    }
    if (nodes++ > END_NODES || depth > 60) throw new Error('zu groß');
    const key = keyOf(state);
    const known = memo.get(key);
    if (known !== undefined) return known;
    const defending = !state.taking && state.table.some((p) => !p.d);
    const max = defending !== state.mine;
    let result = max ? -2 : 2;
    let [lo, hi] = [alpha, beta];
    for (const move of endMoves(state, trump)) {
      const v = value(endApply(state, move), lo, hi, depth + 1);
      if (max ? v > result : v < result) result = v;
      if (max) lo = Math.max(lo, v);
      else hi = Math.min(hi, v);
      if (lo >= hi) return result;
    }
    if (result > alpha && result < beta) memo.set(key, result);
    return result;
  };

  try {
    const defending = !start.taking && start.table.some((p) => !p.d);
    if (defending === start.mine) return null;
    let top: { move: EndMove; score: number } | null = null;
    for (const move of endMoves(start, trump)) {
      const score = value(endApply(start, move), top?.score ?? -2, 2, 1);
      if (!top || score > top.score) top = { move, score };
    }
    return top;
  } catch {
    return null;
  }
}

/** Karten des letzten Gegners: alles, was weder ich habe noch auf dem Tisch oder der Ablage liegt */
function lastHand(
  view: BotView,
  bot: Bot,
  hand: string[],
): { seat: number; cards: string[] } | null {
  const { game } = view;
  const alive = view.players.filter((p) => p.state === 'active' && p.out_rank === null);
  const rival = alive.find((p) => p.seat !== bot.seat);
  if (bot.level !== 'schwer' || game.talon_count > 0 || alive.length !== 2 || !rival) return null;
  if (game.transfer) return null;
  const table = game.table_cards.flatMap((p: Pair) => (p.d ? [p.a, p.d] : [p.a]));
  const known = new Set([...hand, ...table, ...(view.extra ?? [])]);
  const cards = ['S', 'H', 'D', 'C']
    .flatMap((s) => RANKS.map((r) => r + s))
    .filter((c) => !known.has(c));
  return cards.length === rival.hand_count ? { seat: rival.seat, cards } : null;
}

export function durakMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const trump: string = game.trump_suit;
  const table: Pair[] = game.table_cards;
  const open = table.filter((p) => !p.d);
  const late = game.talon_count === 0;
  const move = (bot: Bot, wait: number, fn: string, args: Row = {}): BotMove => ({
    bot: bot.id,
    wait,
    calls: [{ fn, args: { p_game_id: game.id, p_bout: game.turn_no, ...args } }],
  });
  const bots = activeBots(view).filter((b) => b.player.out_rank === null && view.hands[b.seat]);
  const defenderHand = view.players.find((p) => p.seat === game.defender_seat)?.hand_count ?? 0;

  const endgame = (bot: Bot): BotMove | null => {
    const hand: string[] = view.hands[bot.seat].cards;
    const rival = lastHand(view, bot, hand);
    if (!rival) return null;
    const mine = bot.seat !== game.defender_seat;
    const solved = solveEnd(
      {
        attacker: mine ? hand : rival.cards,
        defender: mine ? rival.cards : hand,
        table,
        limit: game.bout_limit,
        taking: game.taking,
        mine,
      },
      trump,
    );
    if (!solved) return null;
    const { kind, card } = solved.move;
    const wait = between(rng, 1300, 2000);
    if (kind === 'attack') return move(bot, wait, 'durak_attack', { p_card: card });
    if (kind === 'take') return move(bot, wait, 'durak_take');
    if (kind === 'pass') return move(bot, wait, 'durak_pass');
    return move(bot, wait, 'durak_defend', { p_index: table.findIndex((p) => !p.d), p_card: card });
  };

  // Eröffnen
  if (table.length === 0) {
    const bot = bots.find((b) => b.seat === game.attacker_seat);
    if (!bot) return [];
    const solved = endgame(bot);
    if (solved) return [solved];
    const hand: string[] = view.hands[bot.seat].cards;
    const card =
      bot.level === 'leicht'
        ? pick(rng, hand)
        : best(hand, (c) => {
            const twins = hand.filter((x) => rankOf(x) === rankOf(c) && suitOf(x) !== trump).length;
            // Paare zuerst: Nachlegen kostet dann nichts Neues
            const pairs = suitOf(c) === trump ? 0 : twins - 1;
            return -price(c, trump) + (defenderHand >= twins ? pairs : 0);
          });
    return [move(bot, between(rng, 1400, 2200), 'durak_attack', { p_card: card })];
  }

  // Verteidigen
  const defender = bots.find((b) => b.seat === game.defender_seat);
  if (defender && !game.taking && open.length) {
    const solved = endgame(defender);
    if (solved) return [solved];
    const { level } = defender;
    const hand: string[] = view.hands[defender.seat].cards;
    const wait = between(rng, 1300, 2100);
    const cards = defence(
      hand,
      open.map((p) => p.a),
      trump,
    );
    const cost = cards ? cards.reduce((acc, c) => acc + price(c, trump), 0) / cards.length : 99;

    if (game.transfer && table.every((p) => !p.d && rankOf(p.a) === rankOf(table[0].a))) {
      const alive = view.players.filter((p) => p.state === 'active' && p.out_rank === null);
      const at = alive.findIndex((p) => p.seat === defender.seat);
      const next = alive[(at + 1) % alive.length];
      const same = hand
        .filter((c) => rankOf(c) === rankOf(table[0].a))
        .sort((x, y) => price(x, trump) - price(y, trump))[0];
      const cheap = same && (suitOf(same) !== trump || level === 'mittel' || cost > 12);
      if (
        cheap &&
        table.length < 6 &&
        next.hand_count >= table.length + 1 &&
        (level !== 'leicht' || rng() < 0.4)
      ) {
        return [move(defender, wait, 'durak_transfer', { p_card: same })];
      }
    }

    // Hohe Trümpfe nicht für einen frühen Angriff verpulvern, dafür lieber aufnehmen
    const early = game.talon_count > 8;
    const tooDear =
      level === 'schwer'
        ? early && cost >= 13 && table.length === 1
        : level === 'mittel'
          ? early && cost >= 18
          : rng() < 0.12;
    if (!cards || tooDear) return [move(defender, wait, 'durak_take')];
    return [
      move(defender, wait, 'durak_defend', {
        p_index: table.findIndex((p) => !p.d),
        p_card: cards[0],
      }),
    ];
  }
  // Der Verteidiger überlegt noch: abwarten, vielleicht kommen neue Werte dazu
  if (!game.taking && open.length) return [];

  // Nachlegen oder fertig
  const values = new Set(table.flatMap((p) => [rankOf(p.a), p.d ? rankOf(p.d) : -1]));
  const room = table.length < game.bout_limit && (game.taking || open.length < defenderHand);
  const passes: BotMove[] = [];
  for (const bot of bots) {
    if (bot.seat === game.defender_seat || game.passed.includes(bot.seat)) continue;
    const solved = endgame(bot);
    if (solved) return [solved];
    const hand: string[] = view.hands[bot.seat].cards;
    const card = hand
      .filter((c) => room && values.has(rankOf(c)))
      .sort((x, y) => price(x, trump) - price(y, trump))[0];
    if (card) {
      const cost = price(card, trump);
      // Trümpfe erst nachlegen, wenn der Stapel leer ist und es nur noch ums Loswerden geht
      const limit =
        bot.level === 'leicht' ? (rng() < 0.5 ? 20 : -1) : bot.level === 'schwer' && late ? 99 : 8;
      if (cost <= limit) {
        return [move(bot, between(rng, 900, 1500), 'durak_attack', { p_card: card })];
      }
    }
    passes.push(move(bot, 1100, 'durak_pass'));
  }
  return passes;
}
