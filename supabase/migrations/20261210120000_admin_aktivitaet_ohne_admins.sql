-- Admin-Aktivität: Option, die Admin-Konten (die eigenen) aus allen Zahlen herauszunehmen.
-- Ersetzt die Funktion ohne Parameter, damit der Aufruf eindeutig bleibt.

drop function if exists public.admin_activity_stats();

create or replace function public.admin_activity_stats(p_exclude_admins boolean default false)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_result jsonb;
  -- Konten, die nicht mitzählen (Option „Admin-Konten ausblenden“); leer = alle zählen
  v_ex uuid[] := '{}';
begin
  if not public.is_admin() then
    raise exception 'Nur für Admins' using errcode = '42501';
  end if;
  if p_exclude_admins then
    select coalesce(array_agg(id), '{}') into v_ex from public.profiles where 'admin' = any(roles);
  end if;

  select jsonb_build_object(
    'generated_at', v_now,
    'excluded', coalesce(array_length(v_ex, 1), 0),
    'accounts', jsonb_build_object(
      'total', (select count(*) from public.profiles where not coalesce(is_guest, false) and id <> all(v_ex)),
      'guests', (select count(*) from public.profiles where coalesce(is_guest, false) and id <> all(v_ex)),
      'new_7d', (select count(*) from public.profiles
                 where not coalesce(is_guest, false) and id <> all(v_ex) and created_at > v_now - interval '7 days'),
      'new_30d', (select count(*) from public.profiles
                  where not coalesce(is_guest, false) and id <> all(v_ex) and created_at > v_now - interval '30 days')
    ),
    'active', jsonb_build_object(
      'online_now', (select count(*) from public.user_presence where active_until > v_now and user_id <> all(v_ex)),
      'signed_in_7d', (select count(*) from auth.users where id <> all(v_ex) and last_sign_in_at > v_now - interval '7 days'),
      'signed_in_30d', (select count(*) from auth.users where id <> all(v_ex) and last_sign_in_at > v_now - interval '30 days'),
      'players_7d', (select count(distinct user_id) from public.game_results
                     where user_id <> all(v_ex) and finished_at > v_now - interval '7 days'),
      'players_30d', (select count(distinct user_id) from public.game_results
                      where user_id <> all(v_ex) and finished_at > v_now - interval '30 days')
    ),
    'online', jsonb_build_object(
      'lobbies_7d', (select count(*) from public.multiplayer_lobbies
                     where host_user_id <> all(v_ex) and created_at > v_now - interval '7 days'),
      'lobbies_30d', (select count(*) from public.multiplayer_lobbies
                      where host_user_id <> all(v_ex) and created_at > v_now - interval '30 days'),
      'games_7d', (select count(distinct (game_id, round_no)) from public.game_results
                   where user_id <> all(v_ex) and finished_at > v_now - interval '7 days'),
      'games_30d', (select count(distinct (game_id, round_no)) from public.game_results
                    where user_id <> all(v_ex) and finished_at > v_now - interval '30 days'),
      'chat_7d', (select count(*) from public.lobby_messages
                  where user_id <> all(v_ex) and created_at > v_now - interval '7 days'),
      'friendships', (select count(*) from public.friendships
                      where status = 'accepted' and requester_id <> all(v_ex) and addressee_id <> all(v_ex))
    ),
    -- Beliebteste Spiele der letzten 30 Tage (Partien je Spiel)
    'top_games', coalesce((
      select jsonb_agg(jsonb_build_object('game_key', game_key, 'games', games) order by games desc)
      from (
        select game_key, count(distinct (game_id, round_no)) as games
        from public.game_results
        where user_id <> all(v_ex) and finished_at > v_now - interval '30 days'
        group by game_key
        order by games desc
        limit 8
      ) t
    ), '[]'::jsonb),
    -- Partien und neue Konten je Tag, letzte 14 Tage (Europe/Berlin)
    'days', (
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'games', (select count(distinct (game_id, round_no)) from public.game_results
                  where user_id <> all(v_ex) and (finished_at at time zone 'Europe/Berlin')::date = d.day),
        'accounts', (select count(*) from public.profiles
                     where not coalesce(is_guest, false) and id <> all(v_ex)
                       and (created_at at time zone 'Europe/Berlin')::date = d.day)
      ) order by d.day)
      from (
        select generate_series(
          (v_now at time zone 'Europe/Berlin')::date - 13,
          (v_now at time zone 'Europe/Berlin')::date,
          interval '1 day'
        )::date as day
      ) d
    ),
    -- Wie viele Konten ein Werkzeug nutzen (gespeicherter Stand im Konto)
    'tools', jsonb_build_object(
      'ranking', (select count(*) from public.ranking_games where user_id <> all(v_ex)),
      'build_plans', (select count(distinct user_id) from public.build_plans where user_id <> all(v_ex)),
      'route_check', (select count(distinct user_id) from public.route_watches where user_id <> all(v_ex)),
      'f1', (select count(distinct user_id) from public.f1_strategy_overrides where user_id <> all(v_ex)),
      'paddle', (select count(*) from public.user_app_state where user_id <> all(v_ex) and key = 'paddle'),
      'arrival_planner', (select count(distinct user_id) from public.user_app_state
                          where user_id <> all(v_ex) and key in ('arrival-planner', 'arrival-planner-train')),
      'table_tennis', (select count(distinct user_id) from public.user_app_state
                       where user_id <> all(v_ex) and key in ('tt-counter', 'tt-tournament')),
      'imposter_local', (select count(*) from public.user_app_state where user_id <> all(v_ex) and key = 'imposter-local'),
      'push', (select count(distinct user_id) from public.push_subscriptions where user_id <> all(v_ex))
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_activity_stats(boolean) from public, anon;
grant execute on function public.admin_activity_stats(boolean) to authenticated;
