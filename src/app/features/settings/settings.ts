import { Component, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DECOR_OPTIONS, THEME_OPTIONS, ThemeService } from '../../services/theme.service';
import { PushService } from '../../services/push.service';
import { PwaService } from '../../services/pwa.service';
import { SessionService } from '../../services/session.service';
import { ToastService } from '../../services/toast.service';
import { supabase } from '../../supabase.client';
import { FeedbackService } from '../../services/feedback.service';
// Wird beim Release hochgezählt (release:patch/minor/major in package.json)
import { version } from '../../../../package.json';
import { BackLink } from '../../ui/back-link';

@Component({
  selector: 'app-settings',
  imports: [MatIconModule, RouterLink, BackLink],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings {
  readonly themes = inject(ThemeService);
  readonly themeOptions = THEME_OPTIONS;
  readonly decorOptions = DECOR_OPTIONS;
  readonly push = inject(PushService);
  readonly pwa = inject(PwaService);
  readonly feedback = inject(FeedbackService);
  readonly version = displayVersion(version);
  private readonly session = inject(SessionService);
  private readonly toast = inject(ToastService);
  // Chip-Rangliste: null = lädt noch, nicht angemeldet oder Fehler (dann ohne Schalter)
  readonly listed = signal<boolean | null>(null);
  readonly listedBusy = signal(false);

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      this.listed.set(null);
      if (userId) void this.loadListed(userId);
    });
  }

  async toggleListed(): Promise<void> {
    const listed = !this.listed();
    this.listed.set(listed);
    this.listedBusy.set(true);
    const { error } = await supabase.rpc('set_chip_ranking_listed', { p_listed: listed });
    this.listedBusy.set(false);
    if (error) {
      console.error('Chip-Rangliste: Einstellung nicht gespeichert.', error);
      this.listed.set(!listed);
      this.toast.error('Bitte versuche es noch einmal.', 'Nicht gespeichert');
    }
  }

  // Ohne Chip-Konto gilt der Standard: sichtbar, sobald man spielt
  private async loadListed(userId: string): Promise<void> {
    const { data, error } = await supabase
      .from('user_chips')
      .select('listed')
      .eq('user_id', userId)
      .maybeSingle();
    if (!error && this.session.user()?.id === userId) this.listed.set(data?.listed ?? true);
  }
}

// 6.0.0 → 6.0, Bugfix-Releases mit Patch: 6.0.1 → 6.0.1
export function displayVersion(full: string): string {
  const [major, minor, patch] = full.split('.');
  return patch && patch !== '0' ? `${major}.${minor}.${patch}` : `${major}.${minor}`;
}
