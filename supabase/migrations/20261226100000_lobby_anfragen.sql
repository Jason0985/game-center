-- Beim Host einer offenen Lobby um Einlass bitten (statt Code). Der Host lässt rein, dann
-- bekommt die Person eine Einladung (game_invite) und tritt damit selbst bei: So wird niemand
-- ungefragt aus einer anderen Lobby geholt oder ist drin, obwohl er längst weg ist.

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('friend_request', 'friend_accepted', 'game_invite', 'lobby_request', 'system_info',
                  'system_alert', 'route_alert', 'chip_gift', 'chip_request'));

alter table public.push_preferences drop constraint if exists push_preferences_muted_types_check;
alter table public.push_preferences add constraint push_preferences_muted_types_check
  check (muted_types <@ array['friend_request', 'friend_accepted', 'game_invite', 'lobby_request',
                              'system_info', 'system_alert', 'route_alert', 'chip_gift',
                              'chip_request']::text[]);

-- Eigene Tabelle, weil die Mitteilung beim Ablehnen verschwindet: Die Wartezeit bleibt so
-- bestehen, und niemand erfährt durch sofortiges Nachfragen, dass abgelehnt wurde.
create table if not exists public.lobby_join_requests (
  lobby_id uuid not null references public.multiplayer_lobbies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (lobby_id, user_id)
);
create index if not exists lobby_join_requests_user_id_idx on public.lobby_join_requests (user_id);
alter table public.lobby_join_requests enable row level security;
revoke all on public.lobby_join_requests from anon, authenticated;

create or replace function public.request_lobby_join(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_lobby public.multiplayer_lobbies;
  v_name text;
begin
  if v_me is null or public.is_guest() or not public.can_use_multiplayer(v_me) then
    raise exception 'Melde dich an, um beim Host anzufragen.' using errcode = '42501';
  end if;

  select * into v_lobby from public.multiplayer_lobbies where id = p_lobby_id;
  if v_lobby.id is null or v_lobby.status <> 'open' then
    raise exception 'Die Lobby ist nicht mehr offen.';
  end if;
  if exists (select 1 from public.multiplayer_lobby_members
             where lobby_id = p_lobby_id and user_id = v_me) then
    raise exception 'Du bist schon in dieser Lobby.';
  end if;
  if (select count(*) from public.multiplayer_lobby_members where lobby_id = p_lobby_id) >= 8 then
    raise exception 'Die Lobby ist voll.';
  end if;

  -- Frühestens nach 2 Minuten noch einmal
  insert into public.lobby_join_requests as r (lobby_id, user_id) values (p_lobby_id, v_me)
  on conflict (lobby_id, user_id) do update set created_at = now()
    where r.created_at <= now() - interval '2 minutes';
  if not found then
    raise exception 'Du hast gerade erst angefragt. Warte kurz auf die Antwort.';
  end if;

  delete from public.notifications
  where sender_id = v_me and type = 'lobby_request' and related_id = p_lobby_id::text;

  select left(coalesce(display_name, username, 'Jemand'), 50) into v_name
  from public.profiles where id = v_me;
  insert into public.notifications
    (recipient_id, sender_id, sender_name, type, title, message, related_id)
  values
    (v_lobby.host_user_id, v_me, v_name, 'lobby_request', 'Beitrittsanfrage',
     v_name || ' möchte in deine Lobby.', p_lobby_id::text);
end;
$$;

-- false = Anfrage hat sich erledigt (Lobby weg, gestartet oder abgegeben)
create or replace function public.accept_lobby_request(p_notification_id uuid)
returns boolean
language plpgsql
security definer set search_path = ''
as $$
declare
  v_request public.notifications;
  v_lobby_id uuid;
  v_name text;
begin
  -- Löschen zuerst: Doppelt tippen lädt nicht doppelt ein
  delete from public.notifications
  where id = p_notification_id and recipient_id = auth.uid() and type = 'lobby_request'
  returning * into v_request;
  if v_request.id is null then
    raise exception 'Diese Anfrage gibt es nicht mehr.';
  end if;

  select id into v_lobby_id from public.multiplayer_lobbies
  where id = v_request.related_id::uuid and host_user_id = auth.uid() and status = 'open';
  if v_lobby_id is null or v_request.sender_id is null then
    return false;
  end if;
  -- Inzwischen mit dem Code beigetreten
  if exists (select 1 from public.multiplayer_lobby_members
             where lobby_id = v_lobby_id and user_id = v_request.sender_id) then
    return true;
  end if;
  if (select count(*) from public.multiplayer_lobby_members where lobby_id = v_lobby_id) >= 8 then
    raise exception 'Die Lobby ist voll.';
  end if;

  select left(coalesce(display_name, username, 'Jemand'), 50) into v_name
  from public.profiles where id = auth.uid();

  delete from public.notifications
  where recipient_id = v_request.sender_id and type = 'game_invite'
    and related_id = v_lobby_id::text;
  insert into public.notifications
    (recipient_id, sender_id, sender_name, type, title, message, related_id)
  values
    (v_request.sender_id, auth.uid(), v_name, 'game_invite', 'Du kannst rein',
     v_name || ' lässt dich in die Lobby.', v_lobby_id::text);
  return true;
end;
$$;

-- Mit der Lobby verschwinden auch offene Anfragen
create or replace function public._cleanup_lobby_invites()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  delete from public.notifications
  where type in ('game_invite', 'lobby_request') and related_id = old.id::text;
  return null;
end;
$$;

revoke execute on function public.request_lobby_join(uuid) from public, anon;
revoke execute on function public.accept_lobby_request(uuid) from public, anon;
revoke execute on function public._cleanup_lobby_invites() from public, anon, authenticated;
grant execute on function public.request_lobby_join(uuid) to authenticated;
grant execute on function public.accept_lobby_request(uuid) to authenticated;
