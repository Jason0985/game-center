import { InjectionToken } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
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

// Lässt sich eine abgelaufene Sitzung gerade nicht erneuern (z. B. Laptop aufgewacht, Netz noch
// weg), schickt supabase-js die Anfrage nur mit dem öffentlichen Schlüssel los und die Datenbank lehnt sie mit
// „permission denied“ ab. Es fehlt aber nur die Verbindung: so melden, dann lädt die Ansicht neu.
// Ganz ohne Sitzung gibt es keinen Fehler, die Anfrage geht dann normal raus.
export function sessionFetch(
  publicKey: string,
  getSession: () => Promise<{ error: unknown }>,
): typeof fetch {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    const token = new Headers(init?.headers).get('Authorization') ?? `Bearer ${publicKey}`;
    if (!url.includes('/auth/v1/') && token === `Bearer ${publicKey}`) {
      const { error } = await getSession();
      if (error) throw new TypeError('Failed to fetch (Sitzung nicht erneuert)');
    }
    return fetch(input, init);
  };
}

export const supabase: SupabaseClient = createClient(
  environment.supabaseUrl,
  environment.supabaseKey,
  { global: { fetch: sessionFetch(environment.supabaseKey, () => supabase.auth.getSession()) } },
);
