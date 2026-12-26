import { Component, computed, inject, signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { compareSetups, F1Setup, parseSetup, SetupKind } from '../setup.model';

export interface SetupPasteSheetData {
  country: string;
  kind: SetupKind;
  existing: Partial<Record<SetupKind, boolean>>;
}

// setup null: Setup dieser Art entfernen
export interface SetupPasteResult {
  kind: SetupKind;
  setup: F1Setup | null;
}

// Setup aus Discord einfügen: Art wählen, Text einfügen, Vorschau prüfen, speichern
@Component({
  selector: 'app-setup-paste-sheet',
  template: `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2>Setup einfügen</h2>
      <button type="button" class="ui-close" aria-label="Schließen" (click)="sheet.dismiss()">
        <span class="material-symbols-rounded" aria-hidden="true">close</span>
      </button>
    </div>

    <div class="ui-segmented" role="group" aria-label="Art des Setups">
      <button type="button" [attr.aria-pressed]="kind() === 'quali'" (click)="kind.set('quali')">
        Qualifying
      </button>
      <button type="button" [attr.aria-pressed]="kind() === 'race'" (click)="kind.set('race')">
        Rennen
      </button>
    </div>

    <textarea
      rows="6"
      autocomplete="off"
      spellcheck="false"
      aria-label="Setup aus Discord"
      [placeholder]="placeholder"
      [value]="text()"
      (input)="text.set($any($event.target).value)"
    ></textarea>

    @if (setup(); as parsed) {
      <dl class="preview ui-fade-in" aria-live="polite">
        @for (row of rows(); track row.label) {
          <dt>{{ row.label }}</dt>
          <dd>{{ row[kind()] }}</dd>
        }
        @if (parsed.note) {
          <dt>Notiz</dt>
          <dd>{{ parsed.note }}</dd>
        }
      </dl>
    } @else {
      <p class="hint" aria-live="polite">
        @if (text().trim()) {
          Das passt noch nicht: Aero, Differential, Geometrie, Aufhängung, Bremsen und Reifendruck
          in dieser Reihenfolge.
        } @else {
          Nachricht aus Discord kopieren und hier einfügen. Zwei Reifendrücke gelten vorne/hinten,
          vier für jeden Reifen einzeln.
        }
      </p>
    }

    <button type="button" class="ui-btn" [disabled]="!setup()" (click)="save()">
      {{ kind() === 'quali' ? 'Quali-Setup' : 'Renn-Setup' }} speichern
    </button>
    @if (data.existing[kind()]) {
      <button type="button" class="remove" (click)="remove()">
        {{ kind() === 'quali' ? 'Quali-Setup' : 'Renn-Setup' }} entfernen
      </button>
    }
  `,
  styles: `
    :host {
      --sheet-gap: 16px;

      display: flex;
      flex-direction: column;
      gap: 16px;
      box-sizing: border-box;
      max-height: 88dvh;
      padding: 8px 16px calc(24px + env(safe-area-inset-bottom, 0px));
      overflow-y: auto;
      color: var(--color-text);
      font-family: var(--font-sans);
      letter-spacing: normal;
    }

    .remove {
      min-height: 44px;
      padding: 0 6px;
      border: 0;
      background: none;
      font: inherit;
      font-size: 17px;
      cursor: pointer;
    }

    .remove {
      align-self: center;
      margin-top: -8px;
      color: var(--color-danger-light);
    }

    textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 12px 14px;
      border: 2px solid transparent;
      border-radius: var(--radius-medium);
      background: var(--color-surface-raised);
      color: var(--color-text);
      font: inherit;
      font-family: var(--font-mono, ui-monospace, monospace);
      font-size: 16px;
      line-height: 1.45;
      resize: vertical;
    }

    textarea:focus {
      border-color: var(--color-primary-light);
      outline: 0;
    }

    .preview {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 8px 16px;
      margin: 0;
      font-size: 15px;
    }

    .preview dt {
      color: var(--color-text-muted);
    }

    .preview dd {
      margin: 0;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    .hint {
      margin: 0;
      color: var(--color-text-muted);
      font-size: 14px;
      line-height: 1.4;
    }
  `,
})
export class SetupPasteSheet {
  readonly data = inject<SetupPasteSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject<MatBottomSheetRef<SetupPasteSheet, SetupPasteResult>>(MatBottomSheetRef);
  readonly placeholder = '50-7\n100-100\nLLLL\n41-41-1-15-24-42\n57-100\n27.0-20.5';

  readonly kind = signal<SetupKind>(this.data.kind);
  readonly text = signal('');
  readonly setup = computed(() => parseSetup(this.text()));
  readonly rows = computed(() => {
    const setup = this.setup();
    return setup ? compareSetups({ quali: setup, race: setup }) : [];
  });

  save(): void {
    const setup = this.setup();
    if (setup) this.sheet.dismiss({ kind: this.kind(), setup });
  }

  remove(): void {
    this.sheet.dismiss({ kind: this.kind(), setup: null });
  }
}
