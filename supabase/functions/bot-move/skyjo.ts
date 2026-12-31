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
  shuffle,
  turnArgs,
} from './bot.ts';

type Cell = number | null;
const AVERAGE = 5.07;
const VALUES = Array.from({ length: 15 }, (_, i) => i - 2);
const COPIES = VALUES.map((v) => (v === -2 ? 5 : v === 0 ? 15 : 10));

/** Erwarteter Wert der Auslage; volle Dreier-Spalten fallen weg, Paare sind ein Anfang */
export function boardValue(cards: Cell[], cleared: boolean[], columns: boolean): number {
  let total = 0;
  for (let c = 0; c < 4; c++) {
    if (cleared[c]) continue;
    const column = [cards[c], cards[c + 4], cards[c + 8]];
    const known = column.filter((v): v is number => v !== null);
    if (columns && known.length === 3 && known.every((v) => v === known[0])) continue;
    total += known.reduce((a, b) => a + b, 0) + (3 - known.length) * AVERAGE;
    if (!columns) continue;
    const pair = known.length >= 2 && new Set(known).size < known.length;
    if (pair) {
      const twin = known.find((v, i) => known.indexOf(v) !== i)!;
      // Ein Paar hoher Karten ist nur halb so schlimm: Die dritte räumt alles weg
      if (twin > 0) total -= twin * 0.35;
    }
  }
  return total;
}

const withCard = (cards: Cell[], cell: number, value: number): Cell[] =>
  cards.map((v, i) => (i === cell ? value : v));

export function skyjoMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const act = (bot: { id: string }, wait: number, fn: string, args: Row = {}): BotMove => ({
    bot: bot.id,
    wait,
    calls: [{ fn, args: { ...turnArgs(game), ...args } }],
  });

  if (game.phase === 'reveal') {
    return activeBots(view)
      .filter((bot) => bot.player.flips < 2)
      .map((bot) => {
        const hidden = bot.player.cards.flatMap((v: Cell, k: number) => (v === null ? [k] : []));
        return act(bot, 600, 'skyjo_flip', { p_cell: pick(rng, hidden) });
      });
  }
  const bot = botAt(view, game.turn_seat);
  if (game.phase !== 'turn' || !bot) return [];
  const { level } = bot;
  const cards: Cell[] = bot.player.cards;
  const cleared: boolean[] = bot.player.cleared;
  const cells = cards.map((_, i) => i).filter((i) => !cleared[i % 4]);
  const hidden = cells.filter((i) => cards[i] === null);
  const value = (board: Cell[]) =>
    boardValue(board, cleared, game.clear_columns && level !== 'leicht');
  const before = value(cards);

  // Beendet dieser Zug die Runde? Dann nur, wenn ich vorn liege (sonst zählt es doppelt)
  const rivals = view.players
    .filter((p) => p.state === 'active' && p.seat !== bot.seat)
    .map((p) => boardValue(p.cards, p.cleared, game.clear_columns));
  const risky = (board: Cell[], cell: number) => {
    if (level === 'leicht' || game.ender_seat !== null) return 0;
    if (hidden.length !== 1 || cell !== hidden[0]) return 0;
    const mine = value(board);
    const lead = Math.min(...rivals) - mine;
    if (level === 'mittel') return lead > 0 ? 0 : 4;
    return lead > 3 ? -4 : lead > 0 ? 1 : Math.max(4, mine * (game.double_ender ? 0.8 : 0.3));
  };
  /** Bester Tausch für diese Karte: Gewinn gegenüber jetzt */
  const swap = (card: number) => {
    const gain = (cell: number) => {
      const board = withCard(cards, cell, card);
      return before - value(board) - risky(board, cell);
    };
    const cell = best(shuffle(rng, cells), gain);
    return { cell, gain: gain(cell) };
  };
  const flipGain = () => {
    if (hidden.length === 0) return -99;
    // Aufdecken bringt Übersicht und die Runde voran
    return 0.3 - risky(withCard(cards, hidden[0], AVERAGE), hidden[0]);
  };

  if (game.step === 'draw') {
    const top: number | undefined = game.discard.at(-1);
    const wait = between(rng, 1100, 1700);
    let source = 'pile';
    if (top !== undefined) {
      if (level === 'leicht') {
        if (top <= 3) source = 'discard';
      } else {
        const open = swap(top).gain;
        const total = COPIES.reduce((a, b) => a + b, 0);
        const pile = VALUES.reduce(
          (acc, v, i) => acc + (COPIES[i] / total) * Math.max(swap(v).gain, flipGain()),
          0,
        );
        if (open > pile - (level === 'mittel' ? 1 : 0)) source = 'discard';
      }
    }
    return [act(bot, wait, 'skyjo_draw', { p_source: source })];
  }

  const wait = between(rng, 1000, 1500);
  if (game.step === 'place') {
    const drawn: number = game.drawn;
    const mustPlace = game.drawn_from === 'discard';
    if (level === 'leicht') {
      const open = cells.filter((i) => (cards[i] ?? -9) > drawn);
      if (mustPlace || drawn <= 4) {
        const cell = open.length
          ? best(open, (i) => cards[i] ?? 0)
          : pick(rng, hidden.length ? hidden : cells);
        return [act(bot, wait, 'skyjo_swap', { p_cell: cell })];
      }
      return [act(bot, wait, 'skyjo_discard')];
    }
    const { cell, gain } = swap(drawn);
    if (mustPlace || gain >= flipGain()) return [act(bot, wait, 'skyjo_swap', { p_cell: cell })];
    return [act(bot, wait, 'skyjo_discard')];
  }
  if (game.step === 'flip' && hidden.length) {
    // Lieber dort aufdecken, wo schon zwei gleiche liegen
    const cell =
      level === 'schwer'
        ? best(shuffle(rng, hidden), (i) => {
            const others = [0, 4, 8].map((r) => (i % 4) + r).filter((k) => k !== i);
            return cards[others[0]] !== null && cards[others[0]] === cards[others[1]] ? 1 : 0;
          })
        : pick(rng, hidden);
    return [act(bot, wait, 'skyjo_flip', { p_cell: cell })];
  }
  return [];
}
