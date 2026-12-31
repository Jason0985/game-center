import { effect, Signal } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { watchTables } from '../realtime-watch';

// Bots ziehen nicht von selbst: Ein Handy am Tisch ruft nach jeder Änderung die Edge Function
// bot-move auf. Die zieht für alle Bots, bis wieder ein Mensch dran ist, mit Denkpausen.
// Normalerweise macht das der Host. Ist sein Handy gesperrt, springen die anderen ein.
// Doppelte Aufrufe schaden nicht: Einen schon gemachten Zug nimmt die Datenbank kein zweites Mal.

/** So lange darf nichts passieren, bis ein anderes Handy als das des Hosts nachfragt */
const FALLBACK_MS = 9000;
/** Danach bleibt es eine Weile dabei, sonst ginge jeder Bot-Zug so langsam */
const LEAD_MS = 120_000;
const RETRY_MS = [2000, 5000, 15_000];

const TICK_TABLES: Record<string, string> = {
  'flip-7': 'flip7_game_ticks',
  'skip-bo': 'skipbo_games',
};

interface BotAnswer {
  next: number | null;
}

export function driveBots(lobbyId: string, gameKey: string, isHost: boolean): () => void {
  let stopped = false;
  let calling = false;
  // Änderungen seit dem letzten Aufruf: zählen, damit keine zwischendurch verloren geht
  let changes = 0;
  let failures = 0;
  let leadUntil = isHost ? Infinity : 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const later = (ms: number): void => {
    clearTimeout(timer);
    timer = setTimeout(() => void ask(), ms);
  };

  const changed = (): void => {
    changes++;
    if (calling) return;
    // Versetzt, damit nicht alle anderen gleichzeitig einspringen
    later(Date.now() < leadUntil ? 0 : FALLBACK_MS + Math.random() * 3000);
  };

  async function ask(): Promise<void> {
    if (stopped || calling) return;
    calling = true;
    const before = changes;
    const { data, error } = await supabase.functions.invoke<BotAnswer>('bot-move', {
      body: { lobby_id: lobbyId },
    });
    calling = false;
    if (stopped) return;

    if (error || !data) {
      console.error('Bots konnten nicht ziehen.', error);
      later(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]);
      return;
    }
    failures = 0;
    const moved = changes !== before;
    if (moved && !isHost) leadUntil = Date.now() + LEAD_MS;
    if (moved) later(0);
    else if (data.next !== null) later(data.next);
  }

  const table = TICK_TABLES[gameKey] ?? 'game_ticks';
  // Meldet sich auch gleich nach dem Verbinden und wenn die App wieder im Vordergrund ist
  const unwatch = watchTables(
    `bots-${lobbyId}`,
    [{ table, filter: `lobby_id=eq.${lobbyId}` }],
    changed,
  );
  return () => {
    stopped = true;
    clearTimeout(timer);
    unwatch();
  };
}

/** Läuft, solange ein Spiel mit Bots läuft; key: laufendes Spiel mit Bots, sonst null */
export function injectBotDriver(
  lobbyId: string,
  key: Signal<string | null>,
  isHost: Signal<boolean>,
): void {
  effect((onCleanup) => {
    const gameKey = key();
    if (gameKey) onCleanup(driveBots(lobbyId, gameKey, isHost()));
  });
}
