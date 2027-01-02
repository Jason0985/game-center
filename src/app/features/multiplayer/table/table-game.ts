import {
  computed,
  DestroyRef,
  effect,
  inject,
  linkedSignal,
  Signal,
  signal,
  untracked,
} from '@angular/core';
import { MatBottomSheet, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ConfirmationDialog, ConfirmationDialogData } from '../../../confirmation-dialog';
import { AppErrorService } from '../../../services/app-error.service';
import { FeedbackCue, FeedbackService } from '../../../services/feedback.service';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult } from '../multiplayer-lobby.service';
import { HistoryRow, openHistorySheet } from './history-sheet';
import { TableTurn } from './table-data';
import { eventAge, formatClock } from './table.model';

const CUE_PRIORITY: readonly FeedbackCue[] = ['win', 'bust', 'alert', 'turn', 'tap'];
const LOAD_RETRY_MS = 1500;
// Tisch noch nie geladen (keine Verbindung): so oft erneut versuchen
const FIRST_LOAD_RETRY_MS = 5000;
// Sicherheitsnetz, falls ein Realtime-Event verloren geht: ohne neues Laden so lange
// sichtbar am Tisch, wird einmal nachgeladen (sonst wartet der Tisch ewig auf jemanden,
// dessen App den Zug nie mitbekommen hat)
const STALE_RELOAD_MS = 30_000;

// Bestätigung beim Abbruch eines Spiels mit eigenem Ende (Option abort)
export const ABORT_MESSAGE =
  'Das Spiel zählt nicht – keine Wertung und keine Siege. Alle sind danach wieder in der Warte-Lobby.';

// Gemeinsamer Rahmen der Spielansichten (Flip 7, Skip-Bo, Uno). Nur im Injection Context
// (Feld-Initialisierer der Komponente).
export function injectTableGame<
  G extends TableTurn & {
    status: string;
    turn_seat: number | null;
    players: readonly { user_id: string; seat: number; state: string; name: string }[];
  },
