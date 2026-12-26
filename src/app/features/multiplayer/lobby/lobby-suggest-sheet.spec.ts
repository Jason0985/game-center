import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { vi } from 'vitest';
import { ToastService } from '../../../services/toast.service';
import { LobbyDetail } from '../lobby.model';
import { LobbyChatStore } from './lobby-chat.store';
import { LobbySuggestSheet, LobbySuggestSheetData } from './lobby-suggest-sheet';

describe('LobbySuggestSheet', () => {
  let fixture: ComponentFixture<LobbySuggestSheet>;
  let send: ReturnType<typeof vi.fn>;
  let dismiss: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    send = vi.fn().mockResolvedValue(true);
    dismiss = vi.fn();
    const lobby = { game_key: 'uno', game_settings: {}, members: [{}, {}] } as LobbyDetail;
    await TestBed.configureTestingModule({
      imports: [LobbySuggestSheet],
      providers: [
        {
          provide: MAT_BOTTOM_SHEET_DATA,
          useValue: {
            lobby: signal(lobby),
            recent: signal(['kniffel']),
          } satisfies LobbySuggestSheetData,
        },
        { provide: MatBottomSheetRef, useValue: { dismiss } },
        { provide: LobbyChatStore, useValue: { sending: signal(false), send } },
        { provide: ToastService, useValue: { success: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LobbySuggestSheet);
    await fixture.whenStable();
  });

  const pick = async (name: string): Promise<HTMLButtonElement> => {
    const games = [...fixture.nativeElement.querySelectorAll('.game')] as HTMLButtonElement[];
    games.find((game) => game.textContent!.includes(name))!.click();
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('.picked-play');
  };

  it('schlägt ein Spiel erst mit dem Knopf vor', async () => {
    const button = await pick('Kniffel');
    expect(send).not.toHaveBeenCalled();
    expect(button.textContent?.trim()).toBe('Vorschlagen');
    button.click();
    await fixture.whenStable();
    expect(send).toHaveBeenCalledWith('Lust auf Kniffel?', 'kniffel');
    expect(dismiss).toHaveBeenCalled();
  });

  it('lässt das schon gewählte Spiel nicht vorschlagen', async () => {
    const button = await pick('Uno');
    expect(button.textContent?.trim()).toBe('Schon gewählt');
    expect(button.disabled).toBe(true);
  });

  it('bleibt offen, wenn das Senden nicht klappt', async () => {
    send.mockResolvedValue(false);
    (await pick('Skyjo')).click();
    await fixture.whenStable();
    expect(dismiss).not.toHaveBeenCalled();
  });
});
