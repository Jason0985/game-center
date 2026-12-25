-- Chips verschenken und um Chips bitten
--
-- Geht zwischen Freunden und zwischen Leuten in derselben Lobby. Gäste sind ausgenommen (ihre
-- 1.000 Chips sind geschenkt und werden nicht gespeichert). Wer schenkt, behält mindestens 10:
-- Schenken macht niemanden pleite. Sitzt jemand gerade am Tisch, wandern die Chips dort in der
-- Spielerzeile (der Trigger schreibt sie ins Konto); sie zählen wie Auffüllen nicht als Gewinn.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('friend_request', 'friend_accepted', 'game_invite', 'system_info',
                  'system_alert', 'route_alert', 'chip_gift', 'chip_request'));

alter table public.push_preferences drop constraint if exists push_preferences_muted_types_check;
alter table public.push_preferences add constraint push_preferences_muted_types_check
  check (muted_types <@ array['friend_request', 'friend_accepted', 'game_invite', 'system_info',
                              'system_alert', 'route_alert', 'chip_gift', 'chip_request']::text[]);

create or replace function public._chips_name(p_user_id uuid)
returns text
language sql
stable
security definer set search_path = ''
as $$
  select left(coalesce((select coalesce(display_name, username)
                        from public.profiles where id = p_user_id), 'Jemand'), 50);
$$;

create or replace function public._chips_format(p_amount integer)
returns text
language sql
immutable
set search_path = ''
as $$ select replace(to_char(p_amount, 'FM9,999,999,999'), ',', '.') $$;

-- Dürfen sich die beiden Chips schenken? Freunde oder gemeinsam in einer Lobby
create or replace function public._chips_related(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where status = 'accepted'
      and ((requester_id = p_a and addressee_id = p_b)
           or (requester_id = p_b and addressee_id = p_a))
  ) or exists (
    select 1 from public.multiplayer_lobby_members a
    join public.multiplayer_lobby_members b on b.lobby_id = a.lobby_id
    where a.user_id = p_a and b.user_id = p_b
  );
$$;

-- Laufendes Glücksspiel, an dem jemand sitzt
create or replace function public._chips_table(p_user_id uuid)
returns table (game_id uuid, lobby_id uuid, kind text, seat smallint, balance integer)
language sql
stable
security definer set search_path = ''
as $$
  select g.id, g.lobby_id, 'roulette', p.seat, p.balance
  from public.roulette_players p join public.roulette_games g on g.id = p.game_id
  where p.user_id = p_user_id and p.state = 'active' and g.status = 'playing'
  union all
  select g.id, g.lobby_id, 'blackjack', p.seat, p.balance
  from public.blackjack_players p join public.blackjack_games g on g.id = p.game_id
  where p.user_id = p_user_id and p.state = 'active' and g.status = 'playing'
  limit 1;
$$;

