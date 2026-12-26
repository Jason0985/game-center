import { Component, computed, DestroyRef, effect, inject, Signal, untracked } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { supabase } from '../../../supabase.client';
import { openChipShare } from './chip-share';
import { formatClock } from './table.model';

// Glücksspiele: Mit 0 Chips ist man pleite, 500 neue gibt es erst zur Zeit refill_at
export const CHIP_MIN = 1;
// Geht die Uhr am Gerät vor, ist die Zeit auf dem Server noch nicht um: so lange später nochmal
const RETRY_MS = 10_000;

interface ChipPlayer {
  user_id: string;
  state: string;
  balance: number;
  refill_at: string | null;
}

// Verbleibende Wartezeit („12:34“, ab einer Stunde „5:12:34“)
export function refillClock(refillAt: string, now: number): string {
  const seconds = Math.max(0, Math.ceil((Date.parse(refillAt) - now) / 1000));
  if (seconds < 3600) return formatClock(seconds);
  const rest = formatClock(seconds % 3600).padStart(5, '0');
  return `${Math.floor(seconds / 3600)}:${rest}`;
}

export const refillTime = (refillAt: string): string =>
  new Date(refillAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

// Ist die Wartezeit um, füllt my_chips das Konto und den Platz am Tisch auf; danach neu laden.
// Nur im Injection Context.
export function injectChipRefill(options: {
  refillAt: Signal<string | null>;
  now: Signal<number>;
  refilled(): void;
}): void {
  let triedAt = 0;
  effect(() => {
    const at = options.refillAt();
    const now = options.now();
    if (!at || now < Date.parse(at) || now - triedAt < RETRY_MS) return;
    triedAt = now;
    void supabase.rpc('my_chips').then(({ error }) => {
      if (!error) options.refilled();
    });
  });
}

interface BrokeDialogData {
  refillAt: Signal<string | null>;
  now: Signal<number>;
  // Gäste können keine Chips geschenkt bekommen
  guest: Signal<boolean>;
}

@Component({
  selector: 'app-broke-dialog',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Du bist pleite</h2>
    <button type="button" class="ui-close" aria-label="Schließen" mat-dialog-close>
      <span class="material-symbols-rounded" aria-hidden="true">close</span>
    </button>
    <mat-dialog-content>
      @if (data.refillAt(); as at) {
        <p>
          Deine Chips sind aufgebraucht. Um {{ time(at) }} Uhr bekommst du 500 neue. Bis dahin setzt
          du aus.
        </p>
        <p class="clock" role="timer">
          <span class="material-symbols-rounded" aria-hidden="true">hourglass_top</span>
          {{ clock(at) }}
        </p>
        @if (!data.guest()) {
          <p class="ask">Nicht warten? Freunde und Mitspieler können dir Chips schenken.</p>
          <button type="button" class="ui-pill-btn" (click)="ask()">Um Chips bitten</button>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close>Zuschauen</button>
      <button mat-flat-button type="button" [mat-dialog-close]="true">Zurück zur Lobby</button>
    </mat-dialog-actions>
  `,
  styles: `
    p {
      margin: 0;
      line-height: 1.5;
    }

    .clock {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-top: 16px;
      color: var(--color-text);
      font-size: 28px;
      font-variant-numeric: tabular-nums;
      font-weight: 800;
    }

    .ask {
      margin: 16px 0 12px;
    }

    .ui-pill-btn {
      width: 100%;
      min-height: 44px;
    }

    .clock span {
      color: var(--table-gold, #f6c445);
    }
  `,
})
export class BrokeDialog {
  readonly data = inject<BrokeDialogData>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialog);
  readonly time = refillTime;

  constructor() {
    // Neue Chips sind da: Fenster geht von selbst zu
    const ref = inject(MatDialogRef<BrokeDialog>);
    effect(() => {
      if (!this.data.refillAt()) ref.close();
    });
  }

  ask(): void {
    openChipShare(this.dialog, { mode: 'ask' });
  }

  clock(at: string): string {
    return refillClock(at, this.data.now());
  }
}

// Jeder Bankrott meldet sich einmal, auch wenn man zwischendurch in der Lobby war
let shownFor: string | null = null;

// Pleite am Tisch: Wartezeit, Fenster und automatisches Auffüllen. Nur im Injection Context.
export function injectBroke(options: {
  game: Signal<{ status: string; players: readonly ChipPlayer[] } | null>;
  userId: Signal<string>;
  now: Signal<number>;
  guest: Signal<boolean>;
  reload(): void;
  toLobby(): void;
}) {
  const dialog = inject(MatDialog);
  const refillAt = computed(() => {
    const game = options.game();
    const me = game?.players.find((player) => player.user_id === options.userId());
    return game?.status === 'playing' && me?.state === 'active' && me.balance < CHIP_MIN
      ? me.refill_at
      : null;
  });
  injectChipRefill({ refillAt, now: options.now, refilled: options.reload });

  let ref: MatDialogRef<BrokeDialog, boolean> | null = null;
  inject(DestroyRef).onDestroy(() => ref?.close());

  return {
    refillAt,
    refillIn: computed(() => {
      const at = refillAt();
      return at ? refillClock(at, options.now()) : null;
    }),
    // Der Tisch meldet sich, wenn Kugel bzw. Dealer fertig sind
    show(): void {
      const at = untracked(refillAt);
      if (!at || at === shownFor) return;
      shownFor = at;
      ref = dialog.open<BrokeDialog, BrokeDialogData, boolean>(BrokeDialog, {
        data: { refillAt, now: options.now, guest: options.guest },
        maxWidth: 'min(92vw, 380px)',
      });
      ref.afterClosed().subscribe((toLobby) => {
        ref = null;
        if (toLobby) options.toLobby();
      });
    },
  };
}
