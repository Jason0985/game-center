import { Component, inject } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import { compoundTyres } from '../tyres';

export interface TrackInfoSheetData {
  country: string;
  laps: number;
  qualiTime: string | null;
  // Gute Q-Zeit selbst eingetragen (Stift oben rechts)
  qualiTimeOwn: boolean;
  compounds: string;
}

// Allgemeine Infos zur Strecke hinter dem i oben rechts; Reifenmischungen klappen auf
@Component({
  selector: 'app-track-info-sheet',
  imports: [MatIcon],
  template: `
    <div class="sheet-grip" aria-hidden="true"></div>
    <div class="sheet-head">
      <h2>{{ data.country }}</h2>
      <button type="button" class="done" (click)="sheet.dismiss()">Fertig</button>
    </div>
    <div class="group">
      <details class="row-details">
        <summary class="row">
          <span class="label">Reifenmischungen</span>
          <strong>{{ data.compounds }}</strong>
          <mat-icon class="chevron" aria-hidden="true">expand_more</mat-icon>
        </summary>
        <ul class="tyres" aria-label="Optimale Temperatur je Mischung">
          @for (tyre of tyres; track tyre.compound) {
            <li class="tyre">
              <svg class="tyre-icon" viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="19" class="tyre-rubber" />
                <circle
                  cx="20"
                  cy="20"
                  r="14"
                  fill="none"
                  [class]="'tyre-band tyre-band--' + tyre.kind"
                />
                <circle cx="20" cy="20" r="9.5" class="tyre-rim" />
                <circle cx="20" cy="20" r="3" class="tyre-hub" />
              </svg>
              <span class="tyre-name">
                <strong>{{ tyre.compound }}</strong>
                <small>{{ tyre.label }}</small>
              </span>
              <span class="tyre-temp">
                <small>optimal</small>
                <strong>{{ tyre.temperature ?? '—' }}</strong>
              </span>
            </li>
          }
        </ul>
      </details>
      <div class="row">
        <span class="label">50 % Rennen</span>
        <strong>{{ data.laps }} Runden</strong>
      </div>
      <div class="row">
        <span class="label">Gute Q-Zeit</span>
        <strong [class.own]="data.qualiTimeOwn">{{ data.qualiTime || '—' }}</strong>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 14px;
      box-sizing: border-box;
      max-height: 88dvh;
      padding: 8px 16px calc(24px + env(safe-area-inset-bottom, 0px));
      overflow-y: auto;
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

    .group {
      border-radius: var(--radius-medium);
      background: var(--color-surface-raised);
      overflow: hidden;
    }

    .group > * + * {
      border-top: 1px solid var(--color-border);
    }

    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 48px;
      padding: 0 16px;
      font-size: 16px;
    }

    .row strong {
      margin-left: auto;
      font-variant-numeric: tabular-nums;
    }

    .label {
      color: var(--color-text-muted);
    }

    summary.row {
      list-style: none;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--transition-fast);
    }

    summary.row::-webkit-details-marker {
      display: none;
    }

    summary.row:active {
      background: var(--color-white-06);
    }

    summary strong {
      margin-left: auto;
    }

    .chevron {
      width: 22px;
      height: 22px;
      margin-right: -4px;
      color: var(--color-text-subtle);
      font-size: 22px;
      transition: rotate 280ms var(--ease-ios);
    }

    details[open] .chevron {
      rotate: 180deg;
    }

    .tyres {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin: 0;
      padding: 0 12px 10px;
      list-style: none;
    }

    .tyre {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 4px;
    }

    .tyre-icon {
      flex: none;
      width: 36px;
      height: 36px;
    }

    .tyre-rubber {
      fill: #1b1b20;
      stroke: #3a3a44;
      stroke-width: 1;
    }

    .tyre-band {
      stroke-width: 3.2;
    }

    .tyre-band--soft {
      stroke: #e8333a;
    }

    .tyre-band--medium {
      stroke: #f5c400;
    }

    .tyre-band--hard {
      stroke: #f2f2f2;
    }

    .tyre-rim {
      fill: #2b2b33;
    }

    .tyre-hub {
      fill: #8a8a96;
    }

    .tyre-name,
    .tyre-temp {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }

    .tyre-name strong {
      font-size: 16px;
    }

    .tyre-temp {
      align-items: flex-end;
      margin-left: auto;
    }

    .tyre-temp strong {
      font-size: 16px;
      font-variant-numeric: tabular-nums;
    }

    small {
      color: var(--color-text-subtle);
      font-size: 12px;
    }

    .own {
      color: var(--color-success-light);
    }
  `,
})
export class TrackInfoSheet {
  readonly data = inject<TrackInfoSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);
  readonly tyres = compoundTyres(this.data.compounds);
}