create or replace function public._chips_add(p_user_id uuid, p_delta integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  t record;
begin
  select * into t from public._chips_table(p_user_id);
  if t.kind = 'roulette' then
    update public.roulette_players
    set balance = balance + p_delta, refilled = refilled + p_delta,
        refill_at = case when balance + p_delta < 10 then refill_at end
    where game_id = t.game_id and user_id = p_user_id;
  elsif t.kind = 'blackjack' then
    update public.blackjack_players
    set balance = balance + p_delta, refilled = refilled + p_delta,
        refill_at = case when balance + p_delta < 10 then refill_at end
    where game_id = t.game_id and user_id = p_user_id;
  else
    update public.user_chips
    set balance = balance + p_delta, updated_at = now(),
        refill_at = case when balance + p_delta < 10 then refill_at end
    where user_id = p_user_id;
  end if;
end;
$$;

create or replace function public._chips_log_gift(p_game_id uuid, p_lobby_id uuid, p_kind text, p_event jsonb)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if p_kind = 'roulette' then
    update public.roulette_games set last_events = '[]' where id = p_game_id;
    perform public._roulette_log(p_game_id, p_event);
  else
    update public.blackjack_games set last_events = '[]' where id = p_game_id;
    perform public._blackjack_log(p_game_id, p_event);
  end if;
  perform public._game_tick(p_lobby_id);
end;
$$;

create or replace function public._chips_transfer(p_from uuid, p_to uuid, p_amount integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_locked uuid[];
  v_id uuid;
  giver record;
  taker record;
  v_have integer;
  v_target integer;
begin
  if p_from = p_to then
    raise exception 'Dir selbst kannst du nichts schenken.';
  end if;
  if p_amount is null or p_amount < 10 or p_amount > 1000000000 then
    raise exception 'Bitte einen Betrag ab 10 Chips wählen.';
  end if;
  if public._chips_is_guest(p_from) or public._chips_is_guest(p_to) then
    raise exception 'Chips verschenken geht nur mit einem Konto, nicht als Gast.';
  end if;

  -- Sperren immer in derselben Reihenfolge: erst Tische, dann Konten
  v_locked := array(select x.game_id from (
    select game_id from public._chips_table(p_from)
    union select game_id from public._chips_table(p_to)) x order by 1);
  foreach v_id in array v_locked loop
    perform 1 from public.roulette_games where id = v_id for update;
    perform 1 from public.blackjack_games where id = v_id for update;
  end loop;
  insert into public.user_chips (user_id)
  select u from unnest(array[least(p_from, p_to), greatest(p_from, p_to)]) u
  on conflict do nothing;
  perform 1 from public.user_chips where user_id in (p_from, p_to) order by user_id for update;

  select * into giver from public._chips_table(p_from);
  select * into taker from public._chips_table(p_to);
  -- Inzwischen hat ein Spiel begonnen, dessen Tisch nicht gesperrt ist
  if (giver.game_id is not null and giver.game_id <> all (v_locked))
     or (taker.game_id is not null and taker.game_id <> all (v_locked)) then
    raise exception 'Gerade hat ein Spiel begonnen. Bitte noch einmal versuchen.';
  end if;

  v_have := coalesce(giver.balance, (select balance from public.user_chips where user_id = p_from));
  v_target := coalesce(taker.balance, (select balance from public.user_chips where user_id = p_to));
  if v_have - p_amount < 10 then
    raise exception 'So viele Chips kannst du nicht verschenken. Mindestens 10 bleiben bei dir.';
  end if;
  if v_target::bigint + p_amount > 2000000000 then
    raise exception 'So viele Chips passen nicht mehr auf das Konto.';
  end if;

  perform public._chips_add(p_from, -p_amount);
  perform public._chips_add(p_to, p_amount);

  if taker.game_id is not null then
    perform public._chips_log_gift(taker.game_id, taker.lobby_id, taker.kind, jsonb_strip_nulls(
      jsonb_build_object('t', 'gift', 'seat', taker.seat, 'n', p_amount,
                         'from', case when giver.game_id = taker.game_id then giver.seat end)));
  end if;
  if giver.game_id is not null and giver.game_id is distinct from taker.game_id then
    perform public._chips_log_gift(giver.game_id, giver.lobby_id, giver.kind,
      jsonb_build_object('t', 'gave', 'seat', giver.seat, 'n', p_amount));
  end if;

  insert into public.notifications (recipient_id, sender_id, sender_name, type, title, message, related_id)
  values (p_to, p_from, public._chips_name(p_from), 'chip_gift', 'Chips geschenkt',
          public._chips_name(p_from) || ' schenkt dir ' || public._chips_format(p_amount) || ' Chips.',
          p_amount::text);
end;
$$;

create or replace function public._chips_require_account()
returns void
language plpgsql
stable
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;
  if public.is_guest() or public._chips_is_guest(auth.uid()) then
    raise exception 'Chips verschenken geht nur mit einem Konto, nicht als Gast.';
  end if;
end;
$$;

-- Wem kann ich schenken, wen kann ich bitten? Dazu das eigene Guthaben
create or replace function public.chip_contacts()
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  perform public._chips_require_account();
  return jsonb_build_object(
    'balance', coalesce((select balance from public._chips_table(v_me)),
                        (select balance from public.user_chips where user_id = v_me), 1000),
    'contacts', coalesce((
      select jsonb_agg(jsonb_build_object('user_id', c.id, 'name', coalesce(c.display_name, c.username),
                                          'username', c.username, 'in_lobby', c.in_lobby)
                       order by c.in_lobby desc, lower(coalesce(c.display_name, c.username)))
      from (
        select p.id, p.display_name, p.username, bool_or(x.in_lobby) as in_lobby
        from (
          select case when requester_id = v_me then addressee_id else requester_id end as id,
                 false as in_lobby
          from public.friendships
          where status = 'accepted' and v_me in (requester_id, addressee_id)
          union all
          select b.user_id, true
          from public.multiplayer_lobby_members a
          join public.multiplayer_lobby_members b on b.lobby_id = a.lobby_id
          where a.user_id = v_me and b.user_id <> v_me
        ) x join public.profiles p on p.id = x.id
        where not p.is_guest
        group by p.id, p.display_name, p.username
      ) c), '[]'::jsonb));
end;
$$;

create or replace function public.send_chips(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public._chips_require_account();
  if not public._chips_related(auth.uid(), p_user_id) then
    raise exception 'Chips gehen nur an Freunde oder Leute in deiner Lobby.';
  end if;
  perform public._chips_transfer(auth.uid(), p_user_id, p_amount);
end;
$$;

create or replace function public.request_chips(p_user_id uuid, p_amount integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  perform public._chips_require_account();
  if p_user_id = v_me or not public._chips_related(v_me, p_user_id)
     or public._chips_is_guest(p_user_id) then
    raise exception 'Du kannst nur Freunde oder Leute in deiner Lobby fragen.';
  end if;
  if p_amount is null or p_amount < 10 or p_amount > 1000000000 then
    raise exception 'Bitte einen Betrag ab 10 Chips wählen.';
  end if;

  -- Nur eine offene Anfrage pro Person, frühestens nach 10 Minuten eine neue
  perform pg_advisory_xact_lock(hashtextextended('chip_request:' || v_me || p_user_id, 0));
  if exists (select 1 from public.notifications
             where recipient_id = p_user_id and sender_id = v_me and type = 'chip_request'
               and created_at > now() - interval '10 minutes') then
    raise exception 'Du hast gerade erst gefragt. Warte kurz auf die Antwort.';
  end if;
  delete from public.notifications
  where recipient_id = p_user_id and sender_id = v_me and type = 'chip_request';

  insert into public.notifications (recipient_id, sender_id, sender_name, type, title, message, related_id)
  values (p_user_id, v_me, public._chips_name(v_me), 'chip_request', 'Bitte um Chips',
          public._chips_name(v_me) || ' bittet dich um ' || public._chips_format(p_amount) || ' Chips.',
          p_amount::text);
end;
$$;

-- Anfrage erfüllen; ablehnen heißt nur die Mitteilung löschen
create or replace function public.accept_chip_request(p_notification_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_request public.notifications;
begin
  perform public._chips_require_account();
  -- Löschen zuerst: Doppelt tippen schenkt nicht doppelt
  delete from public.notifications
  where id = p_notification_id and recipient_id = auth.uid() and type = 'chip_request'
  returning * into v_request;
  if v_request.id is null or v_request.sender_id is null then
    raise exception 'Diese Anfrage gibt es nicht mehr.';
  end if;
  perform public._chips_transfer(auth.uid(), v_request.sender_id, v_request.related_id::integer);
end;
$$;

revoke execute on function public._chips_name(uuid) from public, anon, authenticated;
revoke execute on function public._chips_format(integer) from public, anon, authenticated;
revoke execute on function public._chips_related(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._chips_table(uuid) from public, anon, authenticated;
revoke execute on function public._chips_add(uuid, integer) from public, anon, authenticated;
revoke execute on function public._chips_log_gift(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public._chips_transfer(uuid, uuid, integer) from public, anon, authenticated;
revoke execute on function public._chips_require_account() from public, anon, authenticated;
revoke execute on function public.chip_contacts() from public, anon;
revoke execute on function public.send_chips(uuid, integer) from public, anon;
revoke execute on function public.request_chips(uuid, integer) from public, anon;
revoke execute on function public.accept_chip_request(uuid) from public, anon;
grant execute on function public.chip_contacts() to authenticated;
grant execute on function public.send_chips(uuid, integer) to authenticated;
grant execute on function public.request_chips(uuid, integer) to authenticated;
grant execute on function public.accept_chip_request(uuid) to authenticated;
