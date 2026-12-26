import { Component, computed, inject, Signal, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { CHIP_MIN } from './chip-refill';

export interface Chip {
  value: number;
  color: string;
}

// Alle Chipwerte, kleinster zuerst; je fünf Nachbarn haben verschiedene Farben
const COLORS = ['pink', 'green', 'blue', 'purple', 'orange'].map((name) => `var(--tile-${name})`);
export const CHIP_SCALE: readonly Chip[] = [
  1, 5, 10, 25, 100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000,
  10_000_000,
].map((value, i) => ({ value, color: COLORS[(i + 3) % COLORS.length] }));

const CHIP_MAX = 100_000_000;

// Farbe des größten Chips im Betrag
export const chipColor = (amount: number): string =>
  [...CHIP_SCALE].reverse().find((chip) => chip.value <= amount)?.color ?? CHIP_SCALE[0].color;

// Kurz für Chips: 50, 250, 1,2k, 15k, 1,5M
export function shortAmount(amount: number): string {
  if (amount < 1000) return String(amount);
  const [n, unit] = amount < 1_000_000 ? [amount / 1000, 'k'] : [amount / 1_000_000, 'M'];
  return `${n >= 10 ? Math.floor(n) : Math.floor(n * 10) / 10}${unit}`.replace('.', ',');
}

// Passende Chips: der größte ist höchstens limit, darunter die nächstkleineren
export function chipsFor(limit: number, count: number): Chip[] {
  const top = CHIP_SCALE.filter((chip) => chip.value <= limit).length;
  const start = Math.max(0, top - count);
  return CHIP_SCALE.slice(start, start + count);
}

// Eigene Werte aufräumen: ganze Zahlen ab dem Mindesteinsatz, ohne Doppelte, aufsteigend
export const cleanSteps = (values: readonly unknown[]): number[] =>
  [...new Set(values.map((value) => Math.floor(Number(value))))]
    .filter((value) => value >= CHIP_MIN && value <= CHIP_MAX)
    .sort((a, b) => a - b);

const storageKey = (game: string): string => `game-center-chips-${game}`;

function loadSteps(game: string): number[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(game)) ?? '[]');
    return Array.isArray(stored) ? cleanSteps(stored) : [];
  } catch {
    return [];
  }
}

function saveSteps(game: string, steps: number[]): void {
  try {
    if (steps.length) localStorage.setItem(storageKey(game), JSON.stringify(steps));
    else localStorage.removeItem(storageKey(game));
  } catch {
    // Ohne Speicher gelten die Werte nur bis zum Neuladen
  }
}

// Chips zur Auswahl: passend zum Guthaben oder selbst eingestellt (je Spiel am Gerät gemerkt).
// Reicht das Guthaben für keinen eigenen Chip, gelten die passenden. Nur im Injection Context.
export function injectChipPicks(options: {
  game: string;
  count: number;
  // Bis zu diesem Wert passen Chips zum Guthaben
  limit: Signal<number>;
  balance: Signal<number>;
}) {
  const dialog = inject(MatDialog);
  const steps = signal(loadSteps(options.game));
  const auto = computed(() => chipsFor(options.limit(), options.count));
  const chips = computed<Chip[]>(() => {
    const own = steps();
    return own.length && own[0] <= options.balance()
      ? own.map((value) => ({ value, color: chipColor(value) }))
      : auto();
  });

  return {
    chips,
    edit(): void {
      const current = steps();
      const values = Array.from(
        { length: options.count },
        (_, i) => (current.length ? current[i] : auto()[i]?.value) ?? null,
      );
      dialog
        .open<ChipStepsDialog, (number | null)[], number[]>(ChipStepsDialog, {
          data: values,
          maxWidth: 'min(92vw, 380px)',
          autoFocus: 'dialog',
        })
        .afterClosed()
        .subscribe((next) => {
          if (!next) return;
          steps.set(next);
          saveSteps(options.game, next);
        });
    },
  };
}

// Chipwerte selbst einstellen; Ergebnis leer = automatisch nach Guthaben
@Component({
  selector: 'app-chip-steps-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Chips anpassen</h2>
    <button type="button" class="ui-close" aria-label="Schließen" mat-dialog-close>
      <span class="material-symbols-rounded" aria-hidden="true">close</span>
    </button>
    <mat-dialog-content>
      <p>Lege fest, wie viel jeder Chip wert ist (ab 1). Leere Felder fallen weg.</p>
      <div class="steps">
        @for (value of values(); track $index) {
          <label>
            <span class="chip" [style.background]="colorOf(value)" aria-hidden="true"
              ><span>{{ value ? short(value) : '–' }}</span></span
            >
            <input
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              [attr.aria-label]="'Wert von Chip ' + ($index + 1)"
              [value]="value ?? ''"
              (input)="set($index, $any($event.target).value)"
              (keydown.enter)="save()"
            />
          </label>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="[]">Automatisch</button>
      <button mat-flat-button type="button" [disabled]="!steps().length" (click)="save()">
        Übernehmen
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    p {
      margin: 0 0 16px;
      line-height: 1.5;
    }

    .steps {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }

    label {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .chip {
      display: grid;
      flex: none;
      place-items: center;
      width: 44px;
      height: 44px;
      box-sizing: border-box;
      border: 4px dashed rgba(255, 255, 255, 0.7);
      border-radius: 50%;
      color: #ffffff;
      font-size: 12px;
      font-weight: 800;
      transition: background-color 200ms var(--ease-ios);
    }

    input {
      flex: 1;
      width: 100%;
      min-width: 0;
      height: 44px;
      box-sizing: border-box;
      padding: 0 14px;
      border: 1px solid var(--color-border-strong);
      border-radius: 12px;
      background: transparent;
      color: var(--color-text);
      font: inherit;
      font-size: 16px;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class ChipStepsDialog {
  private readonly ref = inject<MatDialogRef<ChipStepsDialog, number[]>>(MatDialogRef);
  readonly values = signal(inject<(number | null)[]>(MAT_DIALOG_DATA));
  readonly steps = computed(() => cleanSteps(this.values()));
  readonly short = shortAmount;
  readonly colorOf = (value: number | null): string => chipColor(value ?? 0);

  set(index: number, text: string): void {
    const value = Math.floor(Number(text)) || null;
    this.values.update((values) => values.map((old, i) => (i === index ? value : old)));
  }

  save(): void {
    if (this.steps().length) this.ref.close(this.steps());
  }
}
