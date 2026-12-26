import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Friends } from './friends';
import { FriendRelation, FriendsService } from '../../../services/friends.service';
import { Profile as UserProfile } from '../profile.model';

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

describe('Friends', () => {
  let component: Friends;
  let fixture: ComponentFixture<Friends>;
  let friends: {
    answerRequest: ReturnType<typeof vi.fn>;
    removeFriendship: ReturnType<typeof vi.fn>;
    getRelations: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    friends = {
      answerRequest: vi.fn().mockResolvedValue({ ok: true }),
      removeFriendship: vi.fn().mockResolvedValue({ ok: true }),
      getRelations: vi.fn().mockResolvedValue([]),
    };
    await TestBed.configureTestingModule({
      imports: [Friends],
      providers: [provideRouter([]), { provide: FriendsService, useValue: friends }],
    }).compileComponents();

    fixture = TestBed.createComponent(Friends);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('trennt Freunde, eingehende und gesendete Anfragen', () => {
    component['relations'].set([
      relation('1', 'accepted', true),
      relation('2', 'pending', false),
      relation('3', 'pending', true),
    ]);
    expect(component.friends().map((f) => f.friendshipId)).toEqual(['1']);
    expect(component.incoming().map((f) => f.friendshipId)).toEqual(['2']);
    expect(component.outgoing().map((f) => f.friendshipId)).toEqual(['3']);
  });

  it('beantwortet Anfragen und zieht eigene zurück', async () => {
    const incoming = relation('2', 'pending', false);
    const outgoing = relation('3', 'pending', true);
    component['relations'].set([incoming, outgoing]);

    await component.answerRequest(incoming, true);
    expect(friends.answerRequest).toHaveBeenCalledWith('2', true);

    await component.withdrawRequest(outgoing);
    expect(friends.removeFriendship).toHaveBeenCalledWith('3');
    expect(component.outgoing()).toEqual([]);
  });
});
