import { Component, computed, Directive, ElementRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { FeedbackService } from '../services/feedback.service';

type Part = 'hour' | 'minute';

// Innerhalb davon (Anteil am Radius) zählt der innere Stundenring (13 bis 00)
const INNER_RING = 0.68;

/** Zeigerstellung zu einem Punkt; x und y ab der Mitte, auf den Radius bezogen (-1 bis 1). */
export function clockValue(part: Part, x: number, y: number): number {
  const turn = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
  if (part === 'minute') return Math.round(turn * 60) % 60;
  const step = Math.round(turn * 12) % 12;
  if (Math.hypot(x, y) < INNER_RING) return step ? step + 12 : 0;
  return step || 12;
}

const two = (value: number) => String(value).padStart(2, '0');

// Nachbau der Uhr von Android: erst Stunde, dann Minute, tippen oder den Zeiger ziehen; über die
// Tastatur unten links lässt sich die Zeit auch eintippen
@Component({
  selector: 'app-clock-dialog',
  imports: [MatIconModule],
  templateUrl: './clock-picker.html',
  styleUrl: './clock-picker.scss',
})
export class ClockDialog {
  private readonly feedback = inject(FeedbackService);
  readonly dialog = inject<MatDialogRef<ClockDialog, string>>(MatDialogRef);
  readonly typing = signal(false);
  readonly part = signal<Part>('hour');
  readonly hour = signal(0);
  readonly minute = signal(0);
  readonly two = two;

  readonly value = computed(() => (this.part() === 'hour' ? this.hour() : this.minute()));
  readonly inner = computed(
    () => this.part() === 'hour' && (this.hour() === 0 || this.hour() > 12),
  );
  readonly angle = computed(() => this.value() * (this.part() === 'hour' ? 30 : 6));
  readonly labels = computed(() => {
    const hours = this.part() === 'hour';
    return Array.from({ length: hours ? 24 : 12 }, (_, i) => {
      const inner = i >= 12;
      const value = hours ? (inner ? (i === 12 ? 0 : i) : i || 12) : i * 5;
      const turn = (i % 12) * (Math.PI / 6);
      const radius = inner ? 27 : 42;
      return {
        value,
        text: hours && value ? String(value) : two(value),
        inner,
        left: 50 + Math.sin(turn) * radius,
        top: 50 - Math.cos(turn) * radius,
      };
    });
  });

  constructor() {
    const start = /^(\d{2}):(\d{2})/.exec(inject<string>(MAT_DIALOG_DATA));
    const now = new Date();
    this.hour.set(start ? +start[1] : now.getHours());
    this.minute.set(start ? +start[2] : now.getMinutes());
  }

  drag(event: PointerEvent): void {
    const dial = event.currentTarget as HTMLElement;
    if (event.type === 'pointerdown') dial.setPointerCapture(event.pointerId);
    else if (!dial.hasPointerCapture(event.pointerId)) return;
    const box = dial.getBoundingClientRect();
    const radius = box.width / 2;
    this.set(
      clockValue(
        this.part(),
        (event.clientX - box.left - radius) / radius,
        (event.clientY - box.top - radius) / radius,
      ),
    );
  }

  // Nach der Stunde geht es von selbst mit der Minute weiter
  drop(): void {
    this.part.set('minute');
  }

  step(event: Event, by: number): void {
    event.preventDefault();
    const size = this.part() === 'hour' ? 24 : 60;
    this.set((this.value() + by + size) % size);
  }

  // Eintippen: Unmögliches (24 Uhr, 75 Minuten) wird nicht übernommen
  type(part: Part, event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    const value = +digits;
    if (digits && value < (part === 'hour' ? 24 : 60)) {
      (part === 'hour' ? this.hour : this.minute).set(value);
    }
    if (event.type === 'change') input.value = two(part === 'hour' ? this.hour() : this.minute());
  }

  confirm(): void {
    this.dialog.close(`${two(this.hour())}:${two(this.minute())}`);
  }

  private set(value: number): void {
    if (value === this.value()) return;
    (this.part() === 'hour' ? this.hour : this.minute).set(value);
    this.feedback.haptic('tick');
  }
}

// Android schneidet in seiner eigenen Uhr „Festlegen“ am rechten Rand ab, und eine Webseite kann
// daran nichts ändern: dort die eigene Uhr öffnen. Überall sonst bleibt die Auswahl des Geräts.
@Directive({
  selector: 'input[type=time][appClockPicker]',
  host: { '[readOnly]': 'android', '(click)': 'open()' },
})
export class ClockPicker {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly dialog = inject(MatDialog);
  // Schreibgeschützt öffnet Chrome seine Uhr nicht
  readonly android = /android/i.test(navigator.userAgent);

  open(): void {
    if (!this.android) return;
    this.dialog
      .open<ClockDialog, string, string>(ClockDialog, {
        data: this.input.value,
        panelClass: 'clock-dialog',
        maxWidth: '100vw',
        autoFocus: false,
        ariaLabel: 'Uhrzeit einstellen',
      })
      .afterClosed()
      .subscribe((time) => {
        // Leer heißt „Löschen“, undefined „Abbrechen“
        if (time === undefined || time === this.input.value) return;
        this.input.value = time;
        this.input.dispatchEvent(new Event('input', { bubbles: true }));
        this.input.dispatchEvent(new Event('change', { bubbles: true }));
      });
  }
}
