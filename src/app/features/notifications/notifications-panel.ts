import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { NotificationsPanel } from '../../services/notifications-panel.service';
import { Notifications } from './notifications';

// Ab so weit nach oben gezogen schließt das Panel beim Loslassen
const CLOSE_DRAG_PX = 80;
// Fallback, falls transitionend ausbleibt (z. B. reduzierte Bewegung)
const CLOSE_FALLBACK_MS = 400;

// Mitteilungen als Panel von oben: fährt über die aktuelle Seite herunter und wieder hoch
// (Zurück-Knopf, Hochwischen am Griff, Tippen daneben, Zurück-Taste). Die Seite darunter
// bleibt stehen, auch die Tab-Leiste.
@Component({
  selector: 'app-notifications-panel',
  imports: [Notifications],
  template: `
    <button
      type="button"
      class="np-backdrop"
      [class.np-backdrop--shown]="shown()"
      aria-label="Mitteilungen schließen"
      tabindex="-1"
      (click)="panel.hide()"
    ></button>
    <section
      #sheet
      class="np-sheet"
      [class.np-sheet--shown]="shown()"
      [class.np-sheet--dragging]="dragY() !== null"
      [style.transform]="dragY() !== null ? 'translateY(' + dragY() + 'px)' : null"
      role="dialog"
      aria-modal="true"
      aria-label="Mitteilungen"
      (transitionend)="onTransitionEnd($event)"
    >
      <div class="np-scroll">
        <app-notifications />
      </div>
      <div
        class="np-grip-area"
        aria-hidden="true"
        (pointerdown)="dragStart($event)"
        (pointermove)="dragMove($event)"
        (pointerup)="dragEnd()"
        (pointercancel)="dragEnd()"
      >
        <span class="np-grip"></span>
      </div>
    </section>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 900; /* über Kopf und Tab-Leiste, unter Dialogen (1000) und Toasts (1100) */
      display: block;
    }
    .np-backdrop {
      position: absolute;
      inset: 0;
      padding: 0;
      border: 0;
      background: var(--color-overlay-dim, rgba(0, 0, 0, 0.45));
      /* Wie bei den Sheets (Direktvergleich usw.): abdunkeln und unscharf; blendet mit der
         Deckkraft weich ein und aus */
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      opacity: 0;
      transition: opacity 0.3s ease;
      cursor: default;
    }
    .np-backdrop--shown {
      opacity: 1;
    }
    .np-sheet {
      position: absolute;
      top: 0;
      right: 0;
      left: 0;
      display: flex;
      flex-direction: column;
      max-height: calc(100dvh - 48px);
      box-sizing: border-box;
      padding-top: env(safe-area-inset-top, 0px);
      border-radius: 0 0 24px 24px;
      background: var(--color-background);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.4);
      transform: translateY(-105%);
      transition: transform 0.32s cubic-bezier(0.32, 0.72, 0, 1);
      will-change: transform;
    }
    .np-sheet--shown {
      transform: translateY(0);
    }
    .np-sheet--dragging {
      transition: none;
    }
    .np-scroll {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    .np-grip-area {
      flex: none;
      display: grid;
      place-items: center;
      height: 28px;
      touch-action: none;
      cursor: grab;
    }
    .np-grip {
      width: 40px;
      height: 5px;
      border-radius: 3px;
      background: var(--color-border-strong);
    }
    @media (prefers-reduced-motion: reduce) {
      .np-backdrop,
      .np-sheet {
        transition: none;
      }
    }
  `,
})
export class NotificationsPanelView {
  readonly panel = inject(NotificationsPanel);
  private readonly sheet = viewChild.required<ElementRef<HTMLElement>>('sheet');

  // Erst nach dem ersten Bild einblenden, damit es von oben hereinfährt
  readonly shown = signal(false);
  // Beim Ziehen: Versatz nach oben (≤ 0), sonst null
  readonly dragY = signal<number | null>(null);
  private dragFrom = 0;
  private closeTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => requestAnimationFrame(() => this.shown.set(true)));

    // Hochfahren, sobald der Service „closing“ meldet
    effect(() => {
      if (this.panel.state() !== 'closing') return;
      this.shown.set(false);
      this.dragY.set(null);
      clearTimeout(this.closeTimer);
      this.closeTimer = setTimeout(() => this.panel.finishClosing(), CLOSE_FALLBACK_MS);
    });

    // Die Seite darunter scrollt nicht mit
    const root = document.documentElement;
    root.classList.add('notifications-panel-open');

    // Navigiert man aus dem Panel heraus (Einladung annehmen, Link), ist es sofort zu
    const subscription = inject(Router).events.subscribe((event) => {
      if (event instanceof NavigationStart && event.url.split(/[?#]/)[0] !== '/notifications') {
        this.panel.closeNow();
      }
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.closeTimer);
      subscription.unsubscribe();
      root.classList.remove('notifications-panel-open');
    });
  }

  onTransitionEnd(event: TransitionEvent): void {
    if (event.target === this.sheet().nativeElement && event.propertyName === 'transform') {
      if (this.panel.state() === 'closing') this.panel.finishClosing();
    }
  }

  dragStart(event: PointerEvent): void {
    if (this.panel.state() !== 'open') return;
    this.dragFrom = event.clientY;
    this.dragY.set(0);
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  dragMove(event: PointerEvent): void {
    if (this.dragY() === null) return;
    // Nur nach oben; nach unten gibt es kaum nach
    const delta = event.clientY - this.dragFrom;
    this.dragY.set(delta < 0 ? delta : delta / 6);
  }

  dragEnd(): void {
    const dragged = this.dragY();
    if (dragged === null) return;
    if (dragged < -CLOSE_DRAG_PX) {
      this.panel.hide();
    } else {
      this.dragY.set(null);
    }
  }
}
