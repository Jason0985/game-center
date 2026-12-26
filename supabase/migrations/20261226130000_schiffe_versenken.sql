-- ===========================================================================
-- Schiffe versenken
-- ===========================================================================

-- Lobby-Spiel für genau 2 Spieler auf je 10 × 10 Feldern (0–99, Zeile * 10 + Spalte). Erst
-- stellen beide gleichzeitig ihre fünf Schiffe (5, 4, 3, 3, 2) auf, sie dürfen sich nicht
-- berühren, auch nicht über Eck. Dann wird abwechselnd geschossen; wer trifft, schießt nochmal.
-- Wer zuerst alle Schiffe des anderen versenkt, gewinnt.
--
-- Wie Mensch: alle Züge über die security-definer-Funktionen unten, jede erhöht game_ticks genau
-- einmal am Ende. Geheim ist nur die Aufstellung (schiffe_fleets): jeder liest bis zum Ende nur
-- die eigene. Schüsse, Treffer und versenkte Schiffe stehen offen in schiffe_players.

create table if not exists public.schiffe_games (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null unique references public.multiplayer_lobbies(id) on delete cascade,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  seat_count smallint not null check (seat_count = 2),
  -- place: aufstellen; shoot: turn_seat schießt
  phase text not null default 'place' check (phase in ('place', 'shoot')),
  turn_seat smallint,
  -- Letzter Schuss: seat, cell, hit, sunk (Länge des versenkten Schiffs oder null)
  last_shot jsonb,
  shot_seq integer not null default 0,
  winner_seat smallint,
  waiting_since timestamptz,
  created_at timestamptz not null default now()
);

-- user_id ohne Fremdschlüssel, wie mensch_players
create table if not exists public.schiffe_players (
  game_id uuid not null references public.schiffe_games(id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat between 0 and 1),
  state text not null default 'active' check (state in ('active', 'left')),
  ready boolean not null default false,
  -- Eigene Schüsse aufs andere Feld, davon Treffer, und die versenkten Schiffe (Listen von Feldern)
  shots smallint[] not null default '{}',
  hits smallint[] not null default '{}',
  sunk jsonb not null default '[]',
  left_at timestamptz,
  primary key (game_id, user_id),
  unique (game_id, seat)
);

-- ships: fünf Listen von Feldern
create table if not exists public.schiffe_fleets (
  game_id uuid not null references public.schiffe_games(id) on delete cascade,
  user_id uuid not null,
  ships jsonb not null,
  primary key (game_id, user_id)
);

alter table public.schiffe_games enable row level security;
alter table public.schiffe_players enable row level security;
alter table public.schiffe_fleets enable row level security;

drop policy if exists "Multiplayer users can read schiffe games" on public.schiffe_games;
create policy "Multiplayer users can read schiffe games"
  on public.schiffe_games for select to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Multiplayer users can read schiffe players" on public.schiffe_players;
create policy "Multiplayer users can read schiffe players"
  on public.schiffe_players for select to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Guests only see their schiffe game" on public.schiffe_games;
create policy "Guests only see their schiffe game"
  on public.schiffe_games as restrictive for select to authenticated
  using (not (select public.is_guest()) or lobby_id = (select public.my_lobby_id()));

drop policy if exists "Guests only see their schiffe players" on public.schiffe_players;
create policy "Guests only see their schiffe players"
  on public.schiffe_players as restrictive for select to authenticated
  using (
    not (select public.is_guest())
    or game_id = (
      select g.id from public.schiffe_games g where g.lobby_id = (select public.my_lobby_id())
    )
  );

-- Die fremde Aufstellung erst, wenn das Spiel vorbei ist
drop policy if exists "Players read their own schiffe fleet" on public.schiffe_fleets;
create policy "Players read their own schiffe fleet"
  on public.schiffe_fleets for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.schiffe_games g where g.id = game_id and g.status = 'finished')
  );

revoke all on public.schiffe_games, public.schiffe_players, public.schiffe_fleets
  from anon, authenticated;
grant select on public.schiffe_games, public.schiffe_players, public.schiffe_fleets
  to authenticated;

-- In Lobby, Statistik und als Spielvorschlag zulassen
alter table public.multiplayer_lobbies
  drop constraint if exists multiplayer_lobbies_game_key_check,
  add constraint multiplayer_lobbies_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak', 'roulette', 'schiffe'));

alter table public.game_results
  drop constraint if exists game_results_game_key_check,
  add constraint game_results_game_key_check
    check (game_key in ('flip-7', 'skip-bo', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                        'kniffel', 'mensch', 'imposter', 'werwolf', 'durak', 'roulette', 'schiffe'));

