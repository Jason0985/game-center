import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AppErrorService } from '../../../services/app-error.service';
import { PushService } from '../../../services/push.service';

// Hinweis, solange auf diesem Gerät keine Push-Nachrichten ankommen; mit Knopf zum Einschalten
@Component({
  selector: 'app-push-hint',
  imports: [MatIconModule],
  template: `
    @if (push.state() !== 'on') {
      <div class="hint" role="note">
        <mat-icon aria-hidden="true">notifications_off</mat-icon>
        <p>
          <strong>Auf diesem Gerät kommt keine Push an.</strong>
          {{ push.state() === 'off' ? 'Schalte Push-Nachrichten hier ein.' : push.hint() + '.' }}
        </p>
        @if (push.state() === 'off') {
          <button
            type="button"
            class="ui-pill-btn ui-pill-btn--filled"
            [disabled]="push.busy()"
            (click)="enable()"
          >
            Einschalten
          </button>
        }
      </div>
    }
  `,
  styles: `
    .hint {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--radius-medium);
      background: color-mix(in srgb, var(--tile-orange) 16%, var(--color-surface));
    }
    mat-icon {
      flex: none;
    }
    p {
      flex: 1;
      min-width: 0;
      margin: 0;
      font-size: 13px;
      line-height: 1.4;
    }
    strong {
      display: block;
    }
    button {
      flex: none;
    }
  `,
})
export class PushHint {
  readonly push = inject(PushService);
  private readonly appErrors = inject(AppErrorService);

  async enable(): Promise<void> {
    const result = await this.push.enable();
    if (!result.ok) this.appErrors.report(result.message, { title: 'Push-Nachrichten' });
  }
}
