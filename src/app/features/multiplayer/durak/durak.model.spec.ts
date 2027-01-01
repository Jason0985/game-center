import { cardSymbol } from './durak-card';
import { describe, expect, it } from 'vitest';
import { finalTable } from './durak-board';
import {
  activeSeatOf,
  arrangeHand,
  attackProblem,
  helpText,
  takingPrompt,
  beats,
  defenderMove,
  defendProblem,
  describeEvent,
  DurakGame,
  HAND_SPEC,
  handSlot,
  handView,
  moveCard,
  rankPlayers,
  sortHand,
  transferProblem,
  durakRules,
  DURAK_RULES,
  valueOf,
} from './durak.model';

function game(overrides: Partial<DurakGame> = {}): DurakGame {
  return {
    id: 'g',
    status: 'playing',
    seat_count: 3,
    round_no: 1,
    trump_card: '7D',
    trump_suit: 'D',
    talon_count: 10,
    discard_count: 0,
    attacker_seat: 0,
    defender_seat: 1,
    table_cards: [],
    transfer: false,
    bout_limit: 6,
    taking: false,
    passed: [],
    durak_seat: null,
    turn_no: 1,
    last_events: [],
    round_log: [],
    waiting_since: null,
    players: [0, 1, 2].map((seat) => ({
      user_id: `u${seat}`,
      seat,
      state: 'active' as const,
      hand_count: 6,
      out_rank: null,
      name: ['Du', 'Anna', 'Ben'][seat],
    })),
    hand: [],
    turn_seat: 0,
    ...overrides,
  };
}

