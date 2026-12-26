import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AppErrorService } from '../../../services/app-error.service';
import { PushService } from '../../../services/push.service';
import { SessionService } from '../../../services/session.service';
import { ToastService } from '../../../services/toast.service';
import { dueLabel } from '../reminders/reminder-time';
import { PushHint } from '../reminders/push-hint';
import { RemindersService } from '../reminders/reminders.service';

// Schalter unter dem Zeitplan: Push genau zur Abfahrt. Es gibt immer nur eine solche Erinnerung;
// für einen neuen Plan ersetzt sie die alte.
@Component({
  selector: 'app-departure-reminder',
  imports: [MatIconModule, PushHint, RouterLink],
  template: `
    <div class="ui-group ui-group--icons">
      @if (session.isLoggedIn()) {
        <button
          type="button"
          class="ui-row"
          role="switch"
          [attr.aria-checked]="on()"
          [disabled]="busy() || past() || reminders.loading()"
          (click)="toggle()"
        >
          <span class="ui-row-icon" style="--tile: var(--tile-orange)">
            <mat-icon aria-hidden="true">notifications_active</mat-icon>
          </span>
          <span class="ui-row-text">
            <span class="ui-row-title">{{ label() }}</span>
            <span class="ui-row-sub">{{ sub() }}</span>
          </span>
          <span
            class="ui-switch"
            [class.ui-switch--on]="on()"
            [class.ui-switch--disabled]="past()"
            aria-hidden="true"
          ></span>
        </button>
      } @else {
        <a class="ui-row" routerLink="/profile/auth">
          <span class="ui-row-icon" style="--tile: var(--tile-orange)">
            <mat-icon aria-hidden="true">notifications_active</mat-icon>
          </span>
          <span class="ui-row-text">
            <span class="ui-row-title">{{ label() }}</span>
            <span class="ui-row-sub">Mit Konto kommt eine Push-Nachricht</span>
          </span>
          <mat-icon class="ui-chevron" aria-hidden="true">chevron_right</mat-icon>
        </a>
      }
    </div>
    @if (on()) {
      <app-push-hint />
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 10px;
    }
    .ui-row-title,
    .ui-row-sub {
      white-space: normal;
    }
  `,
})
export class DepartureReminder {
  readonly session = inject(SessionService);
  readonly reminders = inject(RemindersService);
  private readonly push = inject(PushService);
  private readonly appErrors = inject(AppErrorService);
  private readonly toasts = inject(ToastService);

  readonly due = input.required<Date>();
  readonly label = input('Erinnern, wenn du losmusst');
  // Titel und Text der Push-Nachricht
  readonly title = input('Jetzt losfahren');
  readonly message = input.required<string>();

  readonly busy = signal(false);
  private readonly now = signal(new Date());
  readonly past = computed(() => this.due() <= this.now());
  private readonly current = computed(() => this.reminders.departure());
  readonly on = computed(() => {
    const current = this.current();
    return !!current && Date.parse(current.due_at) === this.due().getTime();
  });
  readonly sub = computed(() => {
    if (this.past()) return 'Die Zeit zum Losgehen ist schon vorbei';
    const text = `Push-Nachricht ${dueLabel(this.due(), this.now())}`;
    const current = this.current();
    return current && !this.on()
      ? `${text} – ersetzt die für ${dueLabel(new Date(current.due_at), this.now())}`
      : text;
  });

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    void this.reminders.load();
  }

  async toggle(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    const turnOn = !this.on();
    const current = this.current();
    const due = this.due();
    // Erst fragen: iPhone und Chrome erlauben die Abfrage nur direkt nach dem Tippen
    if (turnOn && this.push.state() === 'off') await this.push.enable();
    const result = turnOn
      ? await this.reminders.save(
          { title: this.title(), message: this.message(), due },
          current?.id ?? null,
          'departure',
        )
      : await this.reminders.remove(current!.id);
    this.busy.set(false);
    if (!result.ok) this.appErrors.report(result.message, { title: 'Erinnerung' });
    else if (turnOn) this.toasts.success(`Push kommt ${dueLabel(due, new Date())}`);
  }
}
