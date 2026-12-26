import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { Profile } from './profile';
import { FriendsService } from '../../services/friends.service';

describe('Profile', () => {
  let component: Profile;
  let fixture: ComponentFixture<Profile>;

  beforeEach(async () => {
    const friends = { getRelations: vi.fn().mockResolvedValue([]) };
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
});