alter table public.lobby_messages
  drop constraint if exists lobby_messages_game_key_check,
  add constraint lobby_messages_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak', 'roulette', 'schiffe'));

-- ===========================================================================
-- Schiffe versenken: intern
-- ===========================================================================

-- Baut aus Anfangsfeldern und Richtungen (senkrecht?) die fünf Schiffe; null, wenn eins übers
-- Feld ragt oder sich zwei berühren. Gespiegelt in schiffe.model.ts.
create or replace function public._schiffe_fleet(p_starts integer[], p_vertical boolean[])
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_lengths constant integer[] := array[5, 4, 3, 3, 2];
  v_taken integer[] := '{}';
  v_cells integer[];
  v_ships jsonb := '[]';
  v_row integer;
  v_col integer;
begin
  if cardinality(p_starts) is distinct from 5 or cardinality(p_vertical) is distinct from 5 then
    return null;
  end if;
  for i in 1..5 loop
    if p_starts[i] is null or p_vertical[i] is null or p_starts[i] not between 0 and 99 then
      return null;
    end if;
    v_row := p_starts[i] / 10;
    v_col := p_starts[i] % 10;
    if (case when p_vertical[i] then v_row else v_col end) + v_lengths[i] > 10 then
      return null;
    end if;
    v_cells := array(
      select p_starts[i] + k * (case when p_vertical[i] then 10 else 1 end)
      from generate_series(0, v_lengths[i] - 1) k order by k);
    if exists (select 1 from unnest(v_cells) a, unnest(v_taken) b
               where abs(a / 10 - b / 10) <= 1 and abs(a % 10 - b % 10) <= 1) then
      return null;
    end if;
    v_taken := v_taken || v_cells;
    v_ships := v_ships || jsonb_build_array(to_jsonb(v_cells));
  end loop;
  return v_ships;
end;
$$;

-- Zufällige Aufstellung (für das Überspringen); würfelt neu, bis alles passt
create or replace function public._schiffe_random_fleet()
returns jsonb
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_ships jsonb;
begin
  for i in 1..2000 loop
    v_ships := public._schiffe_fleet(
      array(select floor(random() * 100)::integer from generate_series(1, 5)),
      array(select random() < 0.5 from generate_series(1, 5)));
    exit when v_ships is not null;
  end loop;
  -- Praktisch nie: feste Aufstellung statt Endlosschleife
  return coalesce(v_ships, public._schiffe_fleet(
    array[0, 20, 40, 60, 80], array[false, false, false, false, false]));
end;
$$;

-- Speichert die Aufstellung eines Spielers; sind beide fertig, beginnt ein zufälliger Spieler
create or replace function public._schiffe_set_fleet(p_game_id uuid, p_user_id uuid, p_ships jsonb)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.schiffe_fleets (game_id, user_id, ships)
  values (p_game_id, p_user_id, p_ships)
  on conflict (game_id, user_id) do update set ships = excluded.ships;

  update public.schiffe_players set ready = true
  where game_id = p_game_id and user_id = p_user_id;

  if exists (select 1 from public.schiffe_players where game_id = p_game_id and not ready) then
    update public.schiffe_games set waiting_since = now() where id = p_game_id;
  else
    update public.schiffe_games
    set phase = 'shoot', turn_seat = floor(random() * 2)::smallint, waiting_since = now()
    where id = p_game_id;
  end if;
end;
$$;

