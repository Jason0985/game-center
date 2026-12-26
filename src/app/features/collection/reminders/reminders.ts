import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AppErrorService } from '../../../services/app-error.service';
import { SessionService } from '../../../services/session.service';
import { ActionResult } from '../../../services/supabase-errors';
import { ToastService } from '../../../services/toast.service';
import { ClockPicker } from '../../../ui/clock-picker';
import { SkeletonRows } from '../../../ui/skeleton-rows';
import { PushHint } from './push-hint';
import { dateValue, dueLabel, quickTimes, timeValue, toDate } from './reminder-time';
import { Reminder, RemindersService } from './reminders.service';

// Eigene Push-Nachrichten: Text und Zeitpunkt wählen, die Datenbank schickt sie auf die Minute
@Component({
  selector: 'app-reminders',
  imports: [ClockPicker, MatIconModule, PushHint, RouterLink, SkeletonRows],
  templateUrl: './reminders.html',
  styleUrl: './reminders.scss',
})
export class Reminders {
  readonly session = inject(SessionService);
  readonly reminders = inject(RemindersService);
  private readonly appErrors = inject(AppErrorService);
  private readonly toasts = inject(ToastService);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  readonly now = signal(new Date());
  readonly title = signal('');
  readonly message = signal('');
  readonly date = signal('');
  readonly time = signal('');
  // Gerade bearbeitete Erinnerung
  readonly editing = signal<string | null>(null);
  readonly busy = signal(false);

  readonly minDate = computed(() => dateValue(this.now()));
  readonly quick = computed(() => quickTimes(this.now()));
  readonly due = computed(() => toDate(this.date(), this.time()));
  readonly past = computed(() => !!this.due() && this.due()! <= this.now());
  readonly dueText = computed(() => (this.due() ? dueLabel(this.due()!, this.now()) : ''));
  readonly canSave = computed(
    () => !!this.title().trim() && !!this.due() && !this.past() && !this.busy(),
  );
  readonly rows = computed(() =>
    this.reminders.items().map((item) => ({
      item,
      when: dueLabel(new Date(item.due_at), this.now()),
    })),
  );

  constructor() {
    const timer = setInterval(() => this.now.set(new Date()), 15_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    void this.reminders.load();
    this.reset();
  }

  pick(due: Date): void {
    this.date.set(dateValue(due));
    this.time.set(timeValue(due));
  }

  isPicked(due: Date): boolean {
    return this.date() === dateValue(due) && this.time() === timeValue(due);
  }

  edit(item: Reminder): void {
    this.editing.set(item.id);
    this.title.set(item.title);
    this.message.set(item.message);
    this.pick(new Date(item.due_at));
    this.titleInput()?.nativeElement.focus();
  }

  reset(): void {
    this.editing.set(null);
    this.title.set('');
    this.message.set('');
    this.pick(new Date(new Date().setHours(36, 0, 0, 0)));
  }

  async save(event: Event): Promise<void> {
    event.preventDefault();
    this.now.set(new Date());
    const due = this.due();
    if (!this.canSave() || !due) return;
    const draft = { title: this.title(), message: this.message(), due };
    if (await this.run(() => this.reminders.save(draft, this.editing()))) {
      this.toasts.success(`Push kommt ${dueLabel(due, this.now())}`);
      this.reset();
    }
  }

  async remove(item: Reminder): Promise<void> {
    if (await this.run(() => this.reminders.remove(item.id))) {
      if (this.editing() === item.id) this.reset();
    }
  }

  private async run(action: () => Promise<ActionResult>): Promise<boolean> {
    if (this.busy()) return false;
    this.busy.set(true);
    const result = await action();
    this.busy.set(false);
    if (!result.ok) this.appErrors.report(result.message, { title: 'Erinnerungen' });
    return result.ok;
  }
}
