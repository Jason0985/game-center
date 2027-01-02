import { vi } from 'vitest';
import { sessionFetch } from './supabase.client';

describe('sessionFetch', () => {
  const rest = 'https://x.supabase.co/rest/v1/multiplayer_lobbies';
  let network: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    network = vi.fn(async () => new Response('[]'));
    vi.stubGlobal('fetch', network);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('treats a session that cannot be refreshed as a missing connection', async () => {
    const send = sessionFetch('public', async () => ({ error: new Error('refresh failed') }));

    // So schickt supabase-js eine Anfrage ohne gültige Sitzung
    for (const headers of [undefined, { Authorization: 'Bearer public' }]) {
      await expect(send(rest, { headers })).rejects.toThrow('Failed to fetch');
    }
    expect(network).not.toHaveBeenCalled();
  });

  it('sends requests with a session, without any session and to the login', async () => {
    const getSession = vi.fn(async () => ({ error: null }));
    await sessionFetch('public', getSession)(rest, { headers: { Authorization: 'Bearer t' } });
    expect(getSession).not.toHaveBeenCalled();
    await sessionFetch('public', getSession)(rest, { headers: { Authorization: 'Bearer public' } });

    const broken = vi.fn(async () => ({ error: new Error('refresh failed') }));
    await sessionFetch('public', broken)('https://x.supabase.co/auth/v1/token');
    expect(broken).not.toHaveBeenCalled();
    expect(network).toHaveBeenCalledTimes(3);
  });
});
