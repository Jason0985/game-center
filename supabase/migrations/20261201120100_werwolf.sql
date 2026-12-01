-- ===========================================================================
-- Werwölfe
-- ===========================================================================

-- Die Werwölfe von Düsterwald als Lobby-Spiel für 4–8 Spieler, die App ist der Erzähler.
-- Rollen: Werwolf, Dorfbewohner und (einzeln abschaltbar) Seherin, Hexe, Jäger.
--
-- Ablauf: Nacht – die Werwölfe einigen sich auf ein Opfer (meiste Stimmen, Gleichstand per
-- Zufall), gleichzeitig prüft die Seherin eine Person. Danach die Hexe: Sie sieht das Opfer
-- und kann es einmal im Spiel heilen und einmal jemanden vergiften. Morgens werden die Toten
-- verkündet (ihre Rolle wird aufgedeckt). Tag – alle Lebenden stimmen ab (auch „niemand“);
-- die meisten Stimmen ohne Gleichstand scheiden aus. Stirbt der Jäger, nimmt er sofort
-- jemanden mit. Das Dorf gewinnt, wenn kein Werwolf mehr lebt; die Werwölfe, sobald sie
-- mindestens so viele sind wie alle anderen.
--
-- Rollen sind geheim. Clients lesen die Tabellen nicht direkt: werwolf_load liefert jedem
-- genau, was er sehen darf. Alle Züge über die security-definer-Funktionen unten; jede
-- öffentliche Funktion erhöht game_ticks genau einmal am Ende.
--
-- Einstellungen (lobby.game_settings): wolves 0 = automatisch (bis 5 Spieler einer, sonst
-- zwei), 1–3; seer, witch, hunter je an/aus (Standard an).

-- ===========================================================================
-- Werwölfe: schema
-- ===========================================================================

