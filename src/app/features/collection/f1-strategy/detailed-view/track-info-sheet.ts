import { Component, inject } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';

export interface TrackInfoSheetData {
  country: string;
  laps: number;
  qualiTime: string | null;
  // Gute Q-Zeit selbst eingetragen (Stift oben rechts)
  qualiTimeOwn: boolean;
  compounds: string;
}

// Allgemeine Infos zur Strecke hinter dem i oben rechts
@Component({
  selector: 'app-track-info-sheet',
  template: `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2>{{ data.country }}</h2>
      <button type="button" class="done" (click)="sheet.dismiss()">Fertig</button>
    </div>
    <dl>
      <dt>Reifenmischungen</dt>
      <dd>{{ data.compounds }}</dd>
      <dt>50 % Rennen</dt>
      <dd>{{ data.laps }} Runden</dd>
      <dt>Gute Q-Zeit</dt>
      <dd [class.own]="data.qualiTimeOwn">{{ data.qualiTime || '—' }}</dd>
    </dl>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
      box-sizing: border-box;
      padding: 8px 16px calc(24px + env(safe-area-inset-bottom, 0px));
      color: var(--color-text);
      font-family: var(--font-sans);
      letter-spacing: normal;
    }

    .done {
      min-height: 44px;
      margin-right: -6px;
      padding: 0 6px;
      border: 0;
      background: none;
      color: var(--color-primary-light);
      font: inherit;
      font-size: 17px;
      font-weight: 600;
      cursor: pointer;
    }

    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      margin: 0;
      border-radius: var(--radius-medium);
      background: var(--color-surface-raised);
    }

    dt,
    dd {
      padding: 13px 16px;
      font-size: 16px;
    }

    dt:not(:first-of-type),
    dd:not(:first-of-type) {
      border-top: 1px solid var(--color-border);
    }

    dt {
      color: var(--color-text-muted);
    }

    dd {
      margin: 0;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }

    .own {
      color: var(--color-success-light);
    }
  `,
})
export class TrackInfoSheet {
  readonly data = inject<TrackInfoSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);
}
