import {
  bidOrder,
  bidsValid,
  confirmBids,
  forbiddenBid,
  ranking,
  reopenLastRound,
  restoreWizard,
  roundCount,
  roundScore,
  scoreRound,
  scoreTable,
  startGame,
  tricksValid,
  WizardState,
} from './wizard.model';

const players = ['Anna', 'Ben', 'Cem', 'Dana'];

describe('wizard model', () => {
  it('plays 60 / players rounds', () => {
    expect([3, 4, 5, 6].map(roundCount)).toEqual([20, 15, 12, 10]);
  });

  it('scores 20 + 10 per trick when right, −10 per trick off when wrong', () => {
    expect(roundScore(0, 0)).toBe(20);
    expect(roundScore(2, 2)).toBe(40);
    expect(roundScore(2, 0)).toBe(-20);
    expect(roundScore(1, 3)).toBe(-20);
  });

  it('lets the dealer bid last and forbids making the bids add up', () => {
    expect(bidOrder(4, 1)).toEqual([2, 3, 0, 1]);
    // 3 Karten, die anderen haben 1 + 0 + 1 = 2 angesagt: Geber (1) darf nicht 1 sagen
    expect(forbiddenBid([1, 0, 0, 1], 1, 3)).toBe(1);
    expect(bidsValid([1, 1, 0, 1], 1, 3)).toBe(false);
    expect(bidsValid([1, 2, 0, 1], 1, 3)).toBe(true);
    // Andere haben schon mehr angesagt als Stiche da sind: Regel trifft den Geber nicht
    expect(forbiddenBid([2, 0, 2, 0], 3, 3)).toBeNull();
  });

  it('needs the tricks to add up to the cards of the round', () => {
    expect(tricksValid([1, 0, 1, 0], 2)).toBe(true);
    expect(tricksValid([1, 1, 1, 0], 2)).toBe(false);
  });

  it('runs rounds, totals and the final ranking', () => {
    let state: WizardState = startGame({ players, firstDealer: 0, rounds: [], current: null });
    // Runde 1 (1 Karte), Geber Anna: Ben 1, Cem 0, Dana 0, Anna 1 → Summe 2 ≠ 1
    state = { ...state, current: { ...state.current!, bids: [1, 1, 0, 0] } };
    state = confirmBids(state);
    expect(state.current?.step).toBe('tricks');
    expect(state.current?.tricks).toEqual([1, 1, 0, 0]);
    state = { ...state, current: { ...state.current!, tricks: [0, 1, 0, 0] } };
    state = scoreRound(state);
    expect(state.rounds).toHaveLength(1);
    expect(scoreTable(state)[0].points).toEqual([-10, 30, 20, 20]);
    expect(ranking(state).map((row) => [row.place, row.name])).toEqual([
      [1, 'Ben'],
      [2, 'Cem'],
      [2, 'Dana'],
      [4, 'Anna'],
    ]);
    // Korrigieren: Runde ist wieder offen, mit den alten Stichen
    const reopened = reopenLastRound(state);
    expect(reopened.rounds).toHaveLength(0);
    expect(reopened.current).toEqual({ step: 'tricks', bids: [1, 1, 0, 0], tricks: [0, 1, 0, 0] });
  });

  it('refuses bids that add up and tricks that do not', () => {
    let state = startGame({ players, firstDealer: 0, rounds: [], current: null });
    state = { ...state, current: { ...state.current!, bids: [1, 0, 0, 0] } };
    expect(confirmBids(state).current?.step).toBe('bid');
  });

  it('ends after the last round', () => {
    let state = startGame({
      players: ['A', 'B', 'C', 'D', 'E', 'F'],
      firstDealer: 0,
      rounds: [],
      current: null,
    });
    for (let r = 1; r <= 10; r++) {
      // Ansagen r + 1 ≠ r Karten, Stiche gehen alle an den Ersten
      const bids = [r, 1, 0, 0, 0, 0];
      state = confirmBids({ ...state, current: { ...state.current!, bids } });
      state = scoreRound({ ...state, current: { ...state.current!, tricks: [r, 0, 0, 0, 0, 0] } });
    }
    expect(state.rounds).toHaveLength(10);
    expect(state.current).toBeNull();
  });

  it('restores only sensible saved data', () => {
    expect(restoreWizard(null).players).toEqual([]);
    const restored = restoreWizard({
      players: ['Anna', ' Ben ', '', 'Cem'],
      firstDealer: 7,
      rounds: [
        { bids: [0, 1, 0], tricks: [0, 1, 0] },
        { bids: [1], tricks: [1] },
      ],
      current: { step: 'bid', bids: [0, 0, 0], tricks: [0, 0, 0] },
    });
    expect(restored.players).toEqual(['Anna', 'Ben', 'Cem']);
    expect(restored.firstDealer).toBe(0);
    expect(restored.rounds).toHaveLength(1);
    expect(restored.current?.step).toBe('bid');
  });
});
