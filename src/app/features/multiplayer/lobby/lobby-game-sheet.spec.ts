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
  let dismiss: ReturnType<typeof vi.fn>;
  let changed: ReturnType<typeof vi.fn<() => void>>;

  async function render(
    gameKey: string | null,
    gameSettings: LobbyGameSettings | null = null,
    mode: 'game' | 'settings' = 'game',
    players = 1,
  ) {
    const lobby = {
      id: 'lobby-1',
      game_key: gameKey,
      game_settings: gameSettings,
      members: Array.from({ length: players }, () => ({})),
    } as LobbyDetail;
    dismiss = vi.fn();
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
            recent: signal(['roulette', 'uno']),
            mode,
          } satisfies LobbyGameSheetData,
        },
        { provide: MatBottomSheetRef, useValue: { dismiss } },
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

  const names = (): string[] => buttons('.game').map((game) => game.textContent!.trim());
  const tap = async (selector: string, label: string): Promise<void> => {
    buttons(selector)
      .find((button) => button.textContent!.includes(label))!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const text = (): string => fixture.nativeElement.textContent;

  it('zeigt alle Spiele nach Art, zuletzt gespielte nur im eigenen Reiter', async () => {
    await render('skip-bo');
    expect(names()).toHaveLength(14);
    const marked = buttons('.game[aria-pressed="true"]');
    expect(marked.map((game) => game.textContent)).toEqual([expect.stringContaining('Skip-Bo')]);

    await tap('.tabs button', 'Zuletzt');
    expect(names()).toEqual([expect.stringContaining('Roulette'), expect.stringContaining('Uno')]);
  });

  it('erklärt ein Spiel beim Antippen und wählt es erst mit dem Knopf', async () => {
    await render('flip-7', { targetScore: 150 });
    await tap('.game', 'Uno');
    expect(text()).toContain('2–8 Spieler');
    expect(setGame).not.toHaveBeenCalled();

    await tap('.picked-play', 'Uno spielen');
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'uno', {
      stacking: false,
      sevenZero: false,
      drawUntilPlayable: false,
    });
    expect(changed).toHaveBeenCalled();
    expect(dismiss).toHaveBeenCalled();
  });

  it('bleibt offen, wenn das Speichern nicht klappt', async () => {
    await render('uno');
    setGame.mockResolvedValue({ ok: false, message: 'Fehler' });
    await tap('.game', 'Kniffel');
    await tap('.picked-play', 'Kniffel spielen');
    expect(dismiss).not.toHaveBeenCalled();
    expect(fixture.componentInstance.gameKey()).toBe('uno');
  });

  it('filtert nach Art und sucht über alle Spiele', async () => {
    await render('uno');
    await tap('.tabs button', 'Party');
    expect(names()).toEqual([
      expect.stringContaining('Imposter'),
      expect.stringContaining('Werwölfe'),
    ]);

    const input = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    const search = async (value: string): Promise<void> => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    await search('knif');
    expect(names()).toEqual([expect.stringContaining('Kniffel')]);
    await search('xyz');
    expect(text()).toContain('Kein Spiel gefunden.');
  });

  it('macht Spiele blass, die nicht zur Spielerzahl passen', async () => {
    await render('uno', null, 'game', 3);
    expect(buttons('.game--dim').map((game) => game.textContent)).toEqual([
      expect.stringContaining('Schiffe versenken'),
      expect.stringContaining('Werwölfe'),
    ]);
    await tap('.game', 'Werwölfe');
    expect(text()).toContain('Geht ab 4 Spielern, ihr seid 3.');

    // Allein in der Lobby kommen die anderen erst noch
    TestBed.resetTestingModule();
    await render('uno', null, 'game', 1);
    expect(buttons('.game--dim')).toHaveLength(0);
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
    expect(buttons('.game').length).toBeGreaterThan(0);
    expect(buttons('[role="switch"]')).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Spiel wählen');

    TestBed.resetTestingModule();
    await render('uno', { stacking: true, sevenZero: false, drawUntilPlayable: false }, 'settings');
    expect(buttons('.game')).toHaveLength(0);
    expect(buttons('[role="switch"]')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('h2').textContent).toContain('Einstellungen');
  });

  it('klappt die Regeln zum angetippten Spiel auf, ohne es auszuwählen', async () => {
    await render('uno');
    await tap('.game', 'Roulette');
    const panel = fixture.nativeElement.querySelector('.picked-rules') as HTMLElement;
    expect(panel.textContent).toContain('Europäisches Roulette');
    expect(panel.classList).not.toContain('open');
    await tap('.picked-actions button', 'Regeln');
    expect(panel.classList).toContain('open');
    expect(setGame).not.toHaveBeenCalled();

    // Externes Monopoly hat keine Regeln
    await tap('.game', 'Monopoly');
    expect(fixture.nativeElement.querySelector('.picked-rules')).toBeNull();
  });

  it('switches to Skyjo with the default settings', async () => {
    await render('nimm-6', {});

    await tap('.game', 'Skyjo');
    await tap('.picked-play', 'Skyjo spielen');
    expect(setGame).toHaveBeenCalledWith('lobby-1', 'skyjo', {});
  });
});
