import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Profile } from './profile';
import { FriendRelation, FriendsService } from '../../services/friends.service';
import { Profile as UserProfile } from './profile.model';

const relation = (
  id: string,
  status: FriendRelation['status'],
  outgoing: boolean,
): FriendRelation => ({
  friendshipId: id,
  status,
  outgoing,
  profile: { id: `user-${id}`, username: `u${id}`, display_name: `Name ${id}` } as UserProfile,
});

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;
  let friends: {
    getRelations: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    friends = {
      getRelations: vi.fn().mockResolvedValue([]),
    };
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [provideRouter([]), { provide: FriendsService, useValue: friends }],
    }).compileComponents();

    fixture = TestBed.createComponent(Profile);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('zählt Freunde und offene Anfragen auf der Kachel', () => {
    component['relations'].set([
      relation('1', 'accepted', true),
      relation('2', 'pending', false),
      relation('3', 'pending', true),
    ]);
    expect(component.friendsText()).toBe('1 Freund');
    expect(component.requests()).toBe(1);
    component['relations'].set([]);
    expect(component.friendsText()).toBe('Finden und einladen');
  });
});
