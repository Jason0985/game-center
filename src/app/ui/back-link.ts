import { Directive, HostBinding, HostListener, inject, input } from '@angular/core';
import { Location, LocationStrategy } from '@angular/common';
import { Router } from '@angular/router';
import { NavigationHistory } from '../services/navigation-history.service';

// Zurück-Link für Seiten, die man von überall öffnen kann (Mitteilungen, Einstellungen):
// führt zur vorherigen Seite der App, sonst zu appBackLink (z. B. "/").
// <a class="ui-back-link" appBackLink="/">…</a>
@Directive({ selector: 'a[appBackLink]' })
export class BackLink {
  private readonly history = inject(NavigationHistory);
  private readonly location = inject(Location);
  private readonly locationStrategy = inject(LocationStrategy);
  private readonly router = inject(Router);

  readonly appBackLink = input.required<string>();

  // Echter Link auf die Standard-Seite (neuer Tab, Vorschau beim Gedrückthalten)
  @HostBinding('attr.href')
  get href(): string {
    return this.locationStrategy.prepareExternalUrl(this.appBackLink());
  }

  @HostListener('click', ['$event'])
  onClick(event: MouseEvent): void {
    // Neuer Tab bzw. Fenster: der Browser macht das selbst
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    if (this.history.canGoBack) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(this.appBackLink());
    }
  }
}