-- Schuss des Spielers am Zug; der Aufrufer hat geprüft, dass das Feld noch frei ist
create or replace function public._schiffe_do_shoot(p_game_id uuid, p_cell integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
  me public.schiffe_players;
  v_ship jsonb;
  v_sunk boolean := false;
begin
  select * into game from public.schiffe_games where id = p_game_id;

  -- Das getroffene Schiff des anderen, falls dort eins liegt
  select s.ship into v_ship
  from public.schiffe_players p
  join public.schiffe_fleets f on f.game_id = p.game_id and f.user_id = p.user_id
  cross join lateral jsonb_array_elements(f.ships) as s(ship)
  where p.game_id = p_game_id and p.seat <> game.turn_seat and s.ship @> to_jsonb(p_cell);

  update public.schiffe_players
  set shots = shots || p_cell::smallint,
      hits = case when v_ship is null then hits else hits || p_cell::smallint end
  where game_id = p_game_id and seat = game.turn_seat
  returning * into me;

  if v_ship is not null then
    v_sunk := v_ship <@ to_jsonb(me.hits);
    if v_sunk then
      update public.schiffe_players set sunk = sunk || jsonb_build_array(v_ship)
      where game_id = p_game_id and seat = game.turn_seat
      returning * into me;
    end if;
  end if;

  update public.schiffe_games
  set last_shot = jsonb_build_object(
        'seat', game.turn_seat, 'cell', p_cell, 'hit', v_ship is not null,
        'sunk', case when v_sunk then jsonb_array_length(v_ship) end),
      shot_seq = shot_seq + 1,
      turn_seat = case when v_ship is null then 1 - turn_seat else turn_seat end,
      waiting_since = now()
  where id = p_game_id;

  if jsonb_array_length(me.sunk) = 5 then
    update public.schiffe_games
    set status = 'finished', winner_seat = me.seat, turn_seat = null, waiting_since = null
    where id = p_game_id;
  end if;
end;
$$;

-- Ersetzt ein altes Spiel der Lobby. Der Aufrufer (start_lobby) hält die Sperren auf Lobby und
-- Mitglieder.
create or replace function public._schiffe_create_game(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  new_game_id uuid;
  v_count integer;
begin
  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id;
  delete from public.schiffe_games where lobby_id = p_lobby_id;

  select count(*) into v_count from public.multiplayer_lobby_members where lobby_id = p_lobby_id;

  insert into public.schiffe_games (lobby_id, seat_count, waiting_since)
  values (p_lobby_id, v_count, now())
  returning id into new_game_id;

  insert into public.schiffe_players (game_id, user_id, seat)
  select new_game_id, m.user_id,
         row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1
  from public.multiplayer_lobby_members m
  where m.lobby_id = p_lobby_id;

  -- Erste Tick-Zeile jetzt, solange die Lobby gesperrt ist (wie _mensch_create_game)
  perform public._game_tick(p_lobby_id);
end;
$$;

-- Ein Spieler verlässt das Spiel (Kick, Verlassen, Konto gelöscht): es ist vorbei. Wirft nie,
-- damit Verlassen der Lobby immer klappt.
create or replace function public._schiffe_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
  player public.schiffe_players;
begin
  begin
    select * into game from public.schiffe_games where id = p_game_id;
    if not found then
      return;
    end if;

    select * into player
    from public.schiffe_players where game_id = p_game_id and user_id = p_user_id;
    if not found or player.state = 'left' then
      return;
    end if;

    update public.schiffe_players set state = 'left', left_at = now()
    where game_id = p_game_id and seat = player.seat;

    if game.status <> 'playing' then
      return;
    end if;

    if (select count(*) from public.schiffe_players
        where game_id = p_game_id and state = 'active') < 2 then
      update public.schiffe_games
      set status = 'finished', turn_seat = null, waiting_since = null
      where id = p_game_id;
    end if;
  exception when others then
    raise warning 'Schiffe versenken: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

create or replace function public._schiffe_on_member_removed()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  -- Wird die ganze Lobby gelöscht, verschwindet das Spiel ohnehin
  if not exists (select 1 from public.multiplayer_lobbies where id = old.lobby_id) then
    return null;
  end if;

  select id into v_game_id
  from public.schiffe_games where lobby_id = old.lobby_id
  for update;

  if v_game_id is not null then
    perform public._schiffe_remove_player(v_game_id, old.user_id);
    perform public._game_tick(old.lobby_id);
  end if;
  return null;
end;
$$;

drop trigger if exists multiplayer_lobby_members_schiffe_leave on public.multiplayer_lobby_members;
create trigger multiplayer_lobby_members_schiffe_leave
after delete on public.multiplayer_lobby_members
for each row execute function public._schiffe_on_member_removed();

-- Sperrt das Spiel für eine öffentliche Funktion (immer zuerst, vor allen Schreibzugriffen).
create or replace function public._schiffe_lock(p_game_id uuid)
returns public.schiffe_games
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into game from public.schiffe_games where id = p_game_id for update;
  if game.id is null then
    raise exception 'Dieses Spiel gibt es nicht mehr.';
  end if;
  return game;
end;
$$;

create or replace function public._schiffe_is_host(p_game_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.schiffe_games g
    join public.multiplayer_lobbies l on l.id = g.lobby_id
    where g.id = p_game_id and l.host_user_id = auth.uid()
  );
$$;

-- ===========================================================================
-- Schiffe versenken: öffentliche Funktionen
-- ===========================================================================

-- Eigene Aufstellung bestätigen (Reihenfolge der Schiffe: 5, 4, 3, 3, 2)
create or replace function public.schiffe_place(
  p_game_id uuid, p_starts integer[], p_vertical boolean[]
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
  me public.schiffe_players;
  v_ships jsonb;
begin
  game := public._schiffe_lock(p_game_id);

  select * into me from public.schiffe_players
  where game_id = p_game_id and user_id = auth.uid() and state = 'active';
  if me.user_id is null then
    raise exception 'Du spielst hier nicht mit.';
  end if;

  -- Schon bestätigt oder das Spiel ist weiter: nichts zu tun
  if game.status <> 'playing' or game.phase <> 'place' or me.ready then
    return;
  end if;

  v_ships := public._schiffe_fleet(p_starts, p_vertical);
  if v_ships is null then
    raise exception 'Die Schiffe dürfen sich nicht berühren und nicht übers Feld ragen.';
  end if;

  perform public._schiffe_set_fleet(p_game_id, me.user_id, v_ships);
  perform public._game_tick(game.lobby_id);
end;
$$;

create or replace function public.schiffe_shoot(p_game_id uuid, p_waiting_since timestamptz, p_cell integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
  me public.schiffe_players;
begin
  game := public._schiffe_lock(p_game_id);

  -- Veraltete Ansicht: nichts zu tun
  if game.status <> 'playing' or game.phase <> 'shoot'
     or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  select * into me from public.schiffe_players
  where game_id = p_game_id and seat = game.turn_seat and user_id = auth.uid() and state = 'active';
  if me.user_id is null then
    raise exception 'Du bist nicht am Zug.';
  end if;

  if p_cell is null or p_cell not between 0 and 99 then
    raise exception 'Dieses Feld gibt es nicht.';
  end if;
  if p_cell = any(me.shots) then
    raise exception 'Dorthin hast du schon geschossen.';
  end if;

  perform public._schiffe_do_shoot(p_game_id, p_cell);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host überspringt: beim Aufstellen nach 90 s (85 s lassen Luft) stellt der Tisch zufällig auf,
-- danach nach 30 s schießt er zufällig, bis der andere dran ist.
create or replace function public.schiffe_skip(p_game_id uuid, p_waiting_since timestamptz)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
  v_seat smallint;
  v_user uuid;
  v_cell integer;
begin
  game := public._schiffe_lock(p_game_id);

  if not public._schiffe_is_host(p_game_id) then
    raise exception 'Nur der Host kann überspringen.';
  end if;

  if game.waiting_since is distinct from p_waiting_since or game.status <> 'playing' then
    return;
  end if;

  if game.waiting_since > now() - (case when game.phase = 'place' then interval '85 seconds'
                                        else interval '25 seconds' end) then
    raise exception 'Überspringen geht erst nach etwas Wartezeit.';
  end if;

  if game.phase = 'place' then
    for v_user in select user_id from public.schiffe_players
                  where game_id = p_game_id and not ready order by seat loop
      perform public._schiffe_set_fleet(p_game_id, v_user, public._schiffe_random_fleet());
    end loop;
  else
    v_seat := game.turn_seat;
    while game.status = 'playing' and game.turn_seat = v_seat loop
      select c into v_cell
      from generate_series(0, 99) c, public.schiffe_players p
      where p.game_id = p_game_id and p.seat = v_seat and c <> all(p.shots)
      order by random() limit 1;
      perform public._schiffe_do_shoot(p_game_id, v_cell);
      select * into game from public.schiffe_games where id = p_game_id;
    end loop;
  end if;
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Abbruch ohne Wertung, danach zurück in die Warte-Lobby (wie mensch_end_game)
create or replace function public.schiffe_end_game(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.schiffe_games;
begin
  game := public._schiffe_lock(p_game_id);

  if not public._schiffe_is_host(p_game_id) then
    raise exception 'Nur der Host kann das Spiel abbrechen.';
  end if;

  if game.status <> 'playing' then
    raise exception 'Das Spiel ist bereits vorbei.';
  end if;

  -- Abbruch: der Ergebnis-Trigger wertet das nicht (gilt nur in dieser Transaktion)
  perform set_config('game.aborted', 'on', true);

  update public.schiffe_games
  set status = 'finished', turn_seat = null, waiting_since = null
  where id = p_game_id;
  perform public._game_tick(game.lobby_id);
  perform public.schiffe_return_to_lobby(game.lobby_id);
end;
$$;

-- Zurück in die Warte-Lobby mit denselben Leuten (wie mensch_return_to_lobby).
create or replace function public.schiffe_return_to_lobby(p_lobby_id uuid)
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
  from public.schiffe_games where lobby_id = p_lobby_id
  for update;

  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  delete from public.schiffe_games where lobby_id = p_lobby_id;

  update public.multiplayer_lobbies
  set status = 'open', started_at = null
  where id = p_lobby_id;
end;
$$;

-- ===========================================================================
-- Schiffe versenken: Statistik
-- ===========================================================================

-- Ein Ergebnis je Spieler, score = versenkte Schiffe. Geht einer vorher, zählt nichts. Ein Fehler
-- hier darf den Zug nie abbrechen.
create or replace function public._schiffe_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.winner_seat is null then
    return null;
  end if;

  insert into public.game_results (game_id, user_id, game_key, placement, player_count, won, score)
  select new.id, p.user_id, 'schiffe', case when p.seat = new.winner_seat then 1 else 2 end, 2,
         p.seat = new.winner_seat, jsonb_array_length(p.sunk)
  from public.schiffe_players p
  where p.game_id = new.id and exists (select 1 from auth.users u where u.id = p.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, 0);
  end if;
  return null;
exception when others then
  raise warning 'Schiffe versenken: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists schiffe_games_record_result on public.schiffe_games;
create trigger schiffe_games_record_result
after update of status on public.schiffe_games
for each row when (new.status = 'finished' and old.status <> 'finished'
                   and current_setting('game.aborted', true) is distinct from 'on')
execute function public._schiffe_record_result();

-- ===========================================================================
-- Schiffe versenken: Rechte
-- ===========================================================================

revoke execute on function
  public._schiffe_fleet(integer[], boolean[]), public._schiffe_random_fleet(),
  public._schiffe_set_fleet(uuid, uuid, jsonb), public._schiffe_do_shoot(uuid, integer),
  public._schiffe_create_game(uuid), public._schiffe_remove_player(uuid, uuid),
  public._schiffe_on_member_removed(), public._schiffe_lock(uuid), public._schiffe_is_host(uuid),
  public._schiffe_record_result()
  from public, anon, authenticated;

revoke execute on function
  public.schiffe_place(uuid, integer[], boolean[]), public.schiffe_shoot(uuid, timestamptz, integer),
  public.schiffe_skip(uuid, timestamptz), public.schiffe_end_game(uuid),
  public.schiffe_return_to_lobby(uuid)
  from public, anon;

grant execute on function
  public.schiffe_place(uuid, integer[], boolean[]), public.schiffe_shoot(uuid, timestamptz, integer),
  public.schiffe_skip(uuid, timestamptz), public.schiffe_end_game(uuid),
  public.schiffe_return_to_lobby(uuid)
  to authenticated;

-- ===========================================================================
-- Lobby: Schiffe versenken wählen und starten
-- ===========================================================================

-- Ergänzt die beiden bestehenden Funktionen an je einer Stelle, statt sie ganz zu wiederholen;
-- findet sich die Stelle nicht, bricht die Migration ab. Rechte bleiben bei create or replace.
do $do$
declare
  v_def text;
  v_new text;
begin
  v_def := replace(pg_get_functiondef('public.set_lobby_game(uuid, text, jsonb)'::regprocedure), E'\r', '');
  if v_def not like '%schiffe%' then
    v_new := replace(v_def, $q$'mensch', 'roulette') then$q$, $q$'mensch', 'roulette', 'schiffe') then$q$);
    if v_new = v_def then
      raise exception 'set_lobby_game: Stelle nicht gefunden';
    end if;
    execute v_new;
  end if;

  v_def := replace(pg_get_functiondef('public.start_lobby(uuid)'::regprocedure), E'\r', '');
  if v_def not like '%schiffe%' then
    v_new := replace(v_def, $q$  if lobby.game_key = 'durak' and member_count > 6 then$q$,
$q$  if lobby.game_key = 'schiffe' and member_count > 2 then
    raise exception 'Schiffe versenken geht nur zu zweit.';
  end if;

  if lobby.game_key = 'durak' and member_count > 6 then$q$);
    v_new := replace(v_new, $q$  elsif lobby.game_key = 'roulette' then
    perform$q$, $q$  elsif lobby.game_key = 'schiffe' then
    perform public._schiffe_create_game(p_lobby_id);
  elsif lobby.game_key = 'roulette' then
    perform$q$);
    if (length(v_new) - length(replace(v_new, 'schiffe', ''))) / 7 <> 3 then
      raise exception 'start_lobby: Stelle nicht gefunden';
    end if;
    execute v_new;
  end if;
end;
$do$;
