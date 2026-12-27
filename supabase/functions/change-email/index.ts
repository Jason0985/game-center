// Korrigiert die E-Mail-Adresse eines Kontos, solange sie nicht bestätigt ist (z. B. Tippfehler
// bei der Registrierung). Der eingebaute Weg von Supabase schickt dafür Mails an die alte Adresse,
// die es dann ja nicht gibt. Das Passwort schützt vor fremdem Zugriff auf eine offene Sitzung.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Nur POST ist erlaubt.' }, 405);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const supabase = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, options);
  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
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

  const { error: passwordError } = await supabase.auth.signInWithPassword({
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
  await supabase.auth.signOut({ scope: 'local' });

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
