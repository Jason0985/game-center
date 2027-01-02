import { describeSupabaseError, isAppFault, isConnectionError } from './supabase-errors';

describe('supabase-errors', () => {
  // So heißt „Netz weg“ in Safari, Chrome und Firefox
  const offline = [
    'TypeError: Load failed',
    'TypeError: Failed to fetch',
    'TypeError: NetworkError when attempting to fetch resource.',
    'TypeError: The network connection was lost.',
  ];

  it('recognises a missing connection in every browser', () => {
    for (const message of offline) {
      expect(isConnectionError(message)).toBe(true);
      expect(describeSupabaseError({ code: '', message })).toContain('Keine Verbindung');
    }
    expect(isConnectionError('permission denied for table multiplayer_lobbies')).toBe(false);
    expect(isConnectionError(undefined)).toBe(false);
  });

  it('only keeps faults of the app for the error list', () => {
    const denied = { code: '42501', message: 'permission denied for function leave_lobby' };
    expect(isAppFault(denied, false)).toBe(false);
    expect(isAppFault(denied, true)).toBe(true);

    for (const message of offline) expect(isAppFault({ code: '', message }, true)).toBe(false);
    expect(isAppFault({ code: 'P0001', message: 'Du bist nicht am Zug.' }, true)).toBe(false);
    expect(isAppFault({ code: '42703', message: 'column does not exist' }, false)).toBe(true);
  });
});