describe('durak model', () => {
  it('liest Werte wie die Datenbank', () => {
    expect(valueOf('6H')).toBe(6);
    expect(valueOf('10S')).toBe(10);
    expect(valueOf('JC')).toBe(11);
    expect(valueOf('AD')).toBe(14);
  });

  it('schlägt mit höherer Farbe oder Trumpf', () => {
    expect(beats('9H', '10H', 'D')).toBe(true);
    expect(beats('9H', '8H', 'D')).toBe(false);
    expect(beats('AH', '6D', 'D')).toBe(true);
    expect(beats('9H', 'AS', 'D')).toBe(false);
    expect(beats('8D', '7D', 'D')).toBe(false);
    expect(beats('8D', '9D', 'D')).toBe(true);
  });

  it('sortiert nach Farbe oder Wert, Trumpf rechts', () => {
    const hand = ['QD', '6H', 'AS', '7D', '6S', 'KC'];
    expect(sortHand(hand, 'suit', 'D')).toEqual(['6S', 'AS', '6H', 'KC', '7D', 'QD']);
    expect(sortHand(hand, 'rank', 'D')).toEqual(['6S', '6H', 'KC', 'AS', '7D', 'QD']);
  });

  it('behält die eigene Reihenfolge und sortiert neue Karten in ihre Farbe ein', () => {
    const own = ['KH', '6S', '9S', '7D'];
    const drawn = ['6S', '9S', 'KH', '7D', '8S', 'AD', '6D', '9H', '8C'];
    expect(arrangeHand(drawn, 'own', 'D', own)).toEqual(
      // Kreuz ist neu: ans Ende, aber vor die Trümpfe
      ['9H', 'KH', '6S', '8S', '9S', '8C', '6D', '7D', 'AD'],
    );
    expect(arrangeHand(['6S', 'KH'], 'own', 'D', own)).toEqual(['KH', '6S']);
    expect(arrangeHand(drawn, 'own', 'D')).toEqual(sortHand(drawn, 'suit', 'D'));
  });

  it('bleibt bei Farbe und Wert unabhängig von der bisherigen Reihenfolge', () => {
    const hand = ['KH', '6S', '9S'];
    expect(arrangeHand(hand, 'suit', 'D', ['9S', 'KH', '6S'])).toEqual(['6S', '9S', 'KH']);
    expect(arrangeHand(hand, 'rank', 'D', ['KH'])).toEqual(['6S', '9S', 'KH']);
  });

  it('verschiebt Karten in der Hand', () => {
    expect(moveCard(['A', 'B', 'C', 'D'], 'A', 2)).toEqual(['B', 'C', 'A', 'D']);
    expect(moveCard(['A', 'B', 'C'], 'C', 0)).toEqual(['C', 'A', 'B']);
  });

  it('prüft Angriff und Zulegen', () => {
    const empty = game();
    expect(attackProblem(empty, 0, '9H')).toBeNull();
    expect(attackProblem(empty, 2, '9H')).toContain('Angreifer');
    expect(attackProblem(empty, 1, '9H')).toContain('verteidigst');

    const open = game({ table_cards: [{ a: '9H', d: '10H', s: 0 }] });
    expect(attackProblem(open, 2, '10S')).toBeNull();
    expect(attackProblem(open, 2, 'KS')).toContain('Wert');

    const full = game({
      players: game().players.map((p) => (p.seat === 1 ? { ...p, hand_count: 1 } : p)),
      table_cards: [{ a: '9H', d: null, s: 0 }],
    });
    expect(attackProblem(full, 2, '9S')).toContain('nicht mehr Karten');
    expect(attackProblem({ ...full, taking: true }, 2, '9S')).toBeNull();
  });

  it('prüft das Schlagen', () => {
    const g = game({ table_cards: [{ a: '9H', d: null, s: 0 }] });
    expect(defendProblem(g, 1, 0, '10H')).toBeNull();
    expect(defendProblem(g, 1, 0, '8H')).toContain('zu niedrig');
    expect(defendProblem(g, 1, 0, 'AS')).toContain('Trumpf');
    expect(defendProblem(g, 0, 0, '10H')).toContain('angegriffen');
  });

  it('weiß, wer dran ist', () => {
    expect(activeSeatOf(game())).toBe(0);
    expect(activeSeatOf(game({ table_cards: [{ a: '9H', d: null, s: 0 }] }))).toBe(1);
    expect(activeSeatOf(game({ table_cards: [{ a: '9H', d: '10H', s: 0 }] }))).toBeNull();
    expect(
      activeSeatOf(game({ taking: true, table_cards: [{ a: '9H', d: null, s: 0 }] })),
    ).toBeNull();
  });

  it('ordnet den Durak zuletzt', () => {
    const players = game().players.map((p) => ({
      ...p,
      out_rank: p.seat === 0 ? null : p.seat === 1 ? 1 : 2,
    }));
    expect(rankPlayers(players).map((row) => [row.player.seat, row.rank])).toEqual([
      [1, 1],
      [2, 2],
      [0, 3],
    ]);
  });

  it('beschreibt Ereignisse aus meiner Sicht', () => {
    const players = game().players;
    expect(describeEvent({ t: 'defend', seat: 1, card: '10H', on: '9H' }, players, 0)).toBe(
      'Anna schlägt Herz 9 mit Herz 10',
    );
    expect(describeEvent({ t: 'durak', seat: 0 }, players, 0)).toBe('Du bist der Durak!');
    expect(describeEvent({ t: 'take', seat: 0, n: 3 }, players, 0)).toBe('Du nimmst 3 Karten auf');
  });

  it('zeigt am Ende eines Angriffs den Tisch mit der letzten Abwehr', () => {
    const prev = game({
      table_cards: [
        { a: '9H', d: '10H', s: 0 },
        { a: '9S', d: null, s: 2 },
      ],
    });
    const next = game({
      table_cards: [],
      turn_no: 2,
      last_events: [
        { t: 'defend', seat: 1, card: 'JS', on: '9S' },
        { t: 'beaten', seat: 1, n: 4 },
        { t: 'draw', seat: 0 },
      ],
    });
    const shown = finalTable({ ...prev, hand: ['JS', 'AC'] }, next);
    expect(shown.hand).toEqual(['AC']);
    expect(shown.table_cards).toEqual([
      { a: '9H', d: '10H', s: 0 },
      { a: '9S', d: 'JS', s: 2 },
    ]);
    expect(shown.last_events.map((event) => event.t)).toEqual(['defend']);
    expect(shown.turn_no).toBe(1);
  });

  it('nimmt beim Aufnehmen die zuletzt zugelegte Karte mit', () => {
    const prev = game({ taking: true, table_cards: [{ a: '9H', d: null, s: 0 }] });
    const next = game({
      last_events: [
        { t: 'attack', seat: 2, card: '9S' },
        { t: 'take', seat: 1, n: 2 },
      ],
    });
    const shown = finalTable(prev, next);
    expect(shown.table_cards.map((pair) => pair.a)).toEqual(['9H', '9S']);
    expect(shown.taking).toBe(true);
  });

  it('nennt Angreifern den Knopf zum Aufhören', () => {
    const open = game({ table_cards: [{ a: '9H', d: null, s: 0 }] });
    expect(helpText(open, 0)).toContain('„Angriff beenden“');
    expect(helpText(open, 2)).toContain('„Fertig“');
    expect(helpText(game(), 0)).toContain('Zieh');
  });
});

