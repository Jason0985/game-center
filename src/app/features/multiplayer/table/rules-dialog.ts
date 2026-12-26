import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

export interface RulesDialogData {
  title: string;
  rules: string[];
}

// Kurzregeln für das ⋮-Menü im Spiel
@Component({
  selector: 'app-rules-dialog',
  imports: [MatDialogModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <button type="button" class="ui-close" aria-label="Schließen" mat-dialog-close>
      <span class="material-symbols-rounded" aria-hidden="true">close</span>
    </button>
    <mat-dialog-content>
      <ul>
        @for (rule of data.rules; track $index) {
          <li>{{ rule }}</li>
        }
      </ul>
    </mat-dialog-content>
  `,
  styles: `
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding-left: 18px;
      font-size: 14px;
      line-height: 1.5;
    }
  `,
})
export class RulesDialog {
  readonly data = inject<RulesDialogData>(MAT_DIALOG_DATA);
}
