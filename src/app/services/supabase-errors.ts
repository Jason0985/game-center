import { FunctionsHttpError } from '@supabase/supabase-js';

// Einheitliche, verständliche Fehlermeldungen für Supabase-Aufrufe
interface SupabaseLikeError {
  code?: string;
  message?: string;
}

// Anfrage kam gar nicht an: Netz weg oder App im Hintergrund (Safari: „Load failed“)
export function isConnectionError(message: string | null | undefined): boolean {
  return /failed to fetch|networkerror|load failed|network connection was lost|connection appears to be offline|request timed out/i.test(
    message ?? '',
  );
}

// Gehört ein Fehler aus der Datenbank in die Fehler-Überwachung? Nicht: eigene Meldungen (P0001,
// z. B. „Du bist nicht am Zug.“), fehlende Verbindung und Ablehnung wegen abgelaufener Anmeldung
export function isAppFault(error: SupabaseLikeError, signedIn: boolean): boolean {
  return (
    error.code !== 'P0001' &&
    !isConnectionError(error.message) &&
    (signedIn || error.code !== '42501')
  );
}

export function describeSupabaseError(error: SupabaseLikeError | null | undefined): string {
  if (isConnectionError(error?.message)) {
    return 'Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.';
  }

  switch (error?.code) {
    case '42501':
      return 'Dafür fehlt dir die Berechtigung.';
    case '23505':
      return 'Das existiert bereits.';
    case '23514':
    case '22023':
      return 'Die Eingabe ist ungültig.';
    case 'PGRST116':
      return 'Der Eintrag wurde nicht gefunden.';
    case 'PGRST301':
    case 'PGRST303':
      return 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.';
    default:
      return 'Etwas ist schiefgelaufen. Bitte versuche es erneut.';
  }
}

interface AuthLikeError extends SupabaseLikeError {
  name?: string;
  details?: { code?: string } | null;
}

// Fehler aus supabase.auth (Codes von GoTrue) auf Deutsch
export function describeAuthError(error: AuthLikeError | null | undefined): string {
  if (error?.name === 'AuthSessionMissingError') {
    return 'Deine Sitzung ist abgelaufen. Fordere bitte einen neuen Link an.';
  }

  // Fehler aus dem Link der Mail (AuthImplicitGrantRedirectError) tragen den Code in details
  switch (error?.code ?? error?.details?.code) {
    case 'invalid_credentials':
      return 'E-Mail oder Passwort ist falsch.';
    case 'email_not_confirmed':
      return 'Bitte bestätige zuerst deine E-Mail-Adresse.';
    case 'user_already_exists':
      return 'Für diese E-Mail-Adresse gibt es schon ein Konto.';
    case 'weak_password':
      return 'Das Passwort ist zu schwach. Nimm mindestens 8 Zeichen.';
    case 'same_password':
      return 'Das neue Passwort muss sich vom alten unterscheiden.';
    case 'otp_expired':
      return 'Der Link ist abgelaufen oder wurde schon benutzt.';
    case 'session_not_found':
      return 'Deine Sitzung ist abgelaufen. Fordere bitte einen neuen Link an.';
    case 'reauthentication_needed':
      return 'Bitte melde dich neu an und ändere dann dein Passwort.';
    case 'over_email_send_rate_limit':
      return 'Bitte warte kurz, bevor du eine weitere E-Mail anforderst.';
    case 'over_request_rate_limit':
      return 'Zu viele Versuche. Bitte warte einen Moment.';
    case 'captcha_failed':
      return 'Die Sicherheitsprüfung hat nicht geklappt. Lade die App neu und versuche es noch einmal; ein Werbeblocker kann sie stören.';
    case 'anonymous_provider_disabled':
      return 'Der Gastzugang ist gerade nicht verfügbar.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Bitte gib eine gültige E-Mail-Adresse ein.';
    default:
      return describeSupabaseError(error);
  }
}

export type ActionResult = { ok: true } | { ok: false; message: string };

export function failure(
  context: string,
  error: SupabaseLikeError | null | undefined,
): ActionResult {
  console.error(context, error);
  return { ok: false, message: describeSupabaseError(error) };
}

// Edge Functions liefern eine lesbare Meldung im Feld "error"
export async function describeFunctionError(error: unknown): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null);
    if (typeof body?.error === 'string') {
      return body.error;
    }
  }
  return describeSupabaseError(error as SupabaseLikeError | null);
}
