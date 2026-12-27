import { Component, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { Router, RouterLink } from '@angular/router';
import { DECOR_OPTIONS, THEME_OPTIONS, ThemeService } from '../../services/theme.service';
import { EmailStatusService } from '../../services/email-status.service';
import { AuthService } from '../../services/auth.service';
import { PushService } from '../../services/push.service';
import { PwaService } from '../../services/pwa.service';
import { SessionService } from '../../services/session.service';
import { ToastService } from '../../services/toast.service';
import { supabase } from '../../supabase.client';
import { FeedbackService } from '../../services/feedback.service';
// Wird beim Release hochgezählt (release:patch/minor/major in package.json)
import { version } from '../../../../package.json';
import { displayVersion } from '../../version';
import { BackLink } from '../../ui/back-link';
import { EmailConfirmDialog } from '../profile/email-confirm-dialog';
import { AccountDeleteDialog, AccountDeleteDialogData } from '../profile/account-delete-dialog';

const LEGAL_LINKS = [
  { path: '/legal/impressum', label: 'Impressum', icon: 'info', tile: 'var(--tile-gray)' },
  {
    path: '/legal/datenschutz',
    label: 'Datenschutz',
    icon: 'privacy_tip',
    tile: 'var(--tile-blue)',
  },
  {
    path: '/legal/nutzungsbedingungen',
    label: 'Nutzungsbedingungen',
    icon: 'gavel',
    tile: 'var(--tile-purple)',
  },
  {
    path: '/legal/lizenzen',
    label: 'Lizenzen & Quellen',
    icon: 'copyright',
    tile: 'var(--tile-green)',
  },
];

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
  readonly legalLinks = LEGAL_LINKS;
  readonly session = inject(SessionService);
  readonly emailStatus = inject(EmailStatusService);
  private readonly authService = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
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

  confirmEmail(): void {
    this.dialog.open(EmailConfirmDialog, { width: '400px' });
  }

  async logout(): Promise<void> {
    // Vor dem Abmelden, danach darf die App die Zeile nicht mehr löschen (RLS)
    await this.push.disable();
    await this.authService.logout();
    await this.router.navigateByUrl('/profile');
  }

  deleteAccount(): void {
    const username = this.session.username();
    if (!username) {
      return;
    }

    this.dialog
      .open<AccountDeleteDialog, AccountDeleteDialogData, boolean>(AccountDeleteDialog, {
        data: { username },
        width: '380px',
      })
      .afterClosed()
      .subscribe(async (deleted) => {
        if (!deleted) return;
        this.toast.success('Konto gelöscht', 'Dein Konto und alle Daten wurden entfernt.');
        await this.router.navigateByUrl('/');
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
