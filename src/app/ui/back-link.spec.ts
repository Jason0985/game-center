import { vi } from 'vitest';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Location } from '@angular/common';
import { BackLink } from './back-link';
import { NavigationHistory } from '../services/navigation-history.service';

@Component({
  imports: [BackLink],
  template: `<a appBackLink="/home">Zurück</a>`,
})
class Page {}

@Component({ template: '' })
class Empty {}

describe('BackLink', () => {
  let router: Router;
  let location: Location;

  async function setup(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'home', component: Empty },
          { path: 'sammlung', component: Empty },
          { path: 'mitteilungen', component: Page },
        ]),
      ],
    });
    // Wie in der App: ab der ersten Navigation mitzählen
    TestBed.inject(NavigationHistory);
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
  }

  const click = () => {
    const fixture = TestBed.createComponent(Page);
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/home');
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  };

  it('führt zur Seite, von der man kam', async () => {
    await setup();
    await router.navigateByUrl('/sammlung');
    await router.navigateByUrl('/mitteilungen');
    const back = vi.spyOn(location, 'back');

    click();
    expect(back).toHaveBeenCalled();
  });

  it('führt ohne vorherige Seite der App zur Standard-Seite', async () => {
    await setup();
    await router.navigateByUrl('/mitteilungen');
    const back = vi.spyOn(location, 'back');

    click();
    await new Promise((resolve) => setTimeout(resolve));
    expect(back).not.toHaveBeenCalled();
    expect(router.url).toBe('/home');
  });

  it('zählt Ersetzen nicht als neue Seite', async () => {
    await setup();
    await router.navigateByUrl('/mitteilungen');
    await router.navigateByUrl('/sammlung', { replaceUrl: true });
    expect(TestBed.inject(NavigationHistory).canGoBack).toBe(false);
  });
});
