// Zähler je Konto in der Datenbank (public._rate_limit), schützt fremde Dienste und Kontingente
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

/** false: Grenze erreicht. Ist der Zähler selbst gestört, geht die Anfrage durch. */
export async function withinLimit(
  // deno-lint-ignore no-explicit-any
  admin: SupabaseClient<any, 'public', any>,
  userId: string,
  action: string,
  max: number,
  window: string,
): Promise<boolean> {
  const { data, error } = await admin.rpc('_rate_limit', {
    p_user_id: userId,
    p_action: action,
    p_max: max,
    p_window: window,
  });
  if (error) console.error(`Zähler ${action} gestört:`, error.message);
  return data !== false;
}
