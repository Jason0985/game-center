-- ===========================================================================
-- Freunde: Direktvergleich
-- ===========================================================================

-- Direktvergleich mit einem Freund: alle Online-Spiele, in denen beide ein Ergebnis haben
-- (bei Uno je Runde). game_results ist per RLS nur für die eigenen Zeilen lesbar, darum
-- rechnet diese Funktion und gibt nur die Summen heraus – und nur für bestätigte Freunde.
--   played       gemeinsame Spiele
--   my_wins      davon selbst gewonnen (bei Teamspielen wie Imposter/Werwölfe können beide
--   their_wins   gewinnen oder beide verlieren)
--   ahead/behind besser bzw. schlechter platziert als der Freund
--   games        dasselbe je Spiel, meistgespielt zuerst
create or replace function public.friend_head_to_head(p_friend_id uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_result jsonb;
begin
  if v_me is null or p_friend_id is null or not exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = v_me and f.addressee_id = p_friend_id)
        or (f.requester_id = p_friend_id and f.addressee_id = v_me))
  ) then
    raise exception 'Den Vergleich gibt es nur mit Freunden.';
  end if;

  with shared as (
    select m.game_key, m.won as my_won, t.won as their_won,
           m.placement as my_place, t.placement as their_place, m.finished_at
    from public.game_results m
    join public.game_results t
      on t.game_id = m.game_id and t.round_no = m.round_no and t.user_id = p_friend_id
    where m.user_id = v_me
  ),
  per_game as (
    select game_key, count(*)::integer as played,
           count(*) filter (where my_won)::integer as my_wins,
           count(*) filter (where their_won)::integer as their_wins
    from shared
    group by game_key
  )
  select jsonb_build_object(
    'played', (select count(*) from shared),
    'my_wins', (select count(*) filter (where my_won) from shared),
    'their_wins', (select count(*) filter (where their_won) from shared),
    'ahead', (select count(*) filter (where my_place < their_place) from shared),
    'behind', (select count(*) filter (where my_place > their_place) from shared),
    'last_played', (select max(finished_at) from shared),
    'games', coalesce((
      select jsonb_agg(jsonb_build_object(
        'game_key', game_key, 'played', played, 'my_wins', my_wins, 'their_wins', their_wins)
        order by played desc, game_key)
      from per_game), '[]'::jsonb))
  into v_result;

  return v_result;
end;
$$;

revoke execute on function public.friend_head_to_head(uuid) from public, anon;

grant execute on function public.friend_head_to_head(uuid) to authenticated;

-- ===========================================================================
-- Werkzeug-Stände im Konto: Tischtennis und Imposter lokal
-- ===========================================================================

-- Tischtennis-Zähler, Tischtennis-Turnier und die Spielerliste von Imposter lokal liegen jetzt
-- wie Paddle Tabelle und Ankunftsplaner im Konto (localStorage bleibt Zwischenspeicher für
-- Gäste und offline).
alter table public.user_app_state
  drop constraint if exists user_app_state_key_check,
  add constraint user_app_state_key_check
    check (key in ('paddle', 'arrival-planner', 'arrival-planner-train',
                   'tt-counter', 'tt-tournament', 'imposter-local'));