>(options: {
  service: {
    load(lobbyId: string): Promise<LobbyResult<G | null>>;
    subscribe(lobbyId: string, onChange: () => void): () => void;
    skip(turn: G): Promise<ActionResult>;
    endGame(gameId: string): Promise<ActionResult>;
    returnToLobby(lobbyId: string): Promise<ActionResult>;
  };
  lobbyId: Signal<string>;
  hostUserId: Signal<string>;
  userId: Signal<string>;
  // Host ist zurück in der Warte-Lobby
  returned: { emit(): void };
  // Titel der Fehlermeldungen
  title: string;
  skipAfterS: number;
  // Texte der Bestätigungen fürs Überspringen und Beenden
  skipMessage: string;
  endMessage(game: G): string;
  // Spiel mit eigenem Ende: „Beenden“ ist ein Abbruch ohne Wertung, danach sind alle
  // gleich wieder in der Warte-Lobby (Blackjack und Uno werten beim Beenden)
  abort?: boolean;
  // Wer gerade dran ist (sonst turn_seat)
  activeSeat?(game: G): number | null;
}) {
  const { service, lobbyId, userId, title, skipAfterS } = options;
  const activeSeat = options.activeSeat ?? ((game: G) => game.turn_seat);
  const appErrors = inject(AppErrorService);
  const dialog = inject(MatDialog);
  const feedback = inject(FeedbackService);
  const isHost = computed(() => options.hostUserId() === userId());

  const game = signal<G | null>(null);
  const loading = signal(true);
  const busy = signal(false);
  let loadSequence = 0;
  let appliedSequence = 0;
  let destroyed = false;

  // retry: ein kurzer Aussetzer beim Nachladen soll nicht gleich als Fehler auftauchen
  let loadedAt = Date.now();
  // Bis wieder etwas ankommt, den Fehler nur einmal melden
  let failureShown = false;
  const load = async (retry = true): Promise<void> => {
    if (destroyed) return;

    const sequence = ++loadSequence;
    loadedAt = Date.now();
    const result = await service.load(lobbyId());
    loadedAt = Date.now();
    // Jedes Ergebnis zeigen, das neuer ist als das angezeigte; nur auf das allerneueste zu
    // warten, ließe den Tisch bei vielen Zügen hintereinander stehen, bis Ruhe ist
    if (sequence <= appliedSequence || destroyed) return;

    if (!result.ok && retry) {
      await new Promise((resolve) => setTimeout(resolve, LOAD_RETRY_MS));
      if (sequence === loadSequence) await load(false);
      return;
    }

    appliedSequence = sequence;
    if (result.ok) {
      failureShown = false;
      loading.set(false);
      game.set(result.value);
    } else if (!failureShown && document.visibilityState === 'visible') {
      // Im Hintergrund (Handy gesperrt) bricht Safari Anfragen ab: nichts melden, beim
      // Zurückkommen lädt der Tisch ohnehin neu
      failureShown = true;
      appErrors.report(result.message, { title });
    }
  };

  effect((onCleanup) => {
    const id = lobbyId();
    void load();
    onCleanup(service.subscribe(id, () => void load()));
  });

  // Sekundentakt für Countdown, Überspringen und Alter im Verlauf; gemessen in lokaler
  // Zeit, damit eine falsch gehende Uhr am Gerät nichts ausmacht
  const now = signal(Date.now());
  const clock = setInterval(() => {
    now.set(Date.now());
    const status = untracked(game)?.status;
    const reloadAfter = untracked(loading)
      ? FIRST_LOAD_RETRY_MS
      : status !== undefined && status !== 'finished'
        ? STALE_RELOAD_MS
        : Infinity;
    if (document.visibilityState === 'visible' && Date.now() - loadedAt > reloadAfter) {
      void load();
    }
  }, 1000);
  inject(DestroyRef).onDestroy(() => {
    destroyed = true;
    clearInterval(clock);
  });

  // Jede neue Wartesituation (neuer Zug, bei Flip 7 auch Zielauswahl) startet die Uhr
  // fürs Überspringen neu
  const waitingSince = signal(Date.now());
  const waitingKey = computed(() => {
    const current = game();
    return current?.status === 'playing' ? (current.waiting_since ?? '') : null;
  });
  effect(() => {
    waitingKey();
    untracked(() => waitingSince.set(Date.now()));
  });
  const waitingSeconds = computed(() => Math.floor((now() - waitingSince()) / 1000));

  const mySeat = computed(
    () => game()?.players.find((player) => player.user_id === userId())?.seat ?? null,
  );
  // Ton/Vibration, sobald man dran ist (nicht schon beim Öffnen des Tisches)
  const myTurn = computed(() => {
    const current = game();
    if (!current) return null;
    return current.status === 'playing' && mySeat() !== null && activeSeat(current) === mySeat();
  });
  let wasMyTurn: boolean | null = null;
  effect(() => {
    const turn = myTurn();
    if (turn === null) return;
    if (turn && wasMyTurn === false) untracked(() => feedback.play('turn'));
    wasMyTurn = turn;
  });

  // Aktion ausführen und danach neu laden, auch bei Fehlern (Stand ist dann evtl. weiter).
  // Buttons erst nach dem Neuladen wieder frei, sonst trifft ein zweiter Tipp den alten Stand.
  const run = async (action: () => Promise<ActionResult>): Promise<boolean> => {
    if (busy()) return false;

    feedback.play('tap');
    busy.set(true);
    try {
      const result = await action();
      if (!result.ok) {
        appErrors.report(result.message, { title });
      }
      await load();
      return result.ok;
    } finally {
      busy.set(false);
    }
  };

  const confirm = async (data: ConfirmationDialogData): Promise<boolean> => {
    const dialogRef = dialog.open<ConfirmationDialog, ConfirmationDialogData, boolean>(
      ConfirmationDialog,
      { data },
    );
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  };

  return {
    game,
    loading,
    busy,
    now,
    isHost,
    mySeat,
    activeName: computed(() => {
      const current = game();
      const seat = current ? activeSeat(current) : null;
      return current?.players.find((player) => player.seat === seat)?.name ?? 'Spieler';
    }),
    playerCount: computed(
      () => game()?.players.filter((player) => player.state !== 'left').length ?? 0,
    ),
    waitingSeconds,
    waitingClock: computed(() => formatClock(waitingSeconds())),
    canSkip: computed(
      () => isHost() && game()?.status === 'playing' && waitingSeconds() >= skipAfterS,
    ),
    load,
    run,

    // Überspringt nur, wenn nach der Bestätigung noch derselbe Stand gilt
    async skip(current: G): Promise<void> {
      const confirmed = await confirm({
        title: 'Spieler überspringen?',
        message: options.skipMessage,
        confirmLabel: 'Überspringen',
      });
      if (confirmed) {
        await run(() => service.skip(current));
      }
    },

    async endGame(current: G): Promise<void> {
      const confirmed = await confirm(
        options.abort
          ? {
              title: 'Spiel abbrechen?',
              message: options.endMessage(current),
              confirmLabel: 'Spiel abbrechen',
            }
          : {
              title: 'Spiel beenden?',
              message: options.endMessage(current),
              confirmLabel: 'Beenden',
            },
      );
      if (confirmed && (await run(() => service.endGame(current.id))) && options.abort) {
        options.returned.emit();
      }
    },

    async backToLobby(): Promise<void> {
      if (await run(() => service.returnToLobby(lobbyId()))) {
        options.returned.emit();
      }
    },
  };
}

