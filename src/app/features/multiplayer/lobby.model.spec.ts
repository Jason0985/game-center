import {
  canStartLobby,
  eveningWinners,
  settingsLabel,
  LobbyMember,
  startBlocker,
} from './lobby.model';

function members(total: number, ready: number): LobbyMember[] {
  return Array.from({ length: total }, (_, index) => ({
    user_id: `user-${index}`,
    ready: index < ready,
    joined_at: '2026-09-30T12:00:00Z',
    name: `User ${index}`,
    profile: null,
  }));
}

describe('lobby start rule', () => {
  it('needs every member to be ready', () => {
    expect(canStartLobby(members(2, 2))).toBe(true);
    expect(canStartLobby(members(4, 4))).toBe(true);
    expect(canStartLobby(members(2, 1))).toBe(false);
    expect(canStartLobby(members(4, 3))).toBe(false);
  });

  it('leaves the player count to the game (startBlocker)', () => {
    expect(canStartLobby(members(1, 1))).toBe(true);
    expect(canStartLobby(members(1, 0))).toBe(false);
    expect(canStartLobby([])).toBe(false);
  });
});

describe('settingsLabel', () => {
  it('shows the target score', () => {
    expect(settingsLabel('flip-7', { targetScore: 200 })).toBe('bis 200 Punkte');
    expect(settingsLabel('flip-7', { targetScore: null })).toBe('Offen');
  });

  it('shows nothing for default settings', () => {
    expect(settingsLabel('skip-bo', {})).toBeNull();
    expect(settingsLabel('skip-bo', { stockSize: 15 })).toBe('15 Karten');
  });

  it('lists the active Uno house rules', () => {
    const off = { stacking: false, sevenZero: false, drawUntilPlayable: false };
    expect(settingsLabel('uno', off)).toBeNull();
    expect(settingsLabel('uno', { ...off, sevenZero: true })).toBe('7-0');
    expect(settingsLabel('uno', { ...off, stacking: true, sevenZero: true })).toBe('Stapeln, 7-0');
  });

  it('shows no start money for Blackjack (account chips)', () => {
    expect(settingsLabel('blackjack', {})).toBeNull();
    expect(settingsLabel('blackjack', { startMoney: 5000 })).toBeNull();
  });

  it('handles lobbies without a game', () => {
    expect(settingsLabel(null, null)).toBeNull();
    expect(settingsLabel('unknown', { targetScore: 200 })).toBeNull();
  });
});

describe('startBlocker', () => {
  it('lets Flip 7 start', () => {
    expect(startBlocker('flip-7', 8)).toBeNull();
  });

  it('needs a known game', () => {
    expect(startBlocker(null, 2)).toBe('Der Host muss noch ein Spiel auswählen.');
    expect(startBlocker('unknown', 2)).toBe('Der Host muss noch ein Spiel auswählen.');
  });

  it('lets Skip-Bo start with up to 6 players', () => {
    expect(startBlocker('skip-bo', 6)).toBeNull();
    expect(startBlocker('skip-bo', 7)).toBe('Skip-Bo geht mit höchstens 6 Spielern.');
  });

  it('lets Uno start with the full lobby', () => {
    expect(startBlocker('uno', 8)).toBeNull();
  });

  it('needs 2 players except for Blackjack, which allows 1 to 5', () => {
    expect(startBlocker('flip-7', 1)).toBe('Flip 7 braucht mindestens 2 Spieler.');
    expect(startBlocker('blackjack', 1)).toBeNull();
    expect(startBlocker('blackjack', 5)).toBeNull();
    expect(startBlocker('blackjack', 6)).toBe('Blackjack geht mit höchstens 5 Spielern.');
  });

  it('never starts Monopoly here (played on richup.io)', () => {
    expect(startBlocker('monopoly', 2)).toBe('Monopoly spielt ihr direkt über den Link oben.');
  });
});

describe('eveningWinners', () => {
  it('picks the members with the most wins, ties included', () => {
    const lobby = { members: members(3, 0), wins: { 'user-0': 2, 'user-2': 2, gone: 5 } };
    expect(eveningWinners(lobby)).toEqual({ names: ['User 0', 'User 2'], wins: 2 });
    expect(eveningWinners({ members: members(2, 0), wins: {} })).toBeNull();
  });
});

describe('Imposter und Werwölfe in der Lobby', () => {
  it('beschreibt die Einstellungen kurz', () => {
    expect(settingsLabel('imposter', {})).toBe('Alles gemischt, mit Tipp, 2 Runden');
    expect(
      settingsLabel('imposter', {
        hints: false,
        showCategory: true,
        imposters: 2,
        rounds: 1,
        category: 'tiere',
      }),
    ).toBe('Tiere, ohne Tipp, 1 Runde, 2 Imposter');
    expect(settingsLabel('werwolf', {})).toBe('Werwölfe auto, Seherin, Hexe, Jäger');
    expect(settingsLabel('werwolf', { wolves: 2, seer: true, witch: false, hunter: false })).toBe(
      '2 Werw., Seherin',
    );
  });

  it('braucht genug Spieler', () => {
    expect(startBlocker('imposter', 2)).toBe('Imposter braucht mindestens 3 Spieler.');
    expect(startBlocker('imposter', 3)).toBeNull();
    expect(startBlocker('werwolf', 3)).toBe('Werwölfe braucht mindestens 4 Spieler.');
    expect(startBlocker('werwolf', 8)).toBeNull();
  });
});
