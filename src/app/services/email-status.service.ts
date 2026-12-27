import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { appUrl } from '../app-url';
import { OPENED_FROM_EMAIL_LINK, supabase } from '../supabase.client';
import { CaptchaService } from './captcha.service';
import { SessionService } from './session.service';
import { ActionResult, describeAuthError, describeFunctionError } from './supabase-errors';
import { ToastService } from './toast.service';

export interface EmailStatus {
  email: string;
  confirmed: boolean;
}

// Ist die E-Mail-Adresse des Kontos bestätigt? Registrieren geht ohne, die App erinnert aber daran:
// Nur mit einer richtigen Adresse kommt der Link für ein neues Passwort an.
@Injectable({ providedIn: 'root' })
export class EmailStatusService {
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  private readonly captcha = inject(CaptchaService);
  private openedFromLink = inject(OPENED_FROM_EMAIL_LINK);

  // null = nicht angemeldet, lädt noch oder nicht geladen
  readonly status = signal<EmailStatus | null>(null);
  readonly unconfirmed = computed(() => this.status()?.confirmed === false);

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      untracked(() => {
        this.status.set(null);
        if (userId) void this.load();
      });
    });
    if (this.openedFromLink === 'error') {
      this.toast.error('Fordere bitte einen neuen an.', 'Link abgelaufen oder benutzt');
    }
    // Der Link öffnet sich oft in einem anderen Browser: beim Zurückkommen nachsehen
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.unconfirmed()) void this.load();
    });
  }

  // Bestätigt auf dem Server auch gleich, wenn diese Sitzung über einen Link aus einer Mail kam
  async load(): Promise<void> {
    const userId = this.session.user()?.id;
    const { data, error } = await supabase.rpc('my_email_status');
    if (this.session.user()?.id !== userId) return; // inzwischen ab- oder umgemeldet
    if (error) {
      console.error('E-Mail-Status nicht geladen.', error);
      return;
    }
    const wasUnconfirmed = this.unconfirmed();
    const status = data as EmailStatus | null;
    this.status.set(status);
    if (status?.confirmed && (wasUnconfirmed || this.openedFromLink === 'confirm')) {
      this.toast.success('E-Mail bestätigt', '„Passwort vergessen“ klappt jetzt.');
    }
    this.openedFromLink = null;
  }

  async sendLink(email: string): Promise<ActionResult> {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: appUrl('profile'),
        captchaToken: await this.captcha.token(),
      },
    });
    if (!error) return { ok: true };
    console.error('Bestätigungs-Mail nicht verschickt.', error);
    return { ok: false, message: describeAuthError(error) };
  }

  // Nur solange die Adresse nicht bestätigt ist (Edge Function "change-email")
  async changeEmail(email: string, password: string): Promise<ActionResult> {
    const { data, error } = await supabase.functions.invoke<{ email: string }>('change-email', {
      body: { email, password },
    });
    if (error || !data) return { ok: false, message: await describeFunctionError(error) };
    this.status.set({ email: data.email, confirmed: false });
    return { ok: true };
  }
}
