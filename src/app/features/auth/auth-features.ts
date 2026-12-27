import { InjectionToken } from '@angular/core';

// Passwort-Reset braucht Custom SMTP in Supabase (Gmail-Konto der App); false graut ihn aus
export const PASSWORD_RESET_ENABLED = new InjectionToken<boolean>('PASSWORD_RESET_ENABLED', {
  providedIn: 'root',
  factory: () => true,
});
