import { DestroyRef, inject, Injectable } from '@angular/core';

// Ab so viel Zug nach unten (oder einem schnellen Wisch) geht das Sheet zu, wie bei den
// Mitteilungen
const CLOSE_DRAG_PX = 90;
const CLOSE_VELOCITY = 0.6;
// Erst ab etwas Bewegung wird aus dem Antippen ein Ziehen (Knöpfe im Kopf bleiben tippbar)
const DRAG_START_PX = 6;
const SNAP_BACK = 'transform 0.32s cubic-bezier(0.32, 0.72, 0, 1)';

// Kopf eines Sheets: Griff oben und Titelzeile (Verlauf im Spiel hat eigene Klassen)
const HEAD = '.sheet-grip, .sheet-head, app-history-sheet .grip, app-history-sheet .head';
const PANEL = '.cdk-overlay-pane.app-sheet-panel';

interface Drag {
  pane: HTMLElement;
  pointerId: number;
  startY: number;
  lastY: number;
  lastT: number;
  velocity: number;
  moving: boolean;
}

// Für alle Bottom-Sheets der App (panelClass app-sheet-panel), ohne dass jedes Sheet etwas tun
// muss: Griff und Kopf bleiben beim Scrollen oben stehen (der Inhalt läuft darunter durch),
// und am Kopf lässt sich das Sheet nach unten wegziehen. Einmal in der App-Schale starten.
@Injectable({ providedIn: 'root' })
export class SheetGestures {
  private drag: Drag | null = null;

  constructor() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;

    // Neue Sheets: Kopf festmachen, sobald sie im Overlay hängen
    const observer = new MutationObserver(() => this.pinHeads());
    observer.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('pointerdown', this.onDown, true);
    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      document.removeEventListener('pointerdown', this.onDown, true);
      this.stop();
    });
  }

  // Griff und Kopf kleben genau dort, wo sie stehen; scrollt nur ein Teil des Sheets (Verlauf,
  // Chat), stehen sie ohnehin schon fest
  private pinHeads(): void {
    const heads = document.querySelectorAll<HTMLElement>(
      `${PANEL} .sheet-grip:not([data-pinned]), ${PANEL} .sheet-head:not([data-pinned])`,
    );
    for (const element of heads) {
      const scroller = element.parentElement;
      if (!scroller) continue;
      const style = getComputedStyle(scroller);
      element.dataset['pinned'] = '';
      if (style.overflowY !== 'auto' && style.overflowY !== 'scroll') continue;
      // „top“ beim Kleben zählt ab dem Innenabstand des Sheets
      const top =
        element.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top -
        scroller.clientTop -
        parseFloat(style.paddingTop) +
        scroller.scrollTop;
      element.style.setProperty('--sheet-sticky-top', `${Math.max(0, top)}px`);
      element.classList.add('sheet-sticky');
    }
  }

  private readonly onDown = (event: PointerEvent): void => {
    if (event.button !== 0 || this.drag) return;
    const target = event.target as HTMLElement | null;
    const pane = target?.closest<HTMLElement>(PANEL);
    if (!pane || !target?.closest(HEAD)) return;
    this.drag = {
      pane,
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
      moving: false,
    };
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onCancel);
  };

  private readonly onMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dy = event.clientY - drag.startY;
    if (!drag.moving && Math.abs(dy) < DRAG_START_PX) return;
    if (!drag.moving) {
      drag.moving = true;
      drag.pane.style.transition = 'none';
    }
    event.preventDefault();
    const dt = Math.max(1, event.timeStamp - drag.lastT);
    drag.velocity = (event.clientY - drag.lastY) / dt;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;
    // Nach oben nur ein wenig Gummiband
    drag.pane.style.transform = `translateY(${dy > 0 ? dy : dy / 6}px)`;
  };

  private readonly onUp = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dy = event.clientY - drag.startY;
    if (drag.moving) {
      // Der Klick nach dem Ziehen soll keinen Knopf im Kopf auslösen
      const swallow = (click: Event) => {
        // Nur den echten Klick des Fingers; den Schließ-Klick unten durchlassen
        if (!click.isTrusted) return;
        window.removeEventListener('click', swallow, true);
        click.stopPropagation();
        click.preventDefault();
      };
      window.addEventListener('click', swallow, true);
      setTimeout(() => window.removeEventListener('click', swallow, true), 300);

      if (dy > CLOSE_DRAG_PX || (dy > 20 && drag.velocity > CLOSE_VELOCITY)) {
        this.close(drag.pane);
      } else {
        drag.pane.style.transition = SNAP_BACK;
        drag.pane.style.transform = '';
      }
    }
    this.stop();
  };

  private readonly onCancel = (): void => {
    if (this.drag?.moving) {
      this.drag.pane.style.transition = SNAP_BACK;
      this.drag.pane.style.transform = '';
    }
    this.stop();
  };

  private stop(): void {
    this.drag = null;
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onCancel);
  }

  // Wie ein Tipp auf den abgedunkelten Hintergrund; das Sheet gleitet von hier aus weiter
  // nach unten
  private close(pane: HTMLElement): void {
    // Je nach CDK-Version liegt der Hintergrund direkt vor dem Sheet oder vor seiner Hülle
    const backdrop = [pane.previousElementSibling, pane.parentElement?.previousElementSibling].find(
      (element) => element?.classList.contains('cdk-overlay-backdrop'),
    );
    if (backdrop instanceof HTMLElement) {
      backdrop.click();
    } else {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }
  }
}
