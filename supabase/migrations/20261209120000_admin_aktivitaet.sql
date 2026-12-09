-- Admin: anonyme Aktivitätsübersicht. Wertet nur Daten aus, die für die Funktionen der App
-- ohnehin gespeichert sind, und liefert ausschließlich Zahlen (keine Namen, keine IDs).
-- Nur für Nutzer mit der Rolle admin.

create or replace function public.admin_activity_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Nur für Admins' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'generated_at', v_now,
    'accounts', jsonb_build_object(
      'total', (select count(*) from public.profiles where not coalesce(is_guest, false)),
      'guests', (select count(*) from public.profiles where coalesce(is_guest, false)),
      'new_7d', (select count(*) from public.profiles
                 where not coalesce(is_guest, false) and created_at > v_now - interval '7 days'),
      'new_30d', (select count(*) from public.profiles
                  where not coalesce(is_guest, false) and created_at > v_now - interval '30 days')
    ),
    'active', jsonb_build_object(
      'online_now', (select count(*) from public.user_presence where active_until > v_now),
      'signed_in_7d', (select count(*) from auth.users where last_sign_in_at > v_now - interval '7 days'),
      'signed_in_30d', (select count(*) from auth.users where last_sign_in_at > v_now - interval '30 days'),
      'players_7d', (select count(distinct user_id) from public.game_results
                     where finished_at > v_now - interval '7 days'),
      'players_30d', (select count(distinct user_id) from public.game_results
                      where finished_at > v_now - interval '30 days')
    ),
    'online', jsonb_build_object(
      'lobbies_7d', (select count(*) from public.multiplayer_lobbies
                     where created_at > v_now - interval '7 days'),
      'lobbies_30d', (select count(*) from public.multiplayer_lobbies
                      where created_at > v_now - interval '30 days'),
      'games_7d', (select count(distinct (game_id, round_no)) from public.game_results
                   where finished_at > v_now - interval '7 days'),
      'games_30d', (select count(distinct (game_id, round_no)) from public.game_results
                    where finished_at > v_now - interval '30 days'),
      'chat_7d', (select count(*) from public.lobby_messages
                  where created_at > v_now - interval '7 days'),
      'friendships', (select count(*) from public.friendships where status = 'accepted')
    ),
    -- Beliebteste Spiele der letzten 30 Tage (Partien je Spiel)
    'top_games', coalesce((
      select jsonb_agg(jsonb_build_object('game_key', game_key, 'games', games) order by games desc)
      from (
        select game_key, count(distinct (game_id, round_no)) as games
        from public.game_results
        where finished_at > v_now - interval '30 days'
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
                  where (finished_at at time zone 'Europe/Berlin')::date = d.day),
        'accounts', (select count(*) from public.profiles
                     where not coalesce(is_guest, false)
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
      'ranking', (select count(*) from public.ranking_games),
      'build_plans', (select count(distinct user_id) from public.build_plans),
      'route_check', (select count(distinct user_id) from public.route_watches),
      'f1', (select count(distinct user_id) from public.f1_strategy_overrides),
      'paddle', (select count(*) from public.user_app_state where key = 'paddle'),
      'arrival_planner', (select count(distinct user_id) from public.user_app_state
                          where key in ('arrival-planner', 'arrival-planner-train')),
      'table_tennis', (select count(distinct user_id) from public.user_app_state
                       where key in ('tt-counter', 'tt-tournament')),
      'imposter_local', (select count(*) from public.user_app_state where key = 'imposter-local'),
      'push', (select count(distinct user_id) from public.push_subscriptions)
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_activity_stats() from public, anon;
grant execute on function public.admin_activity_stats() to authenticated;
