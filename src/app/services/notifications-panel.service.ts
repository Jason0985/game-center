import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

export type NotificationsPanelState = 'closed' | 'open' | 'closing';

// Eintrag im Browserverlauf, solange das Panel offen ist: So schließt die Zurück-Taste
// (Android, Browser) das Panel, statt die Seite darunter zu verlassen
const HISTORY_MARK = 'notificationsPanel';

// Mitteilungen als Panel, das von oben über die aktuelle Seite fährt. Die Seite darunter
// bleibt, wie sie ist (keine Navigation, Tab-Leiste bleibt stehen).
@Injectable({ providedIn: 'root' })
export class NotificationsPanel {
  private readonly stateSignal = signal<NotificationsPanelState>('closed');
  readonly state = this.stateSignal.asReadonly();
  // Im DOM (offen oder gerade beim Hochfahren)
  readonly visible = computed(() => this.stateSignal() !== 'closed');
  // Offen für die Nutzer (Pop-ups für neue Mitteilungen sind dann überflüssig)
  readonly isOpen = computed(() => this.stateSignal() === 'open');

  constructor() {
    const onPopState = () => {
      // Zurück-Taste, während das Panel offen ist: der Eintrag ist schon weg, nur schließen
      if (this.stateSignal() === 'open' && !isMarked()) this.stateSignal.set('closing');
    };
    addEventListener('popstate', onPopState);
    inject(DestroyRef).onDestroy(() => removeEventListener('popstate', onPopState));
  }

  show(): void {
    if (this.stateSignal() === 'open') return;
    if (!isMarked()) {
      try {
        history.pushState({ ...(history.state ?? {}), [HISTORY_MARK]: true }, '');
      } catch {
        // Ohne Verlauf (z. B. in Tests) schließt eben nur der Knopf
      }
    }
    this.stateSignal.set('open');
  }

  // Hochfahren; den Verlaufseintrag nimmt die Zurück-Navigation mit (popstate schließt dann)
  hide(): void {
    if (this.stateSignal() !== 'open') return;
    if (isMarked()) {
      history.back();
    } else {
      this.stateSignal.set('closing');
    }
  }

  toggle(): void {
    if (this.stateSignal() === 'open') this.hide();
    else this.show();
  }

  // Vom Panel aufgerufen, wenn die Animation zum Hochfahren fertig ist
  finishClosing(): void {
    if (this.stateSignal() === 'closing') this.stateSignal.set('closed');
  }

  // Sofort zu, ohne Animation und ohne Verlauf anzufassen (z. B. wenn aus dem Panel heraus
  // auf eine andere Seite navigiert wird; der Verlaufseintrag wird dabei überschrieben)
  closeNow(): void {
    this.stateSignal.set('closed');
  }
}

function isMarked(): boolean {
  try {
    return !!(history.state as Record<string, unknown> | null)?.[HISTORY_MARK];
  } catch {
    return false;
  }
}
