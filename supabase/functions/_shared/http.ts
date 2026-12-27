// Gemeinsames für Edge Functions, die die App im Browser aufruft

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Antwort auf alles außer POST (Vorabfrage des Browsers, falsche Methode), sonst null. */
export function rejectNonPost(request: Request): Response | null {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Nur POST ist erlaubt.' }, 405);
  return null;
}

export const bearerToken = (request: Request): string =>
  request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
