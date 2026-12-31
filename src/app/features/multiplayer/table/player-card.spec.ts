import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { vi } from 'vitest';
import { FriendsService, PersonInfo } from '../../../services/friends.service';
import { SessionService } from '../../../services/session.service';
import { rememberBots } from '../bots/bots';
import { PlayerCardTrigger, PlayerRef } from './player-card';

@Component({
  imports: [PlayerCardTrigger],
  template: `
    <span id="bild" [appPlayerCard]="player()">A</span>
    <button type="button" (click)="picked = true">
      <span id="ziel" [appPlayerCard]="player()">A</span>
    </button>
  `,
})
class Host {
  readonly player = signal<PlayerRef>({ user_id: 'anna', name: 'Anna' });
  picked = false;
}

describe('Profilbild antippen', () => {
  let person: PersonInfo;
  const friends = {
    getPerson: vi.fn(() => Promise.resolve(person)),
    addFriend: vi.fn(),
  };
  const card = () => document.querySelector('app-player-card');

  function render() {
    person = { profile: { id: 'anna', username: 'anna' } as PersonInfo['profile'], relation: null };
    friends.addFriend.mockReset().mockImplementation(() => {
      person = { ...person, relation: { friendshipId: 'f', status: 'pending', outgoing: true } };
      return Promise.resolve({ ok: true });
    });
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        {
          provide: SessionService,
          useValue: { user: signal({ id: 'ich' }), profile: signal(null) },
        },
        { provide: FriendsService, useValue: friends },
        { provide: MatBottomSheet, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, tap: (id: string) => element.querySelector<HTMLElement>(`#${id}`)!.click() };
  }

  it('erklärt Bots, statt eine Anfrage anzubieten', async () => {
    rememberBots([{ id: 'pixel', bot_level: 'schwer' }]);
    const { fixture, tap } = render();
    friends.getPerson.mockClear();
    fixture.componentInstance.player.set({ user_id: 'pixel', name: 'Pixel' });
    fixture.detectChanges();
    const face = (fixture.nativeElement as HTMLElement).querySelector('#bild');
    expect(face?.getAttribute('data-bot')).toBe('schwer');
    tap('bild');
    await vi.waitFor(() => expect(card()?.textContent).toContain('Bot · Schwer'));
    expect(card()?.textContent).not.toContain('Freund');
    expect(friends.getPerson).not.toHaveBeenCalled();
  });

  it('fügt jemanden als Freund hinzu', async () => {
    const { tap } = render();
    tap('bild');
    await vi.waitFor(() => expect(card()?.textContent).toContain('Als Freund hinzufügen'));
    card()!.querySelector('button')!.click();
    await vi.waitFor(() => expect(card()?.textContent).toContain('Anfrage gesendet'));
    expect(friends.addFriend).toHaveBeenCalledWith('ich', 'anna');
  });

  it('lässt Knöpfen ihren Tipp und öffnet das eigene Bild nicht', () => {
    const { fixture, tap } = render();
    tap('ziel');
    expect(card()).toBeNull();
    expect(fixture.componentInstance.picked).toBe(true);

    fixture.componentInstance.player.set({ user_id: 'ich', name: 'Ich' });
    fixture.detectChanges();
    tap('bild');
    expect(card()).toBeNull();
  });
});
