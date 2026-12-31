import {
  activeBots,
  best,
  between,
  type BotLevel,
  type BotMove,
  botAt,
  type BotView,
  pick,
  type Rng,
  shuffle,
  sum,
  turnArgs,
} from './bot.ts';

export const bulls = (card: number): number =>
  card === 55 ? 7 : card % 11 === 0 ? 5 : card % 10 === 0 ? 3 : card % 5 === 0 ? 2 : 1;
const rowBulls = (row: number[]) => sum(row.map(bulls));
const PLAYOUTS = 120;

const cheapest = (rows: number[][]) =>
  best(
    rows.map((_, i) => i),
    (i) => -rowBulls(rows[i]),
  );

/** Reihe, an die die Karte kommt; -1: kleiner als alle */
function rowFor(rows: number[][], card: number): number {
  let found = -1;
  rows.forEach((row, i) => {
    const end = row[row.length - 1];
    if (end < card && (found < 0 || end > rows[found][rows[found].length - 1])) found = i;
  });
  return found;
}

/** Legt alle Karten einer Runde an; Rückgabe: Hornochsen des Spielers 0 */
function playTurn(rows: number[][], played: { who: number; card: number }[]): number {
  let mine = 0;
  for (const { who, card } of played.sort((a, b) => a.card - b.card)) {
    let row = rowFor(rows, card);
    if (row >= 0 && rows[row].length < 5) {
      rows[row].push(card);
      continue;
    }
    if (row < 0) row = cheapest(rows);
    if (who === 0) mine += rowBulls(rows[row]);
    rows[row] = [card];
  }
  return mine;
}

/** Karte mit dem kleinsten Abstand zu einer Reihe, die noch Platz hat */
function closest(rows: number[][], hand: number[]): number {
  return best(hand, (card) => {
    const row = rowFor(rows, card);
    if (row < 0) return -20 - rowBulls(rows[cheapest(rows)]) * 3;
    const gap = card - rows[row][rows[row].length - 1];
    return rows[row].length >= 5 ? -60 - rowBulls(rows[row]) : -gap - rows[row].length * 3;
  });
}

/** Spielt die Runde oft mit zufälligen Gegnern zu Ende und nimmt die günstigste Karte */
function simulate(
  rows: number[][],
  hand: number[],
  rivals: number,
  seen: number[],
  rng: Rng,
): number {
  const known = new Set([...rows.flat(), ...hand, ...seen]);
  const unknown = Array.from({ length: 104 }, (_, i) => i + 1).filter((c) => !known.has(c));
  const cost = new Map(hand.map((card) => [card, 0]));
  for (let run = 0; run < PLAYOUTS; run++) {
    const deck = shuffle(rng, unknown);
    for (const first of hand) {
      const table = rows.map((row) => [...row]);
      const mine = shuffle(
        rng,
        hand.filter((c) => c !== first),
      );
      mine.unshift(first);
      let total = 0;
      // Weiter als vier Runden vorauszudenken bringt nur noch Rauschen
      for (let turn = 0; turn < Math.min(mine.length, 4); turn++) {
        const played = [{ who: 0, card: mine[turn] }];
        for (let r = 0; r < rivals; r++) {
          played.push({ who: r + 1, card: deck[(turn * rivals + r) % deck.length] });
        }
        total += playTurn(table, played) * (turn === 0 ? 1 : 0.7);
      }
      cost.set(first, (cost.get(first) ?? 0) + total);
    }
  }
  return best(hand, (card) => -(cost.get(card) ?? 0));
}

export function chooseCard(
  level: BotLevel,
  rows: number[][],
  hand: number[],
  rivals: number,
  seen: number[],
  rng: Rng,
): number {
  if (level === 'leicht') return pick(rng, hand);
  return level === 'mittel' ? closest(rows, hand) : simulate(rows, hand, rivals, seen, rng);
}

export function nimm6Moves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const rows: number[][] = game.card_rows;
  if (game.phase === 'take') {
    const bot = botAt(view, game.take_seat);
    if (!bot) return [];
    const row =
      bot.level === 'leicht' && rng() < 0.4 ? Math.floor(rng() * rows.length) : cheapest(rows);
    return [
      {
        bot: bot.id,
        wait: game.replay_ms + between(rng, 1400, 2000),
        calls: [{ fn: 'nimm6_take_row', args: { ...turnArgs(game), p_row: row } }],
      },
    ];
  }
  if (game.phase !== 'choose') return [];
  const rivals = view.players.filter((p) => p.state === 'active').length - 1;
  // Schon gespielte Karten hat jeder gesehen
  const seen = (game.round_log as { card?: number }[]).flatMap((e) => (e.card ? [e.card] : []));
  // Wählen darf jeder sofort, gewartet wird nur auf den Menschen
  return activeBots(view)
    .filter((bot) => !bot.player.ready && view.hands[bot.seat]?.cards.length)
    .map((bot) => ({
      bot: bot.id,
      wait: 700,
      calls: [
        {
          fn: 'nimm6_choose',
          args: {
            ...turnArgs(game),
            p_card: chooseCard(bot.level, rows, view.hands[bot.seat].cards, rivals, seen, rng),
          },
        },
      ],
    }));
}
