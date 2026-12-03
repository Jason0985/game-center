import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NotificationsPanel } from './notifications-panel.service';
import { openNotificationsPanel } from './notifications-panel.guard';

@Component({ template: '' })
class Empty {}

describe('NotificationsPanel', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Empty },
          { path: 'sammlung', component: Empty },
          { path: 'notifications', canActivate: [openNotificationsPanel], children: [] },
        ]),
      ],
    });
  });

  it('öffnet, fährt beim Schließen hoch und ist danach zu', async () => {
    const panel = TestBed.inject(NotificationsPanel);
    panel.show();
    expect(panel.state()).toBe('open');
    // Schließen geht über die Zurück-Navigation (eigener Verlaufseintrag, Zurück-Taste)
    panel.hide();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(panel.state()).toBe('closing');
    panel.finishClosing();
    expect(panel.state()).toBe('closed');
  });

  it('öffnet /notifications als Panel über der aktuellen Seite', async () => {
    const router = TestBed.inject(Router);
    const panel = TestBed.inject(NotificationsPanel);
    await router.navigateByUrl('/sammlung');
    await router.navigateByUrl('/notifications');
    await new Promise((resolve) => setTimeout(resolve));
    expect(router.url).toBe('/sammlung');
    expect(panel.isOpen()).toBe(true);
  });

  it('legt beim direkten Aufruf Home darunter', async () => {
    const router = TestBed.inject(Router);
    const panel = TestBed.inject(NotificationsPanel);
    await router.navigateByUrl('/notifications');
    await new Promise((resolve) => setTimeout(resolve));
    expect(router.url).toBe('/');
    expect(panel.isOpen()).toBe(true);
  });
});
