import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { FeedbackService } from '../../../services/feedback.service';
import { ToastService } from '../../../services/toast.service';
import { supabase } from '../../../supabase.client';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { lobbyFailure } from '../multiplayer-lobby.service';

// So viel behält man beim Schenken mindestens (wie in der Datenbank)
const KEEP = 1;
const MIN = 1;
const PICKS = [
  1, 5, 10, 50, 100, 500, 1_000, 5_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 10_000_000,
];
const ASK_PICKS = [100, 500, 1_000, 5_000];

export type ChipShareMode = 'give' | 'ask';

export interface ChipShareData {
  mode: ChipShareMode;
  // Schon ausgewählt (z. B. aus dem Direktvergleich)
  userId?: string;
}

interface Contact {
  user_id: string;
  name: string;
  username: string;
  in_lobby: boolean;
}

export const chipText = (amount: number): string => amount.toLocaleString('de-DE');

// Schnellwahl beim Schenken: die vier größten runden Beträge, die man sich leisten kann
export const givePicks = (max: number): number[] => PICKS.filter((value) => value <= max).slice(-4);

// Freunden oder Leuten in der Lobby Chips schenken oder sie darum bitten.
// Ergebnis true, wenn etwas verschenkt oder angefragt wurde.
@Component({
  selector: 'app-chip-share-dialog',
  imports: [AvatarColorPipe, InitialsPipe, MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ mode() === 'give' ? 'Chips schenken' : 'Um Chips bitten' }}</h2>
    <button type="button" class="ui-close" aria-label="Schließen" mat-dialog-close>
      <span class="material-symbols-rounded" aria-hidden="true">close</span>
    </button>
    <mat-dialog-content>
      <div class="ui-segmented" role="group" aria-label="Schenken oder bitten">
        <button type="button" [attr.aria-pressed]="mode() === 'give'" (click)="switchTo('give')">
          Schenken
        </button>
        <button type="button" [attr.aria-pressed]="mode() === 'ask'" (click)="switchTo('ask')">
          Bitten
        </button>
      </div>

      @if (contacts(); as list) {
        @if (list.length) {
          <div
            class="people"
            role="radiogroup"
            [attr.aria-label]="mode() === 'give' ? 'An wen?' : 'Wen?'"
          >
            @for (person of list; track person.user_id) {
              <button
                type="button"
                class="person"
                role="radio"
                [attr.aria-checked]="selected() === person.user_id"
                (click)="selected.set(person.user_id)"
              >
                <span class="avatar" [style.--avatar]="person.username | avatarColor">{{
                  person.name | initials
                }}</span>
                <span class="who">
                  <strong>{{ person.name }}</strong>
                  <span>{{ person.in_lobby ? 'In deiner Lobby' : '@' + person.username }}</span>
                </span>
                <span class="dot" aria-hidden="true"></span>
              </button>
            }
          </div>

          <div class="picks" role="group" aria-label="Betrag">
            @for (value of picks(); track value) {
              <button
                type="button"
                [attr.aria-pressed]="amount() === value"
                (click)="amount.set(value)"
              >
                {{ text(value) }}
              </button>
            }
          </div>
          <label class="amount">
            <span>Eigener Betrag</span>
            <input
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              [value]="amount() ?? ''"
              (input)="setAmount($any($event.target).value)"
              (keydown.enter)="send()"
            />
          </label>
          <p class="hint">
            @if (mode() === 'give') {
              Du hast {{ text(balance()) }} Chips. Mindestens 1 Chip bleibt bei dir.
            } @else {
              Die Person bekommt eine Mitteilung und kann dir die Chips dort schenken.
            }
          </p>
        } @else {
          <p class="empty">
            Hier ist noch niemand. Füge im Profil Freunde hinzu oder spiele mit jemandem in einer
            Lobby. Gäste können keine Chips bekommen.
          </p>
        }
      } @else if (!error()) {
        <div class="ui-skeleton loading" aria-label="Wird geladen"></div>
      }
      @if (error(); as message) {
        <p class="error" role="alert">{{ message }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button type="button" [disabled]="!valid() || busy()" (click)="send()">
        {{ valid() ? text(amount()!) + ' ' : '' }}{{ mode() === 'give' ? 'schenken' : 'anfragen' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .ui-segmented,
    .picks {
      flex: none;
    }

    .people {
      display: flex;
      flex: none;
      flex-direction: column;
      max-height: 184px;
      overflow-y: auto;
      border-radius: var(--radius-large);
      background: var(--color-fill);
    }

    .person {
      display: flex;
      flex: none;
      align-items: center;
      gap: 12px;
      min-height: 56px;
      padding: 6px 14px;
      border: 0;
      background: none;
      color: var(--color-text);
      font: inherit;
      text-align: left;
      cursor: pointer;
      transition: background-color 180ms var(--ease-ios);
    }

    .person:active {
      background: var(--color-fill);
    }

    .avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: var(--avatar);
      color: #fff;
      font-size: 14px;
      font-weight: 700;
    }

    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      line-height: 1.3;
    }

    .who > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .who span,
    .hint,
    .empty {
      color: var(--color-text-muted);
      font-size: 13px;
    }

    .dot {
      flex: none;
      width: 22px;
      height: 22px;
      box-sizing: border-box;
      border: 2px solid var(--color-text-muted);
      border-radius: 50%;
      transition:
        border-width 280ms var(--ease-spring),
        border-color 180ms var(--ease-ios);
    }

    .person[aria-checked='true'] .dot {
      border-width: 7px;
      border-color: var(--color-primary-light);
    }

    .picks {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }

    .picks button {
      min-height: 44px;
      padding: 0 2px;
      border: 1.5px solid transparent;
      border-radius: 14px;
      background: var(--color-fill);
      color: var(--color-text);
      font: inherit;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
      transition:
        scale 300ms var(--ease-spring),
        border-color 180ms var(--ease-ios);
    }

    .picks button:active {
      scale: 0.95;
      transition-duration: 90ms;
    }

    .picks button[aria-pressed='true'] {
      border-color: var(--color-primary-light);
    }

    .amount {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 14px;
    }

    .amount input {
      width: 140px;
      height: 44px;
      box-sizing: border-box;
      padding: 0 12px;
      border: 1px solid var(--color-border);
      border-radius: 14px;
      background: transparent;
      color: var(--color-text);
      font: inherit;
      font-size: 16px;
      font-weight: 700;
      text-align: right;
    }

    p {
      margin: 0;
      line-height: 1.45;
    }

    .error {
      color: var(--color-danger-light);
      font-size: 14px;
      font-weight: 600;
    }

    .loading {
      height: 184px;
      border-radius: var(--radius-large);
    }
  `,
})
export class ChipShareDialog {
  private readonly ref = inject<MatDialogRef<ChipShareDialog, boolean>>(MatDialogRef);
  private readonly toast = inject(ToastService);
  private readonly feedback = inject(FeedbackService);
  private readonly data = inject<ChipShareData>(MAT_DIALOG_DATA);

  readonly mode = signal<ChipShareMode>(this.data.mode);
  // null = lädt noch
  readonly contacts = signal<Contact[] | null>(null);
  readonly balance = signal(0);
  readonly selected = signal<string | null>(null);
  readonly amount = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  readonly text = chipText;

  readonly max = computed(() => Math.max(0, this.balance() - KEEP));
  readonly picks = computed(() => (this.mode() === 'give' ? givePicks(this.max()) : ASK_PICKS));
  readonly valid = computed(() => {
    const amount = this.amount();
    return (
      !!this.selected() &&
      amount !== null &&
      amount >= MIN &&
      amount <= (this.mode() === 'give' ? this.max() : 1_000_000_000)
    );
  });

  constructor() {
    void this.load();
  }

  switchTo(mode: ChipShareMode): void {
    if (mode === this.mode()) return;
    this.mode.set(mode);
    this.amount.set(null);
    this.error.set(null);
  }

  setAmount(value: string): void {
    this.amount.set(Math.floor(Number(value)) || null);
  }

  async send(): Promise<void> {
    const person = this.contacts()?.find((contact) => contact.user_id === this.selected());
    const amount = this.amount();
    if (!person || !amount || !this.valid() || this.busy()) return;

    const give = this.mode() === 'give';
    this.busy.set(true);
    this.error.set(null);
    const { error } = await supabase.rpc(give ? 'send_chips' : 'request_chips', {
      p_user_id: person.user_id,
      p_amount: amount,
    });
    this.busy.set(false);
    if (error) {
      this.feedback.haptic('warning');
      this.error.set(lobbyFailure('Chips konnten nicht verschickt werden.', error).message);
      return;
    }
    this.feedback.haptic('success');
    this.toast.success(
      give ? 'Chips verschenkt' : 'Anfrage geschickt',
      give
        ? `${person.name} bekommt ${chipText(amount)} Chips von dir.`
        : `${person.name} kann dir jetzt ${chipText(amount)} Chips schenken.`,
    );
    this.ref.close(true);
  }

  private async load(): Promise<void> {
    const { data, error } = await supabase.rpc('chip_contacts');
    if (error) {
      this.error.set(lobbyFailure('Kontakte konnten nicht geladen werden.', error).message);
      return;
    }
    const { balance, contacts } = data as { balance: number; contacts: Contact[] };
    this.balance.set(balance);
    this.contacts.set(contacts);
    const known = contacts.some((contact) => contact.user_id === this.data.userId);
    if (known) this.selected.set(this.data.userId!);
    else if (contacts.length === 1) this.selected.set(contacts[0].user_id);
  }
}

export function openChipShare(
  dialog: MatDialog,
  data: ChipShareData,
): MatDialogRef<ChipShareDialog, boolean> {
  return dialog.open<ChipShareDialog, ChipShareData, boolean>(ChipShareDialog, {
    data,
    width: '400px',
    maxWidth: '92vw',
    autoFocus: 'dialog',
  });
}
