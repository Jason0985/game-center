import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';

// Merkt sich, wie viele Seiten der App im Browserverlauf vor der aktuellen liegen. Damit
// führt „Zurück“ dorthin, wo man herkam – aber nie aus der App heraus (z. B. wenn die Seite
// direkt über einen Link oder eine Push-Nachricht geöffnet wurde).
// Muss beim App-Start erzeugt werden (App-Komponente), damit die erste Navigation zählt.
@Injectable({ providedIn: 'root' })
export class NavigationHistory {
  private depth = 0;
  private started = false;
  private trigger: NavigationStart['navigationTrigger'];
  private replace = false;

  constructor() {
    const router = inject(Router);
    router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.trigger = event.navigationTrigger;
        this.replace = !!router.getCurrentNavigation()?.extras.replaceUrl;
      } else if (event instanceof NavigationEnd) {
        if (!this.started) {
          // Erste Seite: davor liegt nichts aus der App
          this.started = true;
          this.depth = 0;
        } else if (this.trigger === 'popstate') {
          // Browser-Zurück (Vorwärts ist selten; dann lieber zu vorsichtig)
          this.depth = Math.max(0, this.depth - 1);
        } else if (!this.replace) {
          this.depth++;
        }
      }
    });
  }

  // Gibt es eine vorherige Seite der App, zu der „Zurück“ führen kann?
  get canGoBack(): boolean {
    return this.depth > 0;
  }
}