describe('takingPrompt', () => {
  const taking = game({ taking: true, table_cards: [{ a: '7S', d: null, s: 0 }] });

  it('fordert Angreifer und Zuleger auf, solange sie nicht fertig sind', () => {
    expect(takingPrompt(taking, 0)).toEqual({
      title: 'Anna nimmt auf',
      text: 'Leg noch was nach oder beende den Angriff',
    });
    expect(takingPrompt(taking, 2)?.text).toContain('„Fertig“');
    expect(takingPrompt({ ...taking, passed: [0] }, 0)).toBeNull();
    expect(takingPrompt({ ...taking, bout_limit: 1 }, 0)?.text).toBe('Beende jetzt den Angriff');
  });

  it('sagt dem Verteidiger und ohne Aufnehmen nichts', () => {
    expect(takingPrompt(taking, 1)).toBeNull();
    expect(takingPrompt({ ...taking, taking: false }, 0)).toBeNull();
  });
});

describe('cardSymbol', () => {
  it('maps Durak cards to the symbols in the card file', () => {
    expect(cardSymbol('QH')).toBe('heart_queen');
    expect(cardSymbol('AS')).toBe('spade_1');
    expect(cardSymbol('10C')).toBe('club_10');
    expect(cardSymbol('JD')).toBe('diamond_jack');
    expect(cardSymbol(null)).toBe('back');
  });
});

describe('Schieben', () => {
  const attacked = (overrides: Partial<DurakGame> = {}) =>
    game({ transfer: true, table_cards: [{ a: '9H', d: null, s: 0 }], ...overrides });

  it('erlaubt dem Verteidiger den gleichen Wert, solange nichts geschlagen ist', () => {
    expect(transferProblem(attacked(), 1, '9S')).toBeNull();
    expect(transferProblem(attacked(), 1, '10S')).toContain('gleichen Wert');
    expect(transferProblem(attacked(), 0, '9S')).toContain('angegriffen');
    expect(
      transferProblem(attacked({ table_cards: [{ a: '9H', d: 'JH', s: 0 }] }), 1, '9S'),
    ).toContain('geschlagen');
    expect(transferProblem(attacked({ taking: true }), 1, '9S')).toContain('nimmst');
    expect(transferProblem(attacked({ transfer: false }), 1, '9S')).toContain('aus');
  });

  it('braucht genug Karten beim Nächsten', () => {
    const players = game().players.map((player) =>
      player.seat === 2 ? { ...player, hand_count: 1 } : player,
    );
    expect(transferProblem(attacked({ players }), 1, '9S')).toContain('nicht genug');
  });

  it('schiebt oder schlägt, was mit der Karte geht, egal wo sie liegt', () => {
    const attack = attacked();
    const defend = { act: 'defend', index: 0 };
    const transfer = { act: 'transfer' };
    expect(defenderMove(attack, 1, '9S', 0, 0)).toEqual(transfer);
    expect(defenderMove(attack, 1, '9S', null, 0)).toEqual(transfer);
    expect(defenderMove(attack, 1, 'JH', 0, 0)).toEqual(defend);
    expect(defenderMove(attack, 1, 'JH', null, 0)).toEqual(defend);
    // Trumpf mit gleichem Wert kann beides: darauf schlägt, daneben schiebt
    expect(defenderMove(attack, 1, '9D', 0, 0)).toEqual(defend);
    expect(defenderMove(attack, 1, '9D', null, 0)).toEqual(transfer);
    // Ohne Schieben schlägt auch daneben
    expect(defenderMove(attacked({ transfer: false }), 1, '9D', null, 0)).toEqual(defend);
  });

  it('nimmt daneben die einzige Karte, die sticht, und sagt sonst, warum nichts geht', () => {
    const two = attacked({
      table_cards: [
        { a: '9H', d: null, s: 0 },
        { a: '9S', d: null, s: 0 },
      ],
    });
    expect(defenderMove(two, 1, 'JS', null, 0)).toEqual({ act: 'defend', index: 1 });
    expect(defenderMove(two, 1, 'JS', 0, 0)).toMatchObject({ act: null });
    expect(defenderMove(attacked(), 1, '8H', 0, 0)).toMatchObject({
      problem: 'Die Karte ist zu niedrig.',
    });
    const players = game().players.map((player) =>
      player.seat === 2 ? { ...player, hand_count: 1 } : player,
    );
    expect(defenderMove(attacked({ players }), 1, '9S', 0, 0)).toMatchObject({
      problem: 'Der Nächste hat nicht genug Karten zum Verteidigen.',
    });
    const beaten = attacked({ table_cards: [{ a: '9H', d: 'JH', s: 0 }] });
    expect(defenderMove(beaten, 1, 'AS', null, null)).toMatchObject({
      problem: 'Gerade gibt es nichts zu schlagen.',
    });
  });

  it('beschreibt das Schieben und zeigt die Regel nur, wenn sie an ist', () => {
    const players = game().players;
    expect(describeEvent({ t: 'transfer', seat: 1, card: '9S', to: 2 }, players, 0)).toBe(
      'Anna schiebt mit Pik 9 weiter an Ben',
    );
    expect(durakRules(false)).toBe(DURAK_RULES);
    expect(durakRules(true)).toHaveLength(DURAK_RULES.length + 1);
  });
});