// Verlauf im Kopf und als Bottom-Sheet (Skip-Bo, Uno), neueste oben. Alter ohne
// Uhrabweichung: gemessen ab dem Moment, in dem das neueste Ereignis hier ankam, plus
// Abstand laut Server. headline: welche Ereignisse im Kopf stehen dürfen; cue: Ton/Vibration
// für neu eingetroffene Ereignisse.
export function injectTableHistory<E extends { at?: string }>(options: {
  log: Signal<readonly E[]>;
  now: Signal<number>;
  describe(event: E): Omit<HistoryRow, 'time'>;
  headline?(event: E): boolean;
  cue?(event: E): FeedbackCue | null;
}) {
  const { log, now, describe, headline = () => true, cue } = options;
  const bottomSheet = inject(MatBottomSheet);

  if (cue) {
    const feedback = inject(FeedbackService);
    // Zeitpunkt des neuesten schon bekannten Ereignisses; was beim Öffnen da ist, bleibt still.
    // Alle Ereignisse eines Zuges haben denselben Zeitpunkt (Serverzeit der Transaktion).
    let heardAt: number | null = null;
    effect(() => {
      const events = log();
      if (!events.length) return;
      untracked(() => {
        const times = events.map((event) => (event.at ? Date.parse(event.at) : 0));
        if (heardAt !== null) {
          const since = heardAt;
          const cues = events.filter((_, i) => times[i] > since).map(cue);
          // Pro Zug nur der wichtigste Hinweis (Reihenfolge in CUE_PRIORITY)
          const best = CUE_PRIORITY.find((c) => cues.includes(c));
          if (best) feedback.play(best);
        }
        heardAt = Math.max(heardAt ?? 0, ...times);
      });
    });
  }

  const latestAt = computed(() => log().at(-1)?.at);
  const arrivedAt = linkedSignal({ source: latestAt, computation: () => Date.now() });
  // Zuletzt gesehenes Ereignis (beim ersten Laden und beim Öffnen des Verlaufs)
  const seenAt = linkedSignal<string | undefined, string | undefined>({
    source: latestAt,
    computation: (latest, previous) => previous?.value ?? latest,
  });
  const rows = computed((): HistoryRow[] => {
    const time = now();
    return log()
      .map((event) => ({
        ...describe(event),
        time: eventAge(time, arrivedAt(), latestAt(), event.at),
      }))
      .reverse();
  });

  let sheet: MatBottomSheetRef | null = null;
  inject(DestroyRef).onDestroy(() => sheet?.dismiss());

  return {
    lastEvent: computed(() => {
      const event = [...log()].reverse().find(headline);
      return event ? describe(event) : null;
    }),
    historyNew: computed(() => latestAt() !== seenAt()),
    open(): void {
      seenAt.set(latestAt());
      sheet = openHistorySheet(bottomSheet, { title: signal('Verlauf'), rows });
    },
  };
}

// Endstand: beim Laden eines beendeten Spiels sofort; endet es live mit dem letzten Zug, bleibt
// der Tisch noch delayMs stehen (letzter Flug, Bust oder Sieg sehen). Nur direkt aus 'playing',
// nicht z. B. bei Flip 7 aus der Rundenübersicht heraus.
export function injectFinalDelay(status: Signal<string | null>, delayMs: number): Signal<boolean> {
  const show = signal(false);
  let previous: string | null = null;
  effect((onCleanup) => {
    const current = status();
    const fromPlaying = previous === 'playing';
    previous = current;
    if (current !== 'finished') {
      show.set(false);
      return;
    }
    if (!fromPlaying) {
      show.set(true);
      return;
    }
    const timer = setTimeout(() => show.set(true), delayMs);
    onCleanup(() => clearTimeout(timer));
  });
  return show.asReadonly();
}
