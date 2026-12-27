// Korrigiert die E-Mail-Adresse eines Kontos, solange sie nicht bestätigt ist (z. B. Tippfehler
// bei der Registrierung). Der eingebaute Weg von Supabase schickt dafür Mails an die alte Adresse,
// die es dann ja nicht gibt. Das Passwort schützt vor fremdem Zugriff auf eine offene Sitzung.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { bearerToken, jsonResponse, rejectNonPost } from '../_shared/http.ts';
import { withinLimit } from '../_shared/rate-limit.ts';

Deno.serve(async (request) => {
  const rejected = rejectNonPost(request);
  if (rejected) return rejected;

  const url = Deno.env.get('SUPABASE_URL')!;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const supabase = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, options);
  const token = bearerToken(request);
  const { data: userData } = await supabase.auth.getUser(token);
  const user = userData.user;
  if (!user?.email || user.is_anonymous) {
    return jsonResponse({ error: 'Bitte melde dich an, um deine E-Mail-Adresse zu ändern.' }, 401);
  }

  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    password?: unknown;
  } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Bitte gib eine gültige E-Mail-Adresse ein.' }, 400);
  }

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
  const { data: status, error: statusError } = await admin
    .from('email_confirmations')
    .select('confirmed_at')
    .eq('user_id', user.id)
    .maybeSingle();
  if (statusError) {
    console.error('E-Mail-Status nicht lesbar:', statusError.message);
    return jsonResponse({ error: 'Das Ändern ist gerade nicht möglich.' }, 500);
  }
  if (status?.confirmed_at) {
    return jsonResponse({ error: 'Deine E-Mail-Adresse ist schon bestätigt.' }, 409);
  }

  // Bremst Passwort-Raten mit einer offenen Sitzung und Mails an fremde Adressen
  if (!(await withinLimit(admin, user.id, 'change-email', 6, '1 hour'))) {
    return jsonResponse({ error: 'Zu viele Versuche. Bitte warte eine Stunde.' }, 429);
  }

  // Mit dem Server-Schlüssel, sonst verlangt Supabase hier die „Bist du ein Mensch?“-Prüfung.
  // Eigener Client: Die Anmeldung würde admin sonst auf dieses Konto umstellen.
  const checker = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);
  const { error: passwordError } = await checker.auth.signInWithPassword({
    email: user.email,
    password,
  });
  if (passwordError) {
    const wrong = passwordError.code === 'invalid_credentials' || !password;
    return jsonResponse(
      { error: wrong ? 'Das Passwort ist falsch.' : 'Bitte versuche es gleich noch einmal.' },
      wrong ? 403 : 429,
    );
  }
  // Die Sitzung diente nur der Passwortprüfung
  await checker.auth.signOut({ scope: 'local' });

  const { error } = await admin.auth.admin.updateUserById(user.id, { email, email_confirm: true });
  if (error) {
    if (error.code === 'email_exists') {
      return jsonResponse({ error: 'Für diese E-Mail-Adresse gibt es schon ein Konto.' }, 409);
    }
    console.error(`E-Mail von ${user.id} nicht geändert:`, error.message);
    return jsonResponse({ error: 'Die E-Mail-Adresse konnte nicht geändert werden.' }, 500);
  }
  return jsonResponse({ email });
});
