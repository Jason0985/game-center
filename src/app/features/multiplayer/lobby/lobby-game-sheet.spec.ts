import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { vi } from 'vitest';
import { AppErrorService } from '../../../services/app-error.service';
import { MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { LobbyDetail, LobbyGameSettings } from '../lobby.model';
import { LobbyGameSheet, LobbyGameSheetData } from './lobby-game-sheet';

describe('LobbyGameSheet', () => {
  let fixture: ComponentFixture<LobbyGameSheet>;
  let setGame: ReturnType<typeof vi.fn>;
  let changed: ReturnType<typeof vi.fn<() => void>>;

  async function render(
    gameKey: string | null,
    gameSettings: LobbyGameSettings | null = null,
    mode: 'game' | 'settings' = 'game',
  ) {
    const lobby = { id: 'lobby-1', game_key: gameKey, game_settings: gameSettings } as LobbyDetail;
    setGame = vi.fn().mockResolvedValue({ ok: true });
    changed = vi.fn<() => void>();
    await TestBed.configureTestingModule({
      imports: [LobbyGameSheet],
      providers: [
        {
          provide: MAT_BOTTOM_SHEET_DATA,
          useValue: {
            lobbyId: 'lobby-1',
            lobby: signal(lobby),
            busy: signal(false),
            changed,
            mode,
          } satisfies LobbyGameSheetData,
        },
        { provide: MatBottomSheetRef, useValue: { dismiss: vi.fn() } },
        { provide: MultiplayerLobbyService, useValue: { setGame } },
        { provide: AppErrorService, useValue: { report: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LobbyGameSheet);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const buttons = (selector: string): HTMLButtonElement[] => [
    ...fixture.nativeElement.querySelectorAll(selector),
  ];

  it('lists every game with its player range and marks the current one', async () => {
    await render('skip-bo');

    const games = buttons('[role="radio"]');
    expect(games.map((game) => game.textContent)).toEqual([
      expect.stringContaining('2–8 Spieler'),
      expect.stringContaining('2–6 Spieler'),
      expect.stringContaining('2–8 Spieler'),
      expect.stringContaining('2–6 Spieler'),
      expect.stringContaining('1–5 Spieler'),
      expect.stringContaining('1–8 Spieler'),
      expect.stringContaining('2–8 Spieler'),
      expect.stringContaining('2–8 Spieler'),
      expect.stringContaining('2–8 Spieler'),
      expect.stringContaining('2–4 Spieler'),
      expect.stringContaining('3–8 Spieler'),
      expect.stringContaining('4–8 Spieler'),
      expect.stringContaining('richup.io'),
    ]);
    expect(games[1].getAttribute('aria-checked')).toBe('true');
  });

  it('switches the game with its default settings', async () => {
    await render('flip-7', { targetScore: 150 });

    buttons('[role="radio"]')[2].click();
    await fixture.whenStable();

    expect(setGame).toHaveBeenCalledWith('lobby-1', 'uno', {
      stacking: false,
      sevenZero: false,
      drawUntilPlayable: false,
    });
    expect(changed).toHaveBeenCalled();
  });

  it('saves the Flip 7 target', async () => {
    await render('flip-7', { targetScore: 200 }, 'settings');

    const segments = buttons('.segments button');
    expect(segments.map((button) => button.textContent?.trim())).toEqual([
      '100',
      '150',
      '200',
      '300',
      'Offen',
    ]);
    expect(segments[2].getAttribute('aria-pressed')).toBe('true');

    segments[4].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'flip-7', { targetScore: null });
  });

  it('switches to Blackjack with the default start money', async () => {
    await render('uno', { stacking: true, sevenZero: false, drawUntilPlayable: false });

    buttons('[role="radio"]')[4].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'blackjack', {});
  });

  it('toggles Uno house rules', async () => {
    const off = { stacking: false, sevenZero: false, drawUntilPlayable: false };
    await render('uno', off, 'settings');

    const switches = buttons('[role="switch"]');
    expect(switches.map((button) => button.textContent?.trim())).toEqual([
      '+2/+4 stapeln',
      '7 tauscht, 0 dreht',
      'Ziehen, bis es passt',
    ]);
    switches[0].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'uno', { ...off, stacking: true });
  });

  it('saves the Skyjo end score and rules, starting from the defaults', async () => {
    await render('skyjo', {}, 'settings');

    const segments = buttons('.segments button');
    expect(segments.map((button) => button.textContent?.trim())).toEqual([
      '50',
      '100 Punkten',
      '150',
    ]);
    expect(segments[1].getAttribute('aria-pressed')).toBe('true');
    segments[2].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'skyjo', {
      endScore: 150,
      clearColumns: true,
      doubleEnder: true,
    });

    const switches = buttons('[role="switch"]');
    expect(switches.map((button) => button.getAttribute('aria-checked'))).toEqual(['true', 'true']);
    switches[1].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenLastCalledWith('lobby-1', 'skyjo', {
      endScore: 150,
      clearColumns: true,
      doubleEnder: false,
    });
    expect(fixture.nativeElement.textContent).not.toContain('zählt doppelt');
  });

  it('zeigt die Spielliste und die Einstellungen getrennt', async () => {
    await render('uno', { stacking: true, sevenZero: false, drawUntilPlayable: false });
    expect(buttons('[role="radio"]').length).toBeGreaterThan(0);
    expect(buttons('[role="switch"]')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Spiel wählen');

    TestBed.resetTestingModule();
    await render('uno', { stacking: true, sevenZero: false, drawUntilPlayable: false }, 'settings');
    expect(buttons('[role="radio"]')).toHaveLength(0);
    expect(buttons('[role="switch"]')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Einstellungen');
  });

  it('klappt die Regeln am Spiel auf, ohne es auszuwählen', async () => {
    await render('uno');
    const toggles = buttons('.rules-toggle');
    // Alle außer dem externen Monopoly
    expect(toggles).toHaveLength(buttons('[role="radio"]').length - 1);
    expect(fixture.nativeElement.querySelector('details')).toBeNull();

    const toggle = toggles.find((b) => b.getAttribute('aria-label') === 'Regeln für Roulette')!;
    const panel = fixture.nativeElement.querySelector('#rules-roulette') as HTMLElement;
    expect(panel.textContent).toContain('Europäisches Roulette');
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(setGame).not.toHaveBeenCalled();

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('switches to Skyjo with the default settings', async () => {
    await render('nimm-6', {});

    buttons('[role="radio"]')[7].click();
    await fixture.whenStable();
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'skyjo', {});
  });
});
