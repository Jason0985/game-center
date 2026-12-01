-- ===========================================================================
-- Imposter lokal: Wortliste für ein herumgereichtes Handy
-- ===========================================================================

-- Im lokalen Modus (ein Handy für alle, ohne Lobby und ohne Anmeldung) wählt die App das Wort
-- selbst. Sie lädt dafür einmal die ganze Liste und speichert sie auf dem Gerät, damit es
-- danach auch offline geht. Verrät nichts über laufende Online-Spiele: welches Wort dort
-- gezogen wurde, steht nur in imposter_games.
-- Jede Zeile als [Kategorie, Wort, Tipp].
create or replace function public.imposter_word_list()
returns jsonb
language sql
stable
security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_array(category, word, hint) order by id), '[]'::jsonb)
  from public.imposter_words;
$$;

revoke execute on function public.imposter_word_list() from public;

grant execute on function public.imposter_word_list() to anon, authenticated;
