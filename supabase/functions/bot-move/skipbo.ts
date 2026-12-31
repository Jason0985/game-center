import { best, between, type BotMove, botAt, type BotView, type Rng, turnArgs } from './bot.ts';

// Quellen einer Karte: Hand (Platz), Spielstapel, Ablage (Stapel)
interface Step {
  source: 'hand' | 'stock' | 'discard';
  index: number;
  pile: number;
  wild: boolean;
}
interface State {
  /** nächster Wert je Aufbaustapel */
  next: number[];
  hand: string[];
  stock: string | null;
  discards: string[][];
}

const fits = (card: string, next: number) => card === 'SB' || Number(card) === next;
const after = (next: number) => (next === 12 ? 1 : next + 1);
const JOKER_COST = 6;
const MAX_NODES = 6000;

function steps(state: State): Step[] {
  const out: Step[] = [];
  const add = (source: Step['source'], index: number, card: string | null | undefined) => {
    if (!card) return;
    const seen = new Set<number>();
    state.next.forEach((next, pile) => {
      // Gleiche Stapel sind gleichwertig
      if (!fits(card, next) || seen.has(next)) return;
      seen.add(next);
      out.push({ source, index, pile, wild: card === 'SB' });
    });
  };
  add('stock', 0, state.stock);
  state.hand.forEach((card, i) => {
    if (state.hand.indexOf(card) === i) add('hand', i, card);
  });
  state.discards.forEach((pile, i) => add('discard', i, pile.at(-1)));
  return out;
}

function apply(state: State, step: Step): State {
  const next = [...state.next];
  next[step.pile] = after(next[step.pile]);
  return {
    next,
    stock: step.source === 'stock' ? null : state.stock,
    hand: step.source === 'hand' ? state.hand.filter((_, i) => i !== step.index) : state.hand,
    discards:
      step.source === 'discard'
        ? state.discards.map((pile, i) => (i === step.index ? pile.slice(0, -1) : pile))
        : state.discards,
  };
}

/** Günstigster Weg, die oberste Karte des Spielstapels loszuwerden (Joker sind teuer) */
export function pathToStock(start: State, maxDepth: number): Step[] | null {
  let nodes = 0;
  let bestCost = Infinity;
  let bestPath: Step[] | null = null;
  const seen = new Map<string, number>();
  const walk = (state: State, path: Step[], cost: number) => {
    if (cost >= bestCost || nodes++ > MAX_NODES) return;
    const key = `${[...state.next].sort().join()}|${[...state.hand].sort().join()}|${state.discards.map((d) => d.length).join()}`;
    if ((seen.get(key) ?? Infinity) <= cost) return;
    seen.set(key, cost);
    const options = steps(state);
    const stock = options.find((s) => s.source === 'stock');
    if (stock) {
      bestCost = cost;
      bestPath = [...path, stock];
      return;
    }
    if (path.length >= maxDepth) return;
    for (const step of options.sort((a, b) => Number(a.wild) - Number(b.wild))) {
      // Joker aus der Ablage kosten weniger: Dort nützen sie sonst nichts
      const price = step.wild ? (step.source === 'discard' ? 2 : JOKER_COST) : 1;
      walk(apply(state, step), [...path, step], cost + price);
    }
  };
  walk(start, [], 0);
  return bestPath;
}

/** Schritte, die dieser Wert noch vom Wert auf den Aufbaustapeln entfernt ist */
const distance = (next: number[], card: string | null) =>
  !card || card === 'SB' ? 0 : Math.min(...next.map((n) => (Number(card) - n + 12) % 12));

