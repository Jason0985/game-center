import {
  activeBots,
  type BotLevel,
  type BotMove,
  type BotView,
  pick,
  type Rng,
  shuffle,
} from './bot.ts';
import { chooseBet } from './blackjack.ts';

const EVEN_MONEY = ['red', 'black', 'even', 'odd', 'low', 'high'];

/** Roulette gewinnt keiner auf Dauer, aber jeder verliert anders: vorsichtig, bunt oder wild */
export function chooseBets(level: BotLevel, balance: number, rng: Rng): Record<string, number> {
  const bets: Record<string, number> = {};
  let left = balance;
  const put = (key: string, amount: number) => {
    const chips = Math.min(left, Math.max(1, Math.round(amount)));
    if (chips < 1) return;
    bets[key] = (bets[key] ?? 0) + chips;
    left -= chips;
  };
  const stake = chooseBet(level, balance, rng);
  if (level === 'schwer') {
    put(pick(rng, EVEN_MONEY), stake);
    if (rng() < 0.3) put(`doz:${1 + Math.floor(rng() * 3)}`, stake / 2);
  } else if (level === 'mittel') {
    put(pick(rng, EVEN_MONEY), stake * 0.6);
    put(`${pick(rng, ['doz', 'col'])}:${1 + Math.floor(rng() * 3)}`, stake * 0.4);
    if (rng() < 0.5) put(`n:${Math.floor(rng() * 37)}`, stake * 0.1);
  } else {
    // Glückszahlen!
    const numbers = shuffle(
      rng,
      Array.from({ length: 37 }, (_, i) => i),
    ).slice(0, 2 + Math.floor(rng() * 4));
    for (const n of numbers) put(`n:${n}`, stake / numbers.length);
    if (rng() < 0.4) put(pick(rng, EVEN_MONEY), stake / 2);
  }
  return bets;
}

export function rouletteMoves(view: BotView, rng: Rng): BotMove[] {
  const { game } = view;
  const people = view.players.filter((p) => p.state === 'active' && !view.bots[p.user_id]);
  const ready = people.some((p) => p.ready);
  // Kann kein Mensch mehr setzen, drehen die Bots allein weiter – nach der Kugel
  const alone = !people.some((p) => p.balance >= 1);
  return activeBots(view)
    .filter((bot) => !bot.player.ready)
    .map((bot) =>
      bot.player.balance < 1
        ? { bot: bot.id, wait: 10_000, calls: [{ fn: 'bot_rebuy', args: {} }] }
        : {
            bot: bot.id,
            wait: ready ? 500 : alone ? 14_000 : 3000,
            calls: [
              {
                fn: 'roulette_ready',
                args: {
                  p_game_id: game.id,
                  p_round_no: game.round_no,
                  p_bets: chooseBets(bot.level, bot.player.balance, rng),
                },
              },
            ],
          },
    );
}