create table if not exists public.werwolf_games (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null unique references public.multiplayer_lobbies(id) on delete cascade,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  -- night: Werwölfe und Seherin; witch: Hexe; day: Abstimmung; hunter: Jäger schießt;
  -- done: vorbei
  phase text not null default 'night'
    check (phase in ('night', 'witch', 'day', 'hunter', 'done')),
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  seat_count smallint not null check (seat_count between 4 and 8),
  -- Nacht n, danach Tag n
  day_no smallint not null default 1,
  -- Opfer der Werwölfe in dieser Nacht (geheim; nur die Hexe sieht es)
  victim_seat smallint,
  heal_used boolean not null default false,
  poison_used boolean not null default false,
  -- Jäger, der gerade schießen darf, und welche Phase danach kommt
  hunter_seat smallint,
  hunter_next text check (hunter_next in ('day', 'night')),
  winner text check (winner in ('village', 'wolves')),
  waiting_since timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.werwolf_players (
  game_id uuid not null references public.werwolf_games(id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat between 0 and 7),
  state text not null default 'active' check (state in ('active', 'left')),
  role text not null check (role in ('wolf', 'villager', 'seer', 'witch', 'hunter')),
  alive boolean not null default true,
  -- Nacht: Stimme des Werwolfs bzw. Wahl der Seherin; Tag: Stimme (-1 = niemand)
  target_seat smallint,
  -- Seherin hat in dieser Nacht geschaut
  acted boolean not null default false,
  left_at timestamptz,
  primary key (game_id, user_id),
  unique (game_id, seat)
);

-- Was passiert ist; audience null = alle, sonst nur dieser Sitz (Seherin)
create table if not exists public.werwolf_events (
  id bigint generated always as identity primary key,
  game_id uuid not null references public.werwolf_games(id) on delete cascade,
  day_no smallint not null,
  -- dawn {deaths: [{seat, role, cause}]}, lynch {seat, role, votes}, nolynch {votes},
  -- shot {seat, role, by}, seer {seat, wolf}, left {seat, role}
  kind text not null check (kind in ('dawn', 'lynch', 'nolynch', 'shot', 'seer', 'left')),
  audience smallint,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists werwolf_events_game_idx on public.werwolf_events (game_id, id);

alter table public.werwolf_games enable row level security;

alter table public.werwolf_players enable row level security;

alter table public.werwolf_events enable row level security;

revoke all on public.werwolf_games, public.werwolf_players, public.werwolf_events
  from anon, authenticated;

-- ===========================================================================
-- Werwölfe: engine (intern)
-- ===========================================================================

create or replace function public._werwolf_settings(p_settings jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'wolves', coalesce((p_settings ->> 'wolves')::integer, 0),
    'seer', coalesce((p_settings ->> 'seer')::boolean, true),
    'witch', coalesce((p_settings ->> 'witch')::boolean, true),
    'hunter', coalesce((p_settings ->> 'hunter')::boolean, true));
$$;

-- 'village', 'wolves' oder null (läuft weiter)
create or replace function public._werwolf_winner(p_game_id uuid)
returns text
language sql
stable
security definer set search_path = ''
as $$
  select case
    when count(*) filter (where role = 'wolf') = 0 then 'village'
    when count(*) filter (where role = 'wolf') >= count(*) filter (where role <> 'wolf') then 'wolves'
  end
  from public.werwolf_players
  where game_id = p_game_id and alive;
$$;

-- Nach Toten: erst der Jäger, dann Sieg prüfen, sonst weiter mit p_next
create or replace function public._werwolf_continue(p_game_id uuid, p_next text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_hunter smallint;
  v_winner text;
begin
  -- Ein toter Jäger, der noch nicht geschossen hat (geschossen oder übersprungen steht als
  -- 'shot' mit by bzw. skipped im Verlauf)
  select p.seat into v_hunter
  from public.werwolf_players p
  where p.game_id = p_game_id and p.role = 'hunter' and not p.alive and p.state = 'active'
    and not exists (select 1 from public.werwolf_events e
                    where e.game_id = p_game_id and e.kind = 'shot'
                      and coalesce(e.payload ->> 'by', e.payload ->> 'skipped')::smallint = p.seat)
  limit 1;

  if v_hunter is not null then
    update public.werwolf_games
    set phase = 'hunter', hunter_seat = v_hunter, hunter_next = p_next, waiting_since = now()
    where id = p_game_id;
    return;
  end if;

  v_winner := public._werwolf_winner(p_game_id);
  if v_winner is not null then
    update public.werwolf_games
    set status = 'finished', phase = 'done', winner = v_winner, waiting_since = null,
        hunter_seat = null, victim_seat = null
    where id = p_game_id;
    return;
  end if;

  update public.werwolf_players set target_seat = null, acted = false where game_id = p_game_id;

  if p_next = 'day' then
    update public.werwolf_games
    set phase = 'day', hunter_seat = null, hunter_next = null, victim_seat = null,
        waiting_since = now()
    where id = p_game_id;
  else
    update public.werwolf_games
    set phase = 'night', day_no = day_no + 1, hunter_seat = null, hunter_next = null,
        victim_seat = null, waiting_since = now()
    where id = p_game_id;
  end if;
end;
$$;

-- Morgen: Opfer (falls nicht geheilt) und Gift sterben, Rollen werden aufgedeckt
create or replace function public._werwolf_dawn(p_game_id uuid, p_poison smallint)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  v_deaths jsonb;
begin
  select * into game from public.werwolf_games where id = p_game_id;

  with dead as (
    update public.werwolf_players p
    set alive = false
    where p.game_id = p_game_id and p.alive
      and (p.seat = game.victim_seat or p.seat = p_poison)
    returning p.seat, p.role
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'seat', d.seat, 'role', d.role,
           'cause', case when d.seat = game.victim_seat then 'wolves' else 'poison' end)
         order by d.seat), '[]'::jsonb)
  into v_deaths
  from dead d;

  insert into public.werwolf_events (game_id, day_no, kind, payload)
  values (p_game_id, game.day_no, 'dawn', jsonb_build_object('deaths', v_deaths));

  perform public._werwolf_continue(p_game_id, 'day');
end;
$$;

-- Ende der Werwolf-/Seherin-Nacht: Opfer festlegen, dann Hexe oder gleich Morgen
create or replace function public._werwolf_end_night(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  v_victim smallint;
begin
  select * into game from public.werwolf_games where id = p_game_id;

  select t.target_seat into v_victim
  from (select p.target_seat, count(*) as n
        from public.werwolf_players p
        join public.werwolf_players v on v.game_id = p.game_id and v.seat = p.target_seat
        where p.game_id = p_game_id and p.alive and p.role = 'wolf'
          and p.target_seat is not null and v.alive
        group by p.target_seat) t
  order by t.n desc, random()
  limit 1;

  update public.werwolf_games set victim_seat = v_victim where id = p_game_id;
  update public.werwolf_players set acted = false where game_id = p_game_id and role = 'witch';

  if exists (select 1 from public.werwolf_players
             where game_id = p_game_id and role = 'witch' and alive and state = 'active')
     and not (game.heal_used and game.poison_used) then
    update public.werwolf_games set phase = 'witch', waiting_since = now() where id = p_game_id;
  else
    perform public._werwolf_dawn(p_game_id, null);
  end if;
end;
$$;

-- Tagesabstimmung auswerten (auch mit fehlenden Stimmen, wenn der Host überspringt)
create or replace function public._werwolf_lynch(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  v_votes jsonb;
  v_top smallint;
  v_top_n integer;
  v_second integer;
  v_role text;
begin
  select * into game from public.werwolf_games where id = p_game_id;

  select coalesce(jsonb_object_agg(seat::text, target_seat), '{}'::jsonb) into v_votes
  from public.werwolf_players
  where game_id = p_game_id and alive and target_seat is not null;

  select t.target_seat, t.n into v_top, v_top_n
  from (select target_seat, count(*)::integer as n from public.werwolf_players
        where game_id = p_game_id and alive and target_seat >= 0
        group by target_seat) t
  order by t.n desc limit 1;

  select t.n into v_second
  from (select target_seat, count(*)::integer as n from public.werwolf_players
        where game_id = p_game_id and alive and target_seat >= 0
        group by target_seat) t
  order by t.n desc offset 1 limit 1;

  -- Wer für „niemand“ stimmt, zählt mit: mehr Enthaltungen als Stimmen = niemand
  if v_top is null or v_top_n = v_second
     or v_top_n <= (select count(*) from public.werwolf_players
                    where game_id = p_game_id and alive and target_seat = -1) then
    insert into public.werwolf_events (game_id, day_no, kind, payload)
    values (p_game_id, game.day_no, 'nolynch', jsonb_build_object('votes', v_votes));
  else
    update public.werwolf_players set alive = false
    where game_id = p_game_id and seat = v_top
    returning role into v_role;

    insert into public.werwolf_events (game_id, day_no, kind, payload)
    values (p_game_id, game.day_no, 'lynch',
            jsonb_build_object('seat', v_top, 'role', v_role, 'votes', v_votes));
  end if;

  perform public._werwolf_continue(p_game_id, 'night');
end;
$$;

-- Bringt das Spiel nach jeder Änderung weiter (alle Nachtaktionen da, alle abgestimmt, jemand
-- ist gegangen, Sieg)
create or replace function public._werwolf_progress(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  v_winner text;
begin
  select * into game from public.werwolf_games where id = p_game_id;
  if not found or game.status <> 'playing' then
    return;
  end if;

  if (select count(*) from public.werwolf_players where game_id = p_game_id and state = 'active') < 2 then
    update public.werwolf_games
    set status = 'finished', phase = 'done', winner = null, waiting_since = null
    where id = p_game_id;
    return;
  end if;

  if game.phase in ('night', 'day', 'witch') then
    v_winner := public._werwolf_winner(p_game_id);
    if v_winner is not null then
      update public.werwolf_games
      set status = 'finished', phase = 'done', winner = v_winner, waiting_since = null
      where id = p_game_id;
      return;
    end if;
  end if;

  if game.phase = 'night' then
    if not exists (select 1 from public.werwolf_players
                   where game_id = p_game_id and alive and role = 'wolf' and target_seat is null)
       and not exists (select 1 from public.werwolf_players
                       where game_id = p_game_id and alive and role = 'seer' and not acted) then
      perform public._werwolf_end_night(p_game_id);
    end if;
  elsif game.phase = 'witch' then
    if not exists (select 1 from public.werwolf_players
                   where game_id = p_game_id and alive and role = 'witch') then
      perform public._werwolf_dawn(p_game_id, null);
    end if;
  elsif game.phase = 'day' then
    if not exists (select 1 from public.werwolf_players
                   where game_id = p_game_id and alive and target_seat is null) then
      perform public._werwolf_lynch(p_game_id);
    end if;
  elsif game.phase = 'hunter' then
    if exists (select 1 from public.werwolf_players
               where game_id = p_game_id and seat = game.hunter_seat and state = 'left') then
      perform public._werwolf_continue(p_game_id, game.hunter_next);
    end if;
  end if;
end;
$$;

-- Rollen verteilen und mit der ersten Nacht beginnen. Der Aufrufer hält die Sperren.
create or replace function public._werwolf_create_game(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  v_settings jsonb;
  v_count integer;
  v_wolves integer;
  v_roles text[] := '{}';
  v_game_id uuid;
begin
  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id;
  delete from public.werwolf_games where lobby_id = p_lobby_id;

  select count(*) into v_count from public.multiplayer_lobby_members where lobby_id = p_lobby_id;
  v_settings := public._werwolf_settings(lobby.game_settings);

  v_wolves := (v_settings ->> 'wolves')::integer;
  if v_wolves = 0 then
    v_wolves := case when v_count <= 5 then 1 else 2 end;
  end if;
  -- Weniger Wölfe als alle anderen, sonst wäre das Spiel sofort vorbei
  v_wolves := least(v_wolves, (v_count - 1) / 2);

  v_roles := array_fill('wolf'::text, array[v_wolves]);
  if (v_settings ->> 'seer')::boolean and cardinality(v_roles) < v_count then
    v_roles := v_roles || 'seer'::text;
  end if;
  if (v_settings ->> 'witch')::boolean and cardinality(v_roles) < v_count then
    v_roles := v_roles || 'witch'::text;
  end if;
  if (v_settings ->> 'hunter')::boolean and cardinality(v_roles) < v_count then
    v_roles := v_roles || 'hunter'::text;
  end if;
  while cardinality(v_roles) < v_count loop
    v_roles := v_roles || 'villager'::text;
  end loop;

  insert into public.werwolf_games (lobby_id, settings, seat_count, waiting_since)
  values (p_lobby_id, v_settings || jsonb_build_object('wolves', v_wolves), v_count, now())
  returning id into v_game_id;

  insert into public.werwolf_players (game_id, user_id, seat, role)
  select v_game_id, s.user_id, s.seat, r.role
  from (
    select m.user_id,
           row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) as k,
           row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1 as seat
    from public.multiplayer_lobby_members m
    where m.lobby_id = p_lobby_id
  ) s
  join (
    select x.role, row_number() over (order by random()) as k
    from unnest(v_roles) as x(role)
  ) r on r.k = s.k;

  perform public._game_tick(p_lobby_id);
end;
$$;

-- Ein Spieler verlässt das Spiel; er scheidet aus und seine Rolle wird aufgedeckt. Wirft nie.
create or replace function public._werwolf_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  player public.werwolf_players;
begin
  begin
    select * into game from public.werwolf_games where id = p_game_id;
    select * into player
    from public.werwolf_players where game_id = p_game_id and user_id = p_user_id;
    if not found or player.state = 'left' then
      return;
    end if;

    update public.werwolf_players set state = 'left', left_at = now(), alive = false, target_seat = null
    where game_id = p_game_id and seat = player.seat;

    if game.status <> 'playing' then
      return;
    end if;

    -- Stimmen für ihn verfallen
    update public.werwolf_players set target_seat = null
    where game_id = p_game_id and target_seat = player.seat;

    if player.alive then
      insert into public.werwolf_events (game_id, day_no, kind, payload)
      values (p_game_id, game.day_no, 'left', jsonb_build_object('seat', player.seat, 'role', player.role));
    end if;

    if game.victim_seat = player.seat then
      update public.werwolf_games set victim_seat = null where id = p_game_id;
    end if;

    perform public._werwolf_progress(p_game_id);
  exception when others then
    raise warning 'Werwolf: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

create or replace function public._werwolf_on_member_removed()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  if not exists (select 1 from public.multiplayer_lobbies where id = old.lobby_id) then
    return null;
  end if;

  select id into v_game_id
  from public.werwolf_games where lobby_id = old.lobby_id
  for update;

  if v_game_id is not null then
    perform public._werwolf_remove_player(v_game_id, old.user_id);
    perform public._game_tick(old.lobby_id);
  end if;
  return null;
end;
$$;

drop trigger if exists multiplayer_lobby_members_werwolf_leave on public.multiplayer_lobby_members;
create trigger multiplayer_lobby_members_werwolf_leave
after delete on public.multiplayer_lobby_members
for each row execute function public._werwolf_on_member_removed();

create or replace function public._werwolf_lock(p_game_id uuid)
returns public.werwolf_games
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into game from public.werwolf_games where id = p_game_id for update;
  if game.id is null then
    raise exception 'Dieses Spiel gibt es nicht mehr.';
  end if;
  return game;
end;
$$;

create or replace function public._werwolf_is_host(p_game_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.werwolf_games g
    join public.multiplayer_lobbies l on l.id = g.lobby_id
    where g.id = p_game_id and l.host_user_id = auth.uid()
  );
$$;

-- Der Aufrufer als lebender Spieler, sonst Fehler
create or replace function public._werwolf_me(p_game_id uuid)
returns public.werwolf_players
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  me public.werwolf_players;
begin
  select * into me from public.werwolf_players
  where game_id = p_game_id and user_id = auth.uid() and state = 'active';
  if me.user_id is null then
    raise exception 'Du spielst hier nicht mit.';
  end if;
  if not me.alive then
    raise exception 'Du bist ausgeschieden.';
  end if;
  return me;
end;
$$;

-- Lebender Mitspieler auf p_seat (außer man selbst)?
create or replace function public._werwolf_alive_other(p_game_id uuid, p_seat integer, p_me smallint)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select p_seat is not null and p_seat <> p_me and exists (
    select 1 from public.werwolf_players where game_id = p_game_id and seat = p_seat and alive);
$$;

revoke execute on function public._werwolf_settings(jsonb) from public, anon, authenticated;

revoke execute on function public._werwolf_winner(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_continue(uuid, text) from public, anon, authenticated;

revoke execute on function public._werwolf_dawn(uuid, smallint) from public, anon, authenticated;

revoke execute on function public._werwolf_end_night(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_lynch(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_progress(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_create_game(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_remove_player(uuid, uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_on_member_removed() from public, anon, authenticated;

revoke execute on function public._werwolf_lock(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_is_host(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_me(uuid) from public, anon, authenticated;

revoke execute on function public._werwolf_alive_other(uuid, integer, smallint)
  from public, anon, authenticated;

-- ===========================================================================
-- Werwölfe: öffentliche Funktionen
-- ===========================================================================

-- Alles, was der Aufrufer sehen darf; null = kein Spiel. Rollen: die eigene, die der anderen
-- Werwölfe (als Werwolf), die der Toten und am Ende alle.
create or replace function public.werwolf_load(p_lobby_id uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  me public.werwolf_players;
  v_over boolean;
  v_wolf boolean;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.multiplayer_lobby_members
                 where lobby_id = p_lobby_id and user_id = auth.uid()) then
    raise exception 'Du bist nicht in dieser Lobby.';
  end if;

  select * into game from public.werwolf_games where lobby_id = p_lobby_id;
  if not found then
    return null;
  end if;

  select * into me from public.werwolf_players where game_id = game.id and user_id = auth.uid();
  v_over := game.status = 'finished';
  v_wolf := me.role = 'wolf' and me.alive;

  return jsonb_build_object(
    'id', game.id,
    'status', game.status,
    'phase', game.phase,
    'settings', game.settings,
    'seat_count', game.seat_count,
    'day_no', game.day_no,
    'hunter_seat', game.hunter_seat,
    'winner', game.winner,
    'waiting_since', game.waiting_since,
    'me', case when me.user_id is not null then jsonb_build_object(
      'seat', me.seat,
      'role', me.role,
      'alive', me.alive,
      'acted', me.acted,
      'target_seat', me.target_seat) end,
    -- Nur die Hexe in ihrer Phase: Opfer und Tränke
    'witch', case when me.role = 'witch' and me.alive then jsonb_build_object(
      'victim_seat', case when game.phase = 'witch' then game.victim_seat end,
      'heal_used', game.heal_used,
      'poison_used', game.poison_used) end,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.user_id,
        'seat', p.seat,
        'state', p.state,
        'alive', p.alive,
        'role', case when v_over or not p.alive or p.user_id = auth.uid()
                          or (v_wolf and p.role = 'wolf') then p.role end,
        -- Tagesstimmen sind offen, nachts sehen nur die Werwölfe die Stimmen der Werwölfe
        'target_seat', case
          when game.phase = 'day' then p.target_seat
          when game.phase = 'night' and v_wolf and p.role = 'wolf' then p.target_seat end)
        order by p.seat)
      from public.werwolf_players p where p.game_id = game.id), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'day_no', e.day_no, 'kind', e.kind, 'payload', e.payload, 'at', e.created_at)
        order by e.id)
      from public.werwolf_events e
      where e.game_id = game.id
        and (e.audience is null or e.audience = me.seat or v_over)), '[]'::jsonb)
  );
end;
$$;

-- Nachtaktion: Werwolf stimmt für ein Opfer (änderbar), Seherin schaut einmal
create or replace function public.werwolf_night(p_game_id uuid, p_seat integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  me public.werwolf_players;
  v_role text;
begin
  game := public._werwolf_lock(p_game_id);
  me := public._werwolf_me(p_game_id);

  if game.status <> 'playing' or game.phase <> 'night' then
    raise exception 'Es ist nicht Nacht.';
  end if;

  if not public._werwolf_alive_other(p_game_id, p_seat, me.seat) then
    raise exception 'Diesen Spieler kannst du nicht wählen.';
  end if;

  select role into v_role from public.werwolf_players where game_id = p_game_id and seat = p_seat;

  if me.role = 'wolf' then
    if v_role = 'wolf' then
      raise exception 'Werwölfe fressen keine Werwölfe.';
    end if;
    update public.werwolf_players set target_seat = p_seat where game_id = p_game_id and seat = me.seat;
  elsif me.role = 'seer' then
    if me.acted then
      raise exception 'Du hast in dieser Nacht schon geschaut.';
    end if;
    update public.werwolf_players set target_seat = p_seat, acted = true
    where game_id = p_game_id and seat = me.seat;
    insert into public.werwolf_events (game_id, day_no, kind, audience, payload)
    values (p_game_id, game.day_no, 'seer', me.seat,
            jsonb_build_object('seat', p_seat, 'wolf', v_role = 'wolf'));
  else
    raise exception 'Du schläfst.';
  end if;

  perform public._werwolf_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Hexe: heilen (Opfer überlebt) und/oder vergiften (p_poison, null = niemand)
create or replace function public.werwolf_witch(p_game_id uuid, p_waiting_since timestamptz,
                                               p_heal boolean, p_poison integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  me public.werwolf_players;
begin
  game := public._werwolf_lock(p_game_id);
  me := public._werwolf_me(p_game_id);

  if game.status <> 'playing' or game.phase <> 'witch'
     or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  if me.role <> 'witch' then
    raise exception 'Du bist nicht die Hexe.';
  end if;

  if coalesce(p_heal, false) and (game.heal_used or game.victim_seat is null) then
    raise exception 'Heilen geht gerade nicht.';
  end if;

  if p_poison is not null and (game.poison_used or not public._werwolf_alive_other(p_game_id, p_poison, me.seat)) then
    raise exception 'Vergiften geht gerade nicht.';
  end if;

  update public.werwolf_games
  set heal_used = heal_used or coalesce(p_heal, false),
      poison_used = poison_used or p_poison is not null,
      victim_seat = case when coalesce(p_heal, false) then null else victim_seat end
  where id = p_game_id;

  perform public._werwolf_dawn(p_game_id, p_poison::smallint);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Tagesstimme (änderbar, -1 = niemand)
create or replace function public.werwolf_vote(p_game_id uuid, p_seat integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  me public.werwolf_players;
begin
  game := public._werwolf_lock(p_game_id);
  me := public._werwolf_me(p_game_id);

  if game.status <> 'playing' or game.phase <> 'day' then
    raise exception 'Gerade wird nicht abgestimmt.';
  end if;

  if p_seat is distinct from -1 and not public._werwolf_alive_other(p_game_id, p_seat, me.seat) then
    raise exception 'Für diesen Spieler kannst du nicht stimmen.';
  end if;

  update public.werwolf_players set target_seat = p_seat where game_id = p_game_id and seat = me.seat;
  perform public._werwolf_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Der sterbende Jäger nimmt jemanden mit
create or replace function public.werwolf_shoot(p_game_id uuid, p_waiting_since timestamptz, p_seat integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
  v_role text;
begin
  game := public._werwolf_lock(p_game_id);

  if game.status <> 'playing' or game.phase <> 'hunter'
     or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  if not exists (select 1 from public.werwolf_players
                 where game_id = p_game_id and seat = game.hunter_seat and user_id = auth.uid()) then
    raise exception 'Nur der Jäger darf schießen.';
  end if;

  if not public._werwolf_alive_other(p_game_id, p_seat, game.hunter_seat) then
    raise exception 'Auf diesen Spieler kannst du nicht schießen.';
  end if;

  update public.werwolf_players set alive = false
  where game_id = p_game_id and seat = p_seat
  returning role into v_role;

  insert into public.werwolf_events (game_id, day_no, kind, payload)
  values (p_game_id, game.day_no, 'shot',
          jsonb_build_object('seat', p_seat, 'role', v_role, 'by', game.hunter_seat));

  perform public._werwolf_continue(p_game_id, game.hunter_next);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host nach 30 s Wartezeit: Nacht mit den vorhandenen Wolfsstimmen beenden (Seherin verpasst
-- ihren Blick), Hexe tut nichts, Tag mit den vorhandenen Stimmen auswerten, Jäger schießt
-- nicht.
create or replace function public.werwolf_skip(p_game_id uuid, p_waiting_since timestamptz)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
begin
  game := public._werwolf_lock(p_game_id);

  if not public._werwolf_is_host(p_game_id) then
    raise exception 'Nur der Host kann überspringen.';
  end if;

  if game.waiting_since is distinct from p_waiting_since or game.status <> 'playing' then
    return;
  end if;

  if game.waiting_since > now() - interval '25 seconds' then
    raise exception 'Überspringen geht erst nach 30 Sekunden Wartezeit.';
  end if;

  if game.phase = 'night' then
    perform public._werwolf_end_night(p_game_id);
  elsif game.phase = 'witch' then
    perform public._werwolf_dawn(p_game_id, null);
  elsif game.phase = 'day' then
    perform public._werwolf_lynch(p_game_id);
  elsif game.phase = 'hunter' then
    -- Merkt sich, dass dieser Jäger nicht mehr schießen darf
    insert into public.werwolf_events (game_id, day_no, kind, payload)
    values (p_game_id, game.day_no, 'shot', jsonb_build_object('skipped', game.hunter_seat));
    perform public._werwolf_continue(p_game_id, game.hunter_next);
  end if;

  perform public._game_tick(game.lobby_id);
end;
$$;

create or replace function public.werwolf_end_game(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.werwolf_games;
begin
  game := public._werwolf_lock(p_game_id);

  if not public._werwolf_is_host(p_game_id) then
    raise exception 'Nur der Host kann das Spiel abbrechen.';
  end if;

  if game.status <> 'playing' then
    raise exception 'Das Spiel ist bereits vorbei.';
  end if;

  perform set_config('game.aborted', 'on', true);

  update public.werwolf_games
  set status = 'finished', phase = 'done', waiting_since = null, winner = null
  where id = p_game_id;
  perform public._game_tick(game.lobby_id);
  perform public.werwolf_return_to_lobby(game.lobby_id);
end;
$$;

create or replace function public.werwolf_return_to_lobby(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  game_status text;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into lobby
  from public.multiplayer_lobbies where id = p_lobby_id
  for update;

  if lobby.id is null or lobby.host_user_id <> auth.uid() then
    raise exception 'Nur der Host kann zur Warte-Lobby zurückkehren.';
  end if;

  if lobby.status <> 'started' then
    raise exception 'Die Lobby ist bereits wieder offen.';
  end if;

  update public.multiplayer_lobby_members set ready = false where lobby_id = p_lobby_id;

  select status into game_status
  from public.werwolf_games where lobby_id = p_lobby_id
  for update;

  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  delete from public.werwolf_games where lobby_id = p_lobby_id;

  update public.multiplayer_lobbies
  set status = 'open', started_at = null
  where id = p_lobby_id;
end;
$$;

revoke execute on function public.werwolf_load(uuid) from public, anon;

revoke execute on function public.werwolf_night(uuid, integer) from public, anon;

revoke execute on function public.werwolf_witch(uuid, timestamptz, boolean, integer) from public, anon;

revoke execute on function public.werwolf_vote(uuid, integer) from public, anon;

revoke execute on function public.werwolf_shoot(uuid, timestamptz, integer) from public, anon;

revoke execute on function public.werwolf_skip(uuid, timestamptz) from public, anon;

revoke execute on function public.werwolf_end_game(uuid) from public, anon;

revoke execute on function public.werwolf_return_to_lobby(uuid) from public, anon;

grant execute on function public.werwolf_load(uuid) to authenticated;

grant execute on function public.werwolf_night(uuid, integer) to authenticated;

grant execute on function public.werwolf_witch(uuid, timestamptz, boolean, integer) to authenticated;

grant execute on function public.werwolf_vote(uuid, integer) to authenticated;

grant execute on function public.werwolf_shoot(uuid, timestamptz, integer) to authenticated;

grant execute on function public.werwolf_skip(uuid, timestamptz) to authenticated;

grant execute on function public.werwolf_end_game(uuid) to authenticated;

grant execute on function public.werwolf_return_to_lobby(uuid) to authenticated;

-- ===========================================================================
-- Werwölfe: Statistik und Abend-Wertung
-- ===========================================================================

-- Platz 1 = Gewinnerteam (auch wer dabei gestorben ist), score = 1, wenn man überlebt hat
create or replace function public._werwolf_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.winner is null then
    return null;
  end if;

  insert into public.game_results (game_id, user_id, game_key, placement, player_count, won, score)
  select new.id, r.user_id, 'werwolf', r.placement, r.player_count, r.won, r.survived
  from (
    select p.user_id,
           ((p.role = 'wolf') = (new.winner = 'wolves')) as won,
           dense_rank() over (order by ((p.role = 'wolf') = (new.winner = 'wolves')) desc) as placement,
           count(*) over () as player_count,
           case when p.alive then 1 else 0 end as survived
    from public.werwolf_players p
    where p.game_id = new.id and p.state = 'active'
  ) r
  where exists (select 1 from auth.users u where u.id = r.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, 0);
  end if;
  return null;
exception when others then
  raise warning 'Werwolf: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists werwolf_games_record_result on public.werwolf_games;
create trigger werwolf_games_record_result
after update of status on public.werwolf_games
for each row when (new.status = 'finished' and old.status <> 'finished'
                   and current_setting('game.aborted', true) is distinct from 'on')
execute function public._werwolf_record_result();

revoke execute on function public._werwolf_record_result() from public, anon, authenticated;
