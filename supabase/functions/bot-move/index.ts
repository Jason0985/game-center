// Computergegner: denkt für die Bots einer Lobby nach und führt ihre Züge aus.
//
// Aufruf (POST, Body { lobby_id }) durch die App, sobald sich am Tisch etwas ändert. Die Funktion
// zieht für alle Bots, bis wieder ein Mensch dran ist, mit Denkpausen, damit man mitkommt.
// Antwort { next }: null = nichts zu tun, sonst nach so vielen ms noch einmal fragen.
//
// Was ein Bot sieht, bestimmt bot_view in der Datenbank (nur seine eigene Hand). Diese Ansicht
// bleibt hier: Die App bekommt sie nicht zu sehen.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { bearerToken, jsonResponse, rejectNonPost } from '../_shared/http.ts';
import { withinLimit } from '../_shared/rate-limit.ts';
import type { BotView } from './bot.ts';
import { planMoves } from './plan.ts';

// So lange zieht ein Aufruf höchstens weiter; danach fragt die App erneut
const MAX_MS = 20_000;
const MAX_CALLS_PER_HOUR = 3000;
const MAX_ATTEMPTS = 4;

type State = (BotView & { errors?: { fn: string; error: string }[] }) | null;

/**
 * Konto aus dem Token. Die Unterschrift hat Supabase schon geprüft (Deploy mit verify_jwt = true),
 * der öffentliche Schlüssel allein hat kein Konto (sub).
 */
function userId(request: Request): string | null {
  try {
    const part = bearerToken(request).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { sub, role } = JSON.parse(atob(part));
    return role === 'authenticated' && typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

Deno.serve(async (request) => {
  const rejected = rejectNonPost(request);
  if (rejected) return rejected;

  const user = userId(request);
  if (!user) return jsonResponse({ error: 'Bitte melde dich an.' }, 401);
  const body = (await request.json().catch(() => null)) as { lobby_id?: unknown } | null;
  const lobbyId = body?.lobby_id;
  if (typeof lobbyId !== 'string' || !/^[0-9a-f-]{36}$/i.test(lobbyId)) {
    return jsonResponse({ error: 'Diese Lobby gibt es nicht.' }, 400);
  }

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
  const call = async (fn: string, args: Record<string, unknown>): Promise<State> => {
    const { data, error } = await db.rpc(fn, args);
    if (error) throw new Error(`${fn}: ${error.message}`);
    return data as State;
  };

  if (!(await withinLimit(db, user, 'bots', MAX_CALLS_PER_HOUR, '1 hour'))) {
    return jsonResponse({ error: 'Die Bots brauchen eine Pause.' }, 429);
  }

  try {
    const started = Date.now();
    let view = await call('bot_view', { p_lobby_id: lobbyId, p_caller: user });
    let attempt = 0;
    for (;;) {
      const moves = view?.game ? planMoves(view, attempt) : [];
      if (!view?.game || moves.length === 0) return jsonResponse({ next: null });

      const { idle } = view;
      const due = moves.filter((move) => move.wait <= idle);
      if (due.length === 0) {
        const pause = Math.min(...moves.map((move) => move.wait)) - idle;
        if (Date.now() - started + pause > MAX_MS) return jsonResponse({ next: pause });
        await sleep(pause + 10);
        // In der Pause kann ein Mensch gezogen haben: neu ansehen, dann entscheiden
        view = await call('bot_view', { p_lobby_id: lobbyId, p_caller: user });
        continue;
      }

      view = await call('bot_act', {
        p_lobby_id: lobbyId,
        p_moves: due.map(({ bot, calls }) => ({ bot, calls })),
      });
      if (!view?.errors?.length) {
        attempt = 0;
        continue;
      }
      console.error('Abgelehnter Zug:', JSON.stringify(view.errors));
      if (++attempt > MAX_ATTEMPTS) return jsonResponse({ next: 5000 });
    }
  } catch (error) {
    console.error('Bots:', error);
    return jsonResponse({ error: 'Die Bots sind gerade nicht erreichbar.' }, 500);
  }
});
