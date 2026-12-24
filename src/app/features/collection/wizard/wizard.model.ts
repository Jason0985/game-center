// Wizard-Spielblock: Ansagen und Stiche je Runde, Punkte nach den Wizard-Regeln.
// Runde r hat r Karten; es gibt 60 / Spieler Runden. Der Geber sagt als Letzter an und darf
// nicht so ansagen, dass die Summe aller Ansagen genau die Zahl der Stiche ergibt.

export const WIZARD_MIN_PLAYERS = 3;
export const WIZARD_MAX_PLAYERS = 6;
export const WIZARD_NAME_MAX = 16;

export interface WizardRound {
  bids: number[];
  tricks: number[];
}

export interface WizardState {
  players: string[];
  // Geber der ersten Runde (Index in players); danach reihum
  firstDealer: number;
  // Fertig gewertete Runden
  rounds: WizardRound[];
  // Laufende Runde: erst Ansagen, dann Stiche; null vor dem Start und nach der letzten Runde
  current: { step: 'bid' | 'tricks'; bids: number[]; tricks: number[] } | null;
}

export const EMPTY_WIZARD: WizardState = {
  players: [],
  firstDealer: 0,
  rounds: [],
  current: null,
};

/** Anzahl Runden: alle 60 Karten verteilt (3 Spieler 20, 4: 15, 5: 12, 6: 10). */
export function roundCount(players: number): number {
  return players > 0 ? Math.floor(60 / players) : 0;
}

export function dealerOf(state: WizardState, roundIndex: number): number {
  const n = state.players.length;
  return n ? (state.firstDealer + roundIndex) % n : 0;
}

/** Reihenfolge der Ansagen: links vom Geber beginnend, der Geber zuletzt. */
export function bidOrder(players: number, dealer: number): number[] {
  return Array.from({ length: players }, (_, i) => (dealer + 1 + i) % players);
}

/** Ansage, die der Geber nicht machen darf (null, wenn ihn die Regel nicht trifft). */
export function forbiddenBid(bids: number[], dealer: number, cards: number): number | null {
  const others = bids.reduce((sum, bid, i) => (i === dealer ? sum : sum + bid), 0);
  const value = cards - others;
  return value >= 0 && value <= cards ? value : null;
}

export function bidsValid(bids: number[], dealer: number, cards: number): boolean {
  return bids.reduce((sum, bid) => sum + bid, 0) !== cards && bids[dealer] !== undefined;
}

export function tricksValid(tricks: number[], cards: number): boolean {
  return tricks.reduce((sum, value) => sum + value, 0) === cards;
}

/** Punkte einer Runde: richtig = 20 + 10 je Stich, falsch = −10 je Stich daneben. */
export function roundScore(bid: number, tricks: number): number {
  return bid === tricks ? 20 + 10 * bid : -10 * Math.abs(bid - tricks);
}

/** Je Runde und Spieler: Punkte der Runde und Stand danach. */
export function scoreTable(state: WizardState): { points: number[]; totals: number[] }[] {
  const totals = state.players.map(() => 0);
  return state.rounds.map((round) => {
    const points = state.players.map((_, i) => roundScore(round.bids[i], round.tricks[i]));
    points.forEach((value, i) => (totals[i] += value));
    return { points, totals: [...totals] };
  });
}

export function totalsOf(state: WizardState): number[] {
  return scoreTable(state).at(-1)?.totals ?? state.players.map(() => 0);
}

/** Endstand: Platz (gleiche Punkte = gleicher Platz), Name, Punkte. */
export function ranking(state: WizardState): { place: number; name: string; total: number }[] {
  const totals = totalsOf(state);
  const rows = state.players
    .map((name, i) => ({ name, total: totals[i] }))
    .sort((a, b) => b.total - a.total);
  return rows.map((row) => ({
    ...row,
    place: rows.findIndex((other) => other.total === row.total) + 1,
  }));
}

export function startGame(state: WizardState): WizardState {
  const n = state.players.length;
  return {
    ...state,
    rounds: [],
    current: { step: 'bid', bids: Array(n).fill(0), tricks: Array(n).fill(0) },
  };
}

/** Ansagen fertig: Stiche starten mit den Ansagen, meist ändert man nur, wer danebenlag. */
export function confirmBids(state: WizardState): WizardState {
  const current = state.current;
  if (!current || current.step !== 'bid') return state;
  const cards = state.rounds.length + 1;
  if (!bidsValid(current.bids, dealerOf(state, state.rounds.length), cards)) return state;
  return { ...state, current: { ...current, step: 'tricks', tricks: [...current.bids] } };
}

export function scoreRound(state: WizardState): WizardState {
  const current = state.current;
  if (!current || current.step !== 'tricks') return state;
  if (!tricksValid(current.tricks, state.rounds.length + 1)) return state;
  const rounds = [...state.rounds, { bids: current.bids, tricks: current.tricks }];
  const n = state.players.length;
  const done = rounds.length >= roundCount(n);
  return {
    ...state,
    rounds,
    current: done ? null : { step: 'bid', bids: Array(n).fill(0), tricks: Array(n).fill(0) },
  };
}

/** Letzte gewertete Runde wieder öffnen (Stiche korrigieren). */
export function reopenLastRound(state: WizardState): WizardState {
  const last = state.rounds.at(-1);
  if (!last) return state;
  return {
    ...state,
    rounds: state.rounds.slice(0, -1),
    current: { step: 'tricks', bids: [...last.bids], tricks: [...last.tricks] },
  };
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 20;
}

/** Gespeicherten Stand prüfen; Unbrauchbares wird zum leeren Block. */
export function restoreWizard(raw: unknown): WizardState {
  if (!raw || typeof raw !== 'object') return EMPTY_WIZARD;
  const value = raw as Partial<WizardState>;
  const players = Array.isArray(value.players)
    ? value.players
        .filter((name): name is string => typeof name === 'string' && !!name.trim())
        .map((name) => name.trim().slice(0, WIZARD_NAME_MAX))
        .slice(0, WIZARD_MAX_PLAYERS)
    : [];
  const n = players.length;
  const list = (items: unknown): items is number[] =>
    Array.isArray(items) && items.length === n && items.every(isCount);
  const rounds = (Array.isArray(value.rounds) ? value.rounds : [])
    .filter((round): round is WizardRound => !!round && list(round.bids) && list(round.tricks))
    .slice(0, roundCount(n));
  const current = value.current;
  const validCurrent =
    !!current &&
    (current.step === 'bid' || current.step === 'tricks') &&
    list(current.bids) &&
    list(current.tricks) &&
    rounds.length < roundCount(n);
  const firstDealer =
    Number.isInteger(value.firstDealer) && (value.firstDealer as number) < n
      ? (value.firstDealer as number)
      : 0;
  return {
    players,
    firstDealer: firstDealer >= 0 ? firstDealer : 0,
    rounds,
    current: validCurrent
      ? { step: current.step, bids: current.bids, tricks: current.tricks }
      : null,
  };
}
