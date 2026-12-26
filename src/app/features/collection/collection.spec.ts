import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { CLOSED_GROUPS_KEY, Collection } from './collection';

describe('Collection', () => {
  let component: Collection;
  let fixture: ComponentFixture<Collection>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [Collection],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Collection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('lists every multiplayer game, collapsed at first; Monopoly links out', () => {
    const multiplayer = component.groups().find((group) => group.title === 'Multiplayer')!;
    expect(multiplayer.open).toBe(false);
    expect(multiplayer.items.map((item) => item.title)).toEqual([
      'Flip 7',
      'Skip-Bo',
      'Uno',
      'Durak',
      'Blackjack',
      'Roulette',
      'Nimm 6',
      'Skyjo',
      'Kniffel',
      'Mensch ärgere dich nicht',
      'Schiffe versenken',
      'Imposter',
      'Imposter lokal',
      'Werwölfe',
      'Monopoly',
    ]);
    expect(multiplayer.items[0].path).toBe('/multiplayer');
    expect(multiplayer.items[14].href).toBe('https://richup.io');
    expect(
      component
        .groups()
        .filter((group) => group.title !== 'Multiplayer')
        .every((g) => g.open),
    ).toBe(true);

    component.searchTerm.set('uno');
    expect(component.groups().map((group) => [group.title, group.open])).toEqual([
      ['Multiplayer', true],
    ]);
  });

  it('zeigt vom Homescreen aus nur den gewählten Bereich, alles offen', async () => {
    await TestBed.inject(Router).navigateByUrl('/?bereich=tisch');
    await fixture.whenStable();
    const titles = component.groups().flatMap((group) => group.items.map((item) => item.title));
    expect(titles).toContain('Ranking');
    expect(titles).toContain('Imposter lokal');
    expect(titles).not.toContain('Uno');
    expect(titles).not.toContain('Routen-Check');
    expect(component.groups().every((group) => group.open)).toBe(true);
  });

  it('includes a link to Ranking', () => {
    expect(component.items[0]).toMatchObject({
      title: 'Ranking',
      path: '/ranking',
    });
  });

  it('merkt sich auf- und zugeklappte Abschnitte über das Neuladen hinaus', async () => {
    const toggle = (title: string, open: boolean) =>
      component.toggleGroup(title as never, { target: { open } } as unknown as Event);
    const openOf = (c: Collection, title: string) =>
      c.groups().find((group) => group.title === title)!.open;

    toggle('Multiplayer', true);
    toggle('Racing', false);
    expect(JSON.parse(localStorage.getItem(CLOSED_GROUPS_KEY)!)).toEqual(['Racing']);

    // „Neu laden“: neue Komponente liest den gespeicherten Zustand
    const reloaded = TestBed.createComponent(Collection).componentInstance;
    expect(openOf(reloaded, 'Multiplayer')).toBe(true);
    expect(openOf(reloaded, 'Racing')).toBe(false);
    expect(openOf(reloaded, 'Werkzeuge')).toBe(true);
  });

  it('ändert beim Suchen nichts am gespeicherten Zustand', () => {
    component.searchTerm.set('uno');
    component.toggleGroup('Multiplayer' as never, { target: { open: false } } as unknown as Event);
    expect(localStorage.getItem(CLOSED_GROUPS_KEY)).toBeNull();
  });

  it('fängt bei kaputtem Eintrag mit dem Anfangszustand an', () => {
    localStorage.setItem(CLOSED_GROUPS_KEY, '{kaputt');
    const fresh = TestBed.createComponent(Collection).componentInstance;
    expect(fresh.groups().find((group) => group.title === 'Multiplayer')!.open).toBe(false);
  });
});
