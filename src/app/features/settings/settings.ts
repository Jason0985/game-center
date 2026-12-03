import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { DECOR_OPTIONS, THEME_OPTIONS, ThemeService } from '../../services/theme.service';
import { PushService } from '../../services/push.service';
import { PwaService } from '../../services/pwa.service';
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
}

// 6.0.0 → 6.0, Bugfix-Releases mit Patch: 6.0.1 → 6.0.1
export function displayVersion(full: string): string {
  const [major, minor, patch] = full.split('.');
  return patch && patch !== '0' ? `${major}.${minor}.${patch}` : `${major}.${minor}`;
}
