import {
  activeBots,
  between,
  type BotLevel,
  type BotMove,
  botAt,
  type BotView,
  type Rng,
  type Row,
  turnArgs,
} from './bot.ts';

const worth = (card: string) => {
  const value = card.slice(0, -1);
  return value === 'A' ? 11 : ['K', 'Q', 'J'].includes(value) ? 10 : Number(value);
};

export function total(cards: string[]): { sum: number; soft: boolean } {
  let sum = cards.reduce((acc, card) => acc + worth(card), 0);
  let aces = cards.filter((card) => card[0] === 'A').length;
  while (sum > 21 && aces > 0) {
    sum -= 10;
    aces--;
  }
  return { sum, soft: aces > 0 };
}

export type BlackjackAction = 'hit' | 'stand' | 'double' | 'split';

/** Grundstrategie (Dealer bleibt bei 17 stehen, Verdoppeln nach dem Teilen erlaubt) */
function perfect(cards: string[], dealer: number, pair: boolean, two: boolean): BlackjackAction {
  const { sum, soft } = total(cards);
  if (pair) {
    const value = worth(cards[0]);
    const split =
      value === 11 ||
      value === 8 ||
      ((value === 2 || value === 3 || value === 7) && dealer <= 7) ||
      (value === 4 && (dealer === 5 || dealer === 6)) ||
      (value === 6 && dealer <= 6) ||
      (value === 9 && dealer <= 9 && dealer !== 7);
    if (split) return 'split';
  }
  if (soft) {
    if (sum >= 19) return 'stand';
    if (sum === 18) {
      if (two && dealer >= 3 && dealer <= 6) return 'double';
      return dealer >= 9 ? 'hit' : 'stand';
    }
    const from = sum === 17 ? 3 : sum >= 15 ? 4 : 5;
    return two && dealer >= from && dealer <= 6 ? 'double' : 'hit';
  }
  if (sum >= 17) return 'stand';
  if (sum >= 13) return dealer <= 6 ? 'stand' : 'hit';
  if (sum === 12) return dealer >= 4 && dealer <= 6 ? 'stand' : 'hit';
  if (two && sum === 11) return 'double';
  if (two && sum === 10 && dealer <= 9) return 'double';
  if (two && sum === 9 && dealer >= 3 && dealer <= 6) return 'double';
  return 'hit';
}

export function chooseAction(
  level: BotLevel,
  cards: string[],
  dealerCard: string,
  can: { split: boolean; double: boolean },
  rng: Rng,
): BlackjackAction {
  const { sum, soft } = total(cards);
  const dealer = worth(dealerCard);
  if (level === 'leicht') return sum < between(rng, 13, 18) ? 'hit' : 'stand';
  if (level === 'mittel') {
    if (can.double && !soft && (sum === 10 || sum === 11) && dealer <= 9) return 'double';
    if (soft) return sum < 18 ? 'hit' : 'stand';
    return sum < (dealer >= 7 ? 17 : 13) ? 'hit' : 'stand';
  }
  return perfect(cards, dealer, can.split, can.double);
}

/** Einsatz in runden Beträgen */
export function chooseBet(level: BotLevel, balance: number, rng: Rng): number {
  const share =
    level === 'leicht' ? 0.05 + rng() * 0.3 : level === 'mittel' ? 0.05 + rng() * 0.07 : 0.05;
  const raw = balance * share;
  const step = raw >= 1000 ? 100 : raw >= 100 ? 25 : raw >= 10 ? 5 : 1;
  return Math.min(balance, Math.max(1, Math.round(raw / step) * step));
}

export function blackjackMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  if (game.phase === 'betting') {
    const people = view.players.filter((p) => p.state === 'active' && !view.bots[p.user_id]);
    // Mit dem ersten Einsatz läuft die Uhr für alle: Den setzt ein Mensch, wenn einer kann
    const waiting = people.some((p) => p.balance >= 1) && !people.some((p) => p.bet > 0);
    return activeBots(view)
      .filter((bot) => bot.player.bet === 0)
      .flatMap((bot, i): BotMove[] => {
        // Ohne Chips neu einkaufen, das hält niemanden auf
        if (bot.player.balance < 1) {
          return [{ bot: bot.id, wait: 3500, calls: [{ fn: 'bot_rebuy', args: {} }] }];
        }
        if (waiting) return [];
        return [
          {
            bot: bot.id,
            wait: (people.some((p) => p.bet > 0) ? 500 : 7000) + i * 100,
            calls: [
              {
                fn: 'blackjack_bet',
                args: {
                  p_game_id: game.id,
                  p_round_no: game.round_no,
                  p_amount: chooseBet(bot.level, bot.player.balance, rng),
                },
              },
            ],
          },
        ];
      });
  }

  const bot = botAt(view, game.turn_seat);
  if (game.phase !== 'playing' || !bot) return [];
  const hands: Row[] = view.extra ?? [];
  const own = hands.filter((h) => h.seat === bot.seat);
  const hand = own.find((h) => h.hand_no === game.turn_hand);
  if (!hand) return [];
  const enough = hand.cards.length === 2 && bot.player.balance >= hand.bet;
  const action = chooseAction(
    bot.level,
    hand.cards,
    game.dealer_cards[0],
    {
      double: enough,
      split: enough && own.length === 1 && worth(hand.cards[0]) === worth(hand.cards[1]),
    },
    rng,
  );
  // Direkt nach dem Austeilen fliegen erst alle Karten auf den Tisch
  const dealt = game.last_events.some((e: Row) => e.t === 'deal');
  const wait = between(rng, 1500, 2200) + (dealt ? (hands.length * 2 + 2) * 600 : 0);
  return [
    {
      bot: bot.id,
      wait,
      calls: [{ fn: 'blackjack_play', args: { ...turnArgs(game), p_action: action } }],
    },
  ];
}
