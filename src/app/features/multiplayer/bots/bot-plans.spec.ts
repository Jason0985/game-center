import { type BotLevel, type BotView } from '../../../../../supabase/functions/bot-move/bot.ts';
import { planMoves } from '../../../../../supabase/functions/bot-move/plan.ts';

// Stichproben für die Edge Function bot-move: regelkonform, wiederholbar, nur wenn dran
const LEVELS: BotLevel[] = ['leicht', 'mittel', 'schwer'];

function view(key: string, level: BotLevel, game: object, hand: object, extra = {}): BotView {
  return {
    key,
    idle: 0,
    game: { id: 'g', waiting_since: 't1', phase: 'playing', round_no: 1, settings: {}, ...game },
    players: [
      { user_id: 'mensch', seat: 0, state: 'active', hand_count: 5, score: 0, ...extra },
      { user_id: 'bot', seat: 1, state: 'active', hand_count: 5, score: 0, ...extra },
    ],
    bots: { bot: level },
    hands: { 1: hand },
    own: {},
    extra: {},
  };
}

describe('Züge der Bots', () => {
  for (const level of LEVELS) {
    describe(level, () => {
      const uno = (cards: string[], game = {}) =>
        view(
          'uno',
          level,
          { turn_seat: 1, direction: 1, color: 'R', discard_top: ['R5'], pending_draw: 0, ...game },
          { cards, drawn: null },
        );

      it('legt bei Uno nur, was passt', () => {
        const [move] = planMoves(uno(['B1', 'G7', 'R3', 'Y9']));
        expect(move.bot).toBe('bot');
        const play = move.calls.find((call) => call.fn === 'uno_play');
        expect(play?.args['p_card']).toBe('R3');
      });

      it('zieht bei Uno, wenn nichts passt', () => {
        expect(planMoves(uno(['B1', 'G7', 'Y9']))[0].calls[0].fn).toBe('uno_draw');
      });

      it('wartet, solange ein anderer dran ist', () => {
        expect(planMoves(uno(['R3'], { turn_seat: 0 }))).toEqual([]);
      });

      it('entscheidet beim selben Stand immer gleich', () => {
        const state = uno(['R1', 'R2', 'B5', 'W', 'RS', 'R+2']);
        expect(planMoves(state)).toEqual(planMoves(structuredClone(state)));
      });
    });
  }

  it('kennt nur Spiele mit Bots', () => {
    expect(planMoves(view('monopoly', 'mittel', {}, {}))).toEqual([]);
  });
});
