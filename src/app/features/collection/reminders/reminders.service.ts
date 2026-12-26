import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { supabase } from '../../../supabase.client';
import { NotificationsService } from '../../../services/notifications.service';
import { SessionService } from '../../../services/session.service';
import { ActionResult, describeSupabaseError } from '../../../services/supabase-errors';

export interface Reminder {
  id: string;
  title: string;
  message: string;
  due_at: string;
  // departure: „Jetzt losfahren“ aus dem Ankunftsplaner (höchstens eine offene)
  source: 'custom' | 'departure';
}

export type ReminderDraft = Pick<Reminder, 'title' | 'message'> & { due: Date };

const COLUMNS = 'id, title, message, due_at, source';

// Offene Erinnerungen des Kontos. Verschickt werden sie von der Datenbank (_reminders_cron)
@Injectable({ providedIn: 'root' })
export class RemindersService {
  private readonly session = inject(SessionService);
  readonly items = signal<Reminder[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly departure = computed(
    () => this.items().find((item) => item.source === 'departure') ?? null,
  );
  private userId: string | null = null;

  constructor() {
    const userId = computed(() => (this.session.isLoggedIn() ? this.session.user()!.id : null));
    effect(() => {
      this.userId = userId();
      this.items.set([]);
      this.loading.set(true);
      if (this.userId) void this.load();
    });
    // Gerade verschickt: aus der Liste nehmen
    inject(NotificationsService)
      .incoming.pipe(takeUntilDestroyed())
      .subscribe((item) => item.type === 'reminder' && void this.load());
  }

  async load(): Promise<void> {
    const userId = this.userId;
    if (!userId) return;
    const { data, error } = await supabase
      .from('reminders')
      .select(COLUMNS)
      .is('sent_at', null)
      .order('due_at');
    if (this.userId !== userId) return;
    this.loading.set(false);
    this.error.set(error ? describeSupabaseError(error) : '');
    if (!error) this.items.set(data as Reminder[]);
  }

  // id: bestehende ändern
  async save(
    draft: ReminderDraft,
    id: string | null = null,
    source: Reminder['source'] = 'custom',
  ): Promise<ActionResult> {
    const row = {
      title: draft.title.trim(),
      message: draft.message.trim(),
      due_at: draft.due.toISOString(),
    };
    const { data, error } = id
      ? await supabase.from('reminders').update(row).eq('id', id).select(COLUMNS)
      : await supabase
          .from('reminders')
          .insert({ ...row, source })
          .select(COLUMNS);
    await this.load();
    if (error) return { ok: false, message: describeSupabaseError(error) };
    return data?.length
      ? { ok: true }
      : { ok: false, message: 'Diese Erinnerung wurde schon verschickt.' };
  }

  async remove(id: string): Promise<ActionResult> {
    const { error } = await supabase.from('reminders').delete().eq('id', id);
    await this.load();
    return error ? { ok: false, message: describeSupabaseError(error) } : { ok: true };
  }
}
