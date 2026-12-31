import { type BotMove, type BotView, type Rng, seededRng } from './bot.ts';
import { blackjackMoves } from './blackjack.ts';
import { durakMoves } from './durak.ts';
import { flip7Moves } from './flip7.ts';
import { imposterMoves } from './imposter.ts';
import { kniffelMoves } from './kniffel.ts';
import { menschMoves } from './mensch.ts';
import { nimm6Moves } from './nimm6.ts';
import { rouletteMoves } from './roulette.ts';
import { schiffeMoves } from './schiffe.ts';
import { skipboMoves } from './skipbo.ts';
import { skyjoMoves } from './skyjo.ts';
import { unoMoves } from './uno.ts';
import { werwolfMoves } from './werwolf.ts';

const GAMES: Record<string, (view: BotView, rng: Rng) => BotMove[]> = {
  'flip-7': flip7Moves,
  'skip-bo': skipboMoves,
  uno: unoMoves,
  durak: durakMoves,
  blackjack: blackjackMoves,
  roulette: rouletteMoves,
  'nimm-6': nimm6Moves,
  skyjo: skyjoMoves,
  kniffel: kniffelMoves,
  mensch: menschMoves,
  schiffe: schiffeMoves,
  imposter: imposterMoves,
  werwolf: werwolfMoves,
};

/**
 * Was die Bots als Nächstes tun wollen. Derselbe Stand ergibt denselben Plan, damit zwei Handys,
 * die gleichzeitig fragen, nicht zweierlei auslösen. attempt: nach einem abgelehnten Zug neu
 * würfeln, notfalls einfacher denken.
 */
export function planMoves(view: BotView, attempt = 0): BotMove[] {
  const { game } = view;
  const seed = [
    game.id,
    game.waiting_since,
    game.round_no,
    game.phase,
    game.shot_seq,
    attempt,
  ].join('|');
  const calm =
    attempt > 1
      ? {
          ...view,
          bots: Object.fromEntries(Object.keys(view.bots).map((id) => [id, 'leicht' as const])),
        }
      : view;
  return GAMES[view.key]?.(calm, seededRng(seed)) ?? [];
}