describe('handView', () => {
  const ranks = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const deck = ['S', 'C', 'D', 'H'].flatMap((suit) => ranks.map((rank) => rank + suit));
  const { w, h } = HAND_SPEC.phone;

  it('zeigt wenige Karten im Bogen', () => {
    const view = handView(deck.slice(0, 6), 'phone', 'suit', 350);
    expect(view.starts).toEqual([0]);
    expect(view.h).toBe(h);
    expect(view.places[0].deg).toBeLessThan(0);
    expect(view.places[5].deg).toBeGreaterThan(0);
    expect(handView([], 'phone', 'suit', 350).places).toEqual([]);
  });

  it('legt viele Karten in Reihen und lässt jede lesbar', () => {
    for (const width of [320, 350, 390]) {
      for (let count = 1; count <= deck.length; count++) {
        const view = handView(deck.slice(0, count), 'phone', 'suit', width);
        expect(view.places).toHaveLength(count);
        expect(view.w).toBeLessThanOrEqual(Math.max(width, HAND_SPEC.phone.max));
        view.places.forEach((place, i) => {
          if (view.starts.includes(i)) return;
          expect(place.x - view.places[i - 1].x).toBeGreaterThanOrEqual(w * 0.42 - 0.001);
        });
      }
    }
  });

  it('bricht möglichst zwischen zwei Farben um', () => {
    const hand = [...deck.slice(0, 8), ...deck.slice(9, 15)];
    expect(handView(hand, 'phone', 'suit', 350).starts).toEqual([0, 8]);
    expect(handView(hand, 'phone', 'own', 350).starts).toEqual([0, 7]);
  });

  it('findet die Einfügestelle in der Reihe unter dem Finger', () => {
    const one = handView(['6S', '7S', '8S'], 'phone', 'own', 350);
    expect(handSlot(one, 0, 0, 40, w).index).toBe(0);
    expect(handSlot(one, 0, one.w, 40, w).index).toBe(2);
    const two = handView(deck.slice(0, 16), 'phone', 'own', 350);
    expect(two.starts).toEqual([0, 8]);
    expect(handSlot(two, 15, 999, 5, w).index).toBe(8);
    expect(handSlot(two, 15, 0, two.h, w).index).toBe(8);
    expect(handSlot(two, 0, 999, two.h, w).index).toBe(15);
  });
});
