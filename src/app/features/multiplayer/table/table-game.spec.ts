import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog } from '@angular/material/dialog';
import { vi } from 'vitest';
import { AppErrorService } from '../../../services/app-error.service';
import { FeedbackService } from '../../../services/feedback.service';
import { injectTableGame } from './table-game';

describe('injectTableGame', () => {
  const game = { status: 'playing', turn_seat: 0, players: [], waiting_since: null };
  const offline = { ok: false as const, message: 'Keine Verbindung.' };
  let report: ReturnType<typeof vi.fn>;
  let load: ReturnType<typeof vi.fn>;
  let visibility: DocumentVisibilityState;

  function table() {
    const service = { load, subscribe: () => () => undefined };
    const view = TestBed.runInInjectionContext(() =>
      injectTableGame({
        service: service as never,
        lobbyId: signal('lobby-1'),
        hostUserId: signal('host'),
        userId: signal('guest'),
        returned: { emit: () => undefined },
        title: 'Uno',
        skipAfterS: 60,
        skipMessage: '',
        endMessage: () => '',
      }),
    );
    TestBed.tick();
    return view;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
    report = vi.fn();
    load = vi.fn(async () => offline);
    TestBed.configureTestingModule({
      providers: [
        { provide: AppErrorService, useValue: { report } },
        { provide: FeedbackService, useValue: { play: vi.fn(), cue: vi.fn() } },
        { provide: MatDialog, useValue: {} },
        { provide: MatBottomSheet, useValue: {} },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('keeps trying without a connection and says so only once', async () => {
    const view = table();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(load.mock.calls.length).toBeGreaterThan(4);
    expect(report).toHaveBeenCalledTimes(1);
    // Nicht „Zu dieser Lobby läuft kein Spiel.“ zeigen
    expect(view.loading()).toBe(true);

    load.mockResolvedValue({ ok: true, value: game });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(view.loading()).toBe(false);
    expect(view.game()).toBe(game);
  });

  it('stays quiet while the phone is locked', async () => {
    visibility = 'hidden';
    table();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(load).toHaveBeenCalledTimes(2);
    expect(report).not.toHaveBeenCalled();
  });
});
