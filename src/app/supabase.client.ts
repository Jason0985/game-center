import { InjectionToken } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment';

// Vor createClient merken: auth-js entfernt den Hash aus dem Link der Passwort-Mail gleich beim Start
const openedFromRecoveryLink = /(?:^#|&)type=recovery(?:&|$)/.test(globalThis.location?.hash ?? '');

// Nur dieser Tab kam über den Link aus der Passwort-Mail (andere Tabs bekommen das Event per Broadcast)
export const OPENED_FROM_RECOVERY_LINK = new InjectionToken<boolean>('OPENED_FROM_RECOVERY_LINK', {
  providedIn: 'root',
  factory: () => openedFromRecoveryLink,
});

// Kam die Seite über den Link „E-Mail bestätigen“? Fehler: abgelaufen oder schon benutzt (den
// Passwort-Link behandelt /profile/password selbst)
const hash = globalThis.location?.hash ?? '';
const emailLink = /(?:^#|&)type=magiclink(?:&|$)/.test(hash)
  ? 'confirm'
  : /(?:^#|&)error=/.test(hash) && !globalThis.location.pathname.endsWith('/profile/password')
    ? 'error'
    : null;
export const OPENED_FROM_EMAIL_LINK = new InjectionToken<'confirm' | 'error' | null>(
  'OPENED_FROM_EMAIL_LINK',
  { providedIn: 'root', factory: () => emailLink },
);

export const supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
