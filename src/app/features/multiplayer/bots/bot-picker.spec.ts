import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { vi } from 'vitest';
import { AppErrorService } from '../../../services/app-error.service';
import { LobbyDetail, LobbyMember } from '../lobby.model';
import { MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { BotPicker, BotPickerData } from './bot-picker';
import { BotLevel } from './bots';

describe('BotPicker', () => {
  let fixture: ComponentFixture<BotPicker>;
  let members: LobbyMember[];
  let next: number;
  const lobby = signal<LobbyDetail | null>(null);
  const report = vi.fn();

  const person = (id: string, level: BotLevel | null = null): LobbyMember => ({
    user_id: id,
    ready: true,
    joined_at: '2026-12-31T12:00:00Z',
    name: id,
    profile: {
      id,
      username: id,
      display_name: null,
      is_guest: !!level,
      bot_level: level,
    },
  });
  const detail = () => ({ id: 'l', game_key: 'uno', members: [...members] }) as LobbyDetail;
  // Verhält sich wie die Datenbank
  const service = {
    addBots: vi.fn((_: string, level: BotLevel, count: number) => {
      for (let i = 0; i < count; i++) members.push(person(`bot${next++}`, level));
      return Promise.resolve({ ok: true } as { ok: boolean; message?: string });
    }),
    kick: vi.fn((_: string, id: string) => {
      members = members.filter((member) => member.user_id !== id);
      return Promise.resolve({ ok: true });
    }),
    getLobby: vi.fn(() => Promise.resolve({ ok: true, value: detail() })),
  };

  async function render(gameKey = 'uno', ...people: LobbyMember[]) {
    vi.clearAllMocks();
    next = 1;
    members = [person('host'), ...people];
    lobby.set({ ...detail(), game_key: gameKey as LobbyDetail['game_key'] });
    const data: BotPickerData = {
      lobbyId: 'l',
      lobby,
      changed: (value) => lobby.set({ ...value, game_key: gameKey as LobbyDetail['game_key'] }),
    };
    await TestBed.configureTestingModule({
      imports: [BotPicker],
      providers: [
        { provide: MAT_BOTTOM_SHEET_DATA, useValue: data },
        { provide: MultiplayerLobbyService, useValue: service },
        { provide: AppErrorService, useValue: { report } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BotPicker);
    fixture.detectChanges();
  }

  const tap = (label: string) => {
    fixture.nativeElement.querySelector(`[aria-label="${label}"]`).click();
    fixture.detectChanges();
  };
  const counts = () =>
    [...fixture.nativeElement.querySelectorAll('output')].map((o) => Number(o.textContent));
  const levels = () => members.map((member) => member.profile?.bot_level).filter(Boolean);

  it('counts at once and joins quick taps into few calls', async () => {
    await render();
    tap('Ein Bot mehr, Schwer');
    tap('Ein Bot mehr, Schwer');
    tap('Ein Bot mehr, Schwer');
    tap('Ein Bot mehr, Leicht');
    expect(counts()).toEqual([1, 0, 3]);

    await vi.waitFor(() => expect(levels()).toHaveLength(4));
    await fixture.whenStable();
    expect(levels().sort()).toEqual(['leicht', 'schwer', 'schwer', 'schwer']);
    expect(service.addBots).toHaveBeenCalledTimes(3);
    expect(counts()).toEqual([1, 0, 3]);
  });

  it('removes a bot of the chosen level', async () => {
    await render('uno', person('a', 'leicht'), person('b', 'mittel'));
    tap('Ein Bot weniger, Mittel');
    await vi.waitFor(() => expect(service.kick).toHaveBeenCalledWith('l', 'b'));
    expect(levels()).toEqual(['leicht']);
  });

  it('stops at the limit of the game', async () => {
    await render('schiffe', person('a', 'mittel'));
    const more = fixture.nativeElement.querySelector('[aria-label="Ein Bot mehr, Leicht"]');
    expect(more.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Mehr gehen bei Schiffe versenken nicht');
  });

  it('shows the real number again when the database refuses', async () => {
    await render();
    service.addBots.mockResolvedValueOnce({ ok: false, message: 'Geht nicht' });
    tap('Ein Bot mehr, Leicht');
    await vi.waitFor(() => expect(report).toHaveBeenCalledWith('Geht nicht', { title: 'Bots' }));
    fixture.detectChanges();
    expect(counts()).toEqual([0, 0, 0]);
    expect(service.addBots).toHaveBeenCalledTimes(1);
  });
});