function chooseDiscard(state: State, level: string, rng: Rng): { hand: number; pile: number } {
  const options: { hand: number; pile: number; score: number }[] = [];
  state.hand.forEach((card, hand) => {
    state.discards.forEach((pile, i) => {
      const top = pile.at(-1);
      let score = level === 'schwer' ? 0 : rng() * 4;
      if (card === 'SB') score -= 40;
      const value = Number(card);
      if (!top) score += 5 - state.discards.filter((d) => d.length === 0).length * 0.2;
      else if (top === card) score += 9;
      else if (top !== 'SB' && Number(top) === value + 1) score += 8;
      else if (top !== 'SB' && Number(top) > value) score += 3 - (Number(top) - value) * 0.3;
      // Eine höhere Karte verdeckt eine niedrigere, die früher gebraucht wird
      else score -= 3 + pile.length * 0.5;
      if (level === 'schwer') {
        score += state.hand.filter((c) => c === card).length * 1.2;
        // Behalten, was bald passt; die eigene Stapelkarte führt über kleinere Werte
        score += distance(state.next, card) * 0.2;
        if (state.stock && state.stock !== 'SB') {
          const gap = (Number(state.stock) - value + 12) % 12;
          if (gap >= 1 && gap <= 4) score -= 1.5;
        }
      }
      options.push({ hand, pile: i, score });
    });
  });
  if (level === 'leicht') {
    const plain = options.filter((o) => state.hand[o.hand] !== 'SB');
    return best(plain.length ? plain : options, () => rng());
  }
  return best(options, (o) => o.score);
}

export function skipboMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const bot = botAt(view, game.turn_seat);
  const hand: string[] | undefined = bot && view.hands[bot.seat]?.cards;
  if (!bot || !hand) return [];
  const state: State = {
    next: game.build_piles.map((pile: string[]) => pile.length + 1),
    hand,
    stock: bot.player.stock_top,
    discards: bot.player.discards,
  };
  const wait = between(rng, 950, 1400);
  const play = (step: Step): BotMove[] => [
    {
      bot: bot.id,
      wait,
      calls: [
        {
          fn: 'skipbo_play',
          args: {
            ...turnArgs(game),
            p_source: step.source,
            p_index: step.index,
            p_pile: step.pile,
          },
        },
      ],
    },
  ];

  const path = pathToStock(state, bot.level === 'leicht' ? 1 : bot.level === 'mittel' ? 4 : 12);
  if (path) return play(path[0]);

  // Der Nächste soll seine Stapelkarte nicht los werden
  const order = view.players.filter((p) => p.state === 'active');
  const next = order[(order.findIndex((p) => p.seat === bot.seat) + 1) % order.length];
  const rival = next && next.seat !== bot.seat ? next.stock_top : null;
  const helps = (step: Step) => (after(state.next[step.pile]) === Number(rival) ? 2 : 0);
  const blocks = (step: Step) => (state.next[step.pile] === Number(rival) ? 4 : 0);

  // Hand leer und der Stapel auch: Es bleibt nur, was offen liegt
  if (hand.length === 0) return steps(state).slice(0, 1).flatMap(play);
  const options = steps(state).filter((s) => !s.wild);
  if (bot.level === 'leicht') {
    if (options.length && rng() < 0.75) return play(options[Math.floor(rng() * options.length)]);
  } else if (bot.level === 'mittel') {
    const step = options.find((s) => s.source === 'hand');
    if (step) return play(step);
  } else {
    // Leere Hand bringt fünf neue Karten: lohnt sich fast immer. Die Ablage bleibt liegen, sie
    // ist der Vorrat für den Weg zur Stapelkarte.
    const fromHand = options.filter((step) => step.source === 'hand');
    if (fromHand.length) return play(best(fromHand, (step) => blocks(step) - helps(step)));
    // Nur noch Joker auf der Hand: ausspielen und fünf neue ziehen
    if (hand.every((card) => card === 'SB')) {
      const wild = steps(state).find((s) => s.wild && s.source === 'hand' && !helps(s));
      if (wild) return play(wild);
    }
  }

  const discard = chooseDiscard(state, bot.level, rng);
  return [
    {
      bot: bot.id,
      wait,
      calls: [
        {
          fn: 'skipbo_discard',
          args: { ...turnArgs(game), p_hand_index: discard.hand, p_pile: discard.pile },
        },
      ],
    },
  ];
}
