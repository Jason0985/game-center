-- ===========================================================================
-- Durak
-- ===========================================================================

-- Durak (Podkidnoy, „Zulegen“) als Lobby-Spiel für 2–6 Spieler mit 36 Karten (6 bis Ass).
-- Jeder hat 6 Karten; die unterste Karte des Stapels liegt offen quer darunter und bestimmt
-- Trumpf. Es beginnt, wer den niedrigsten Trumpf hat. Der Angreifer legt eine Karte, der
-- Verteidiger schlägt sie mit einer höheren derselben Farbe oder mit Trumpf (Trumpf nur mit
-- höherem Trumpf). Danach dürfen alle außer dem Verteidiger Karten zulegen, deren Wert schon
-- auf dem Tisch liegt – höchstens 6 je Angriff und nie mehr, als der Verteidiger zu Beginn
-- Karten hatte. Schlägt er alles und sagen alle anderen „Fertig“, kommen die Karten weg und
-- er greift als Nächster an. Nimmt er auf, dürfen die anderen noch zulegen, er nimmt alles
-- und der Spieler nach ihm greift an. Danach füllen alle auf 6 auf: Angreifer zuerst,
-- Verteidiger zuletzt. Ist der Stapel leer, ist raus, wer keine Karten mehr hat. Wer am Ende
-- als Letzter Karten hält, ist der Durak.
--
-- Wie Uno: alle Züge über die security-definer-Funktionen unten, Clients lesen Spiel, Spieler
-- und ihre eigene Hand; Stapel ohne Policy und ohne Grants. Jede öffentliche Funktion erhöht
-- game_ticks genau einmal am Ende. Weil mehrere gleichzeitig zulegen dürfen, beziehen sich
-- Züge auf den Angriff (p_bout = turn_no) statt auf waiting_since; nur Überspringen braucht
-- waiting_since.
--
-- Karten: Wert + Farbe wie bei Blackjack ('6H', '10S', 'QD', 'AC'), Farben S/H/D/C.
-- table_cards: [{"a": Angriffskarte, "d": Abwehrkarte oder null, "s": Sitz des Angreifers}].

-- ===========================================================================
-- Durak: schema
-- ===========================================================================

create table if not exists public.durak_games (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null unique references public.multiplayer_lobbies(id) on delete cascade,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  seat_count smallint not null check (seat_count between 2 and 6),
  round_no integer not null default 1,
  -- Offen unter dem Stapel; bleibt zur Anzeige, auch wenn der Stapel leer ist
  trump_card text,
  trump_suit text check (trump_suit in ('S', 'H', 'D', 'C')),
  talon_count smallint not null default 0,
  discard_count smallint not null default 0,
  -- Wer den Angriff eröffnet und wer verteidigt (null, wenn beendet)
  attacker_seat smallint,
  defender_seat smallint,
  table_cards jsonb not null default '[]' check (jsonb_typeof(table_cards) = 'array'),
  -- Höchstzahl Angriffskarten in diesem Angriff: min(6, Karten des Verteidigers zu Beginn)
  bout_limit smallint not null default 6,
  -- Der Verteidiger nimmt auf; die anderen dürfen noch zulegen
  taking boolean not null default false,
  -- Wer in diesem Angriff „Fertig“ gesagt hat (bzw. nichts mehr legen kann)
  passed smallint[] not null default '{}',
  -- Verlierer der Runde; null bei Unentschieden oder Abbruch
  durak_seat smallint,
  -- Zählt jeden Angriff (p_bout der Züge)
  turn_no integer not null default 0,
  last_events jsonb not null default '[]' check (jsonb_typeof(last_events) = 'array'),
  round_log jsonb not null default '[]' check (jsonb_typeof(round_log) = 'array'),
  waiting_since timestamptz,
  created_at timestamptz not null default now()
);

-- user_id ohne Fremdschlüssel, wie uno_players
create table if not exists public.durak_players (
  game_id uuid not null references public.durak_games(id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat between 0 and 5),
  state text not null default 'active' check (state in ('active', 'left')),
  hand_count smallint not null default 0,
  -- Reihenfolge des Rausgehens (1 = zuerst raus; gleichzeitig = gleiche Zahl), null = noch dabei
  out_rank smallint,
  left_at timestamptz,
  primary key (game_id, user_id),
  unique (game_id, seat)
);

-- Geheim: jeder sieht nur seine eigene Zeile. Reihenfolge wie gezogen, sortiert wird in der App.
create table if not exists public.durak_hands (
  game_id uuid not null references public.durak_games(id) on delete cascade,
  seat smallint not null,
  user_id uuid not null,
  cards text[] not null default '{}',
  primary key (game_id, seat)
);

-- Geheim: keine Policy, keine Grants. talon[1] ist die nächste Karte, die letzte ist Trumpf.
create table if not exists public.durak_decks (
  game_id uuid primary key references public.durak_games(id) on delete cascade,
  talon text[] not null default '{}'
);

-- ===========================================================================
-- Durak: row level security and privileges
-- ===========================================================================

alter table public.durak_games enable row level security;

alter table public.durak_players enable row level security;

alter table public.durak_hands enable row level security;

alter table public.durak_decks enable row level security;

drop policy if exists "Multiplayer users can read durak games" on public.durak_games;
create policy "Multiplayer users can read durak games"
  on public.durak_games for select
  to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Multiplayer users can read durak players" on public.durak_players;
create policy "Multiplayer users can read durak players"
  on public.durak_players for select
  to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Players can read their own durak hand" on public.durak_hands;
create policy "Players can read their own durak hand"
  on public.durak_hands for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Guests only see their durak game" on public.durak_games;
create policy "Guests only see their durak game"
  on public.durak_games as restrictive for select
  to authenticated
  using (not (select public.is_guest()) or lobby_id = (select public.my_lobby_id()));

drop policy if exists "Guests only see their durak players" on public.durak_players;
create policy "Guests only see their durak players"
  on public.durak_players as restrictive for select
  to authenticated
  using (
    not (select public.is_guest())
    or game_id = (
      select g.id from public.durak_games g where g.lobby_id = (select public.my_lobby_id())
    )
  );

revoke all on public.durak_games, public.durak_players, public.durak_hands, public.durak_decks
  from anon;

revoke insert, update, delete, truncate, references, trigger
  on public.durak_games, public.durak_players, public.durak_hands from authenticated;

grant select on public.durak_games, public.durak_players, public.durak_hands to authenticated;

revoke all on public.durak_decks from authenticated;

-- Durak in Lobby, Statistik und Spielvorschlägen zulassen
alter table public.multiplayer_lobbies
  drop constraint if exists multiplayer_lobbies_game_key_check,
  add constraint multiplayer_lobbies_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak'));

alter table public.game_results
  drop constraint if exists game_results_game_key_check,
  add constraint game_results_game_key_check
    check (game_key in ('flip-7', 'skip-bo', 'uno', 'blackjack', 'nimm-6', 'skyjo', 'kniffel',
                        'mensch', 'imposter', 'werwolf', 'durak'));

alter table public.lobby_messages
  drop constraint if exists lobby_messages_game_key_check,
  add constraint lobby_messages_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak'));

-- ===========================================================================
-- Durak: engine (intern, nicht über /rest/v1/rpc aufrufbar)
-- ===========================================================================

-- Wert einer Karte: 6–10, Bube 11, Dame 12, König 13, Ass 14
create or replace function public._durak_value(p_card text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case left(p_card, length(p_card) - 1)
    when 'J' then 11 when 'Q' then 12 when 'K' then 13 when 'A' then 14
    else left(p_card, length(p_card) - 1)::integer
  end;
$$;

-- Schlägt p_defense die Karte p_attack? Gespiegelt in durak.model.ts (beats).
create or replace function public._durak_beats(p_attack text, p_defense text, p_trump text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when right(p_defense, 1) = right(p_attack, 1)
      then public._durak_value(p_defense) > public._durak_value(p_attack)
    else right(p_defense, 1) = p_trump
  end;
$$;

-- 36 Karten, gemischt
create or replace function public._durak_new_deck()
returns text[]
language sql
volatile
set search_path = ''
as $$
  select array_agg(r || s order by random())
  from unnest(array['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']) as r,
       unnest(array['S', 'H', 'D', 'C']) as s;
$$;

-- Werte, die gerade auf dem Tisch liegen (Angriff und Abwehr): nur diese darf man zulegen
create or replace function public._durak_table_values(p_table jsonb)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(distinct public._durak_value(v)), '{}')
  from jsonb_array_elements(p_table) as e,
       lateral (values (e ->> 'a'), (e ->> 'd')) as t(v)
  where v is not null;
$$;

-- Ereignis: immer für die Animation (last_events), mit p_history auch im Verlauf (letzte 60)
create or replace function public._durak_log(p_game_id uuid, p_event jsonb, p_history boolean default true)
returns void
language sql
security definer set search_path = ''
as $$
  update public.durak_games
  set last_events = last_events || jsonb_build_array(p_event),
      round_log = case when not p_history then round_log else (
        select coalesce(jsonb_agg(l.e order by l.i), '[]'::jsonb)
        from jsonb_array_elements(
               round_log || jsonb_build_array(p_event || jsonb_build_object('r', turn_no, 'at', now()))
             ) with ordinality as l(e, i)
        where l.i > jsonb_array_length(round_log) - 59
      ) end
  where id = p_game_id;
$$;

-- Nächster Sitz nach p_from (reihum), der noch Karten spielt (nicht raus, nicht gegangen)
create or replace function public._durak_next_in(p_game_id uuid, p_from smallint)
returns smallint
language sql
stable
security definer set search_path = ''
as $$
  select p.seat
  from public.durak_players p
  join public.durak_games g on g.id = p.game_id
  where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null and p.seat <> p_from
  order by (p.seat - p_from + g.seat_count) % g.seat_count
  limit 1;
$$;

-- Bis zu p_n Karten vom Stapel für einen Sitz; gibt die Anzahl zurück. Nie loggen, welche.
create or replace function public._durak_draw(p_game_id uuid, p_seat smallint, p_n integer)
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  v_talon text[];
  v_taken text[];
begin
  if p_n <= 0 then
    return 0;
  end if;
  select talon into v_talon from public.durak_decks where game_id = p_game_id for update;
  v_taken := coalesce(v_talon[1:p_n], '{}');
  if cardinality(v_taken) = 0 then
    return 0;
  end if;
  update public.durak_decks
  set talon = coalesce(v_talon[cardinality(v_taken) + 1:], '{}')
  where game_id = p_game_id;
  update public.durak_hands set cards = cards || v_taken
  where game_id = p_game_id and seat = p_seat;
  update public.durak_players set hand_count = hand_count + cardinality(v_taken)
  where game_id = p_game_id and seat = p_seat;
  update public.durak_games set talon_count = talon_count - cardinality(v_taken)
  where id = p_game_id;
  return cardinality(v_taken);
end;
$$;

-- Nach dem Angriff auf 6 auffüllen: Angreifer zuerst, dann reihum die anderen, Verteidiger zuletzt
create or replace function public._durak_refill(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
  v_n integer;
begin
  select * into game from public.durak_games where id = p_game_id;
  for v_seat in
    select p.seat
    from public.durak_players p
    where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
    order by p.seat = game.defender_seat,
             (p.seat - game.attacker_seat + game.seat_count) % game.seat_count
  loop
    select greatest(0, 6 - hand_count) into v_n
    from public.durak_players where game_id = p_game_id and seat = v_seat;
    v_n := public._durak_draw(p_game_id, v_seat, v_n);
    if v_n > 0 then
      perform public._durak_log(p_game_id,
        jsonb_build_object('t', 'draw', 'seat', v_seat, 'n', v_n), false);
    end if;
  end loop;
end;
$$;

-- Neuer Angriff: p_attacker eröffnet, der Nächste verteidigt
create or replace function public._durak_new_bout(p_game_id uuid, p_attacker smallint)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_defender smallint;
  v_limit integer;
begin
  v_defender := public._durak_next_in(p_game_id, p_attacker);
  select least(6, hand_count) into v_limit
  from public.durak_players where game_id = p_game_id and seat = v_defender;
  update public.durak_games
  set attacker_seat = p_attacker, defender_seat = v_defender, bout_limit = coalesce(v_limit, 6),
      table_cards = '[]', taking = false, passed = '{}', turn_no = turn_no + 1,
      waiting_since = now()
  where id = p_game_id;
end;
$$;

-- Angriff zu Ende: abwerfen bzw. aufnehmen, auffüllen, Rausgehen prüfen, nächster Angriff
create or replace function public._durak_end_bout(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_cards text[];
  v_rank integer;
  v_seat smallint;
  v_left integer;
  v_next smallint;
begin
  select * into game from public.durak_games where id = p_game_id;

  select coalesce(array_agg(v), '{}') into v_cards
  from jsonb_array_elements(game.table_cards) as e,
       lateral (values (e ->> 'a'), (e ->> 'd')) as t(v)
  where v is not null;

  if game.taking then
    update public.durak_hands set cards = cards || v_cards
    where game_id = p_game_id and seat = game.defender_seat;
    update public.durak_players set hand_count = hand_count + cardinality(v_cards)
    where game_id = p_game_id and seat = game.defender_seat;
    perform public._durak_log(p_game_id,
      jsonb_build_object('t', 'take', 'seat', game.defender_seat, 'n', cardinality(v_cards)));
  else
    update public.durak_games set discard_count = discard_count + cardinality(v_cards)
    where id = p_game_id;
    perform public._durak_log(p_game_id,
      jsonb_build_object('t', 'beaten', 'seat', game.defender_seat, 'n', cardinality(v_cards)));
  end if;

  update public.durak_games set table_cards = '[]', taking = false, passed = '{}'
  where id = p_game_id;
  perform public._durak_refill(p_game_id);

  -- Stapel leer: wer keine Karten mehr hat, ist raus (gleichzeitig = gleicher Rang)
  if (select talon_count from public.durak_games where id = p_game_id) = 0 then
    select coalesce(max(out_rank), 0) + 1 into v_rank
    from public.durak_players where game_id = p_game_id;
    for v_seat in
      update public.durak_players set out_rank = v_rank
      where game_id = p_game_id and state = 'active' and out_rank is null and hand_count = 0
      returning seat
    loop
      perform public._durak_log(p_game_id, jsonb_build_object('t', 'out', 'seat', v_seat));
    end loop;
  end if;

  select count(*) into v_left
  from public.durak_players
  where game_id = p_game_id and state = 'active' and out_rank is null;

  if v_left <= 1 then
    select seat into v_seat
    from public.durak_players
    where game_id = p_game_id and state = 'active' and out_rank is null;
    update public.durak_games
    set durak_seat = v_seat, attacker_seat = null, defender_seat = null, waiting_since = null
    where id = p_game_id;
    if v_seat is null then
      perform public._durak_log(p_game_id, jsonb_build_object('t', 'tie'));
    else
      perform public._durak_log(p_game_id, jsonb_build_object('t', 'durak', 'seat', v_seat));
    end if;
    update public.durak_games set status = 'finished' where id = p_game_id;
    return;
  end if;

  -- Abgewehrt: der Verteidiger greift an (ist er raus, der Nächste); aufgenommen: der nach ihm
  if not game.taking and exists (
       select 1 from public.durak_players
       where game_id = p_game_id and seat = game.defender_seat
         and state = 'active' and out_rank is null) then
    v_next := game.defender_seat;
  else
    v_next := public._durak_next_in(p_game_id, game.defender_seat);
  end if;
  perform public._durak_new_bout(p_game_id, v_next);
end;
$$;

-- Nach jedem Zug: wer nichts mehr zulegen kann, gilt als fertig; sind alle Angreifer fertig und
-- ist alles geschlagen bzw. nimmt der Verteidiger auf, endet der Angriff.
create or replace function public._durak_settle(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_count integer;
  v_open integer;
  v_defender_hand integer;
  v_values integer[];
begin
  select * into game from public.durak_games where id = p_game_id;
  if game.status <> 'playing' or jsonb_array_length(game.table_cards) = 0 then
    return;
  end if;

  v_count := jsonb_array_length(game.table_cards);
  select count(*) into v_open
  from jsonb_array_elements(game.table_cards) as e where e -> 'd' = 'null'::jsonb or not (e ? 'd');
  select hand_count into v_defender_hand
  from public.durak_players where game_id = p_game_id and seat = game.defender_seat;
  v_values := public._durak_table_values(game.table_cards);

  update public.durak_games g
  set passed = g.passed || coalesce((
    select array_agg(p.seat order by p.seat)
    from public.durak_players p
    join public.durak_hands h on h.game_id = p.game_id and h.seat = p.seat
    where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
      and p.seat <> game.defender_seat and not (p.seat = any (game.passed))
      and not (
        v_count < game.bout_limit
        and (game.taking or v_open < v_defender_hand)
        and exists (select 1 from unnest(h.cards) as c where public._durak_value(c) = any (v_values))
      )
  ), '{}')
  where g.id = p_game_id
  returning * into game;

  if (game.taking or v_open = 0)
     and not exists (
       select 1 from public.durak_players p
       where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
         and p.seat <> game.defender_seat and not (p.seat = any (game.passed))) then
    perform public._durak_end_bout(p_game_id);
  end if;
end;
$$;

-- Neue Runde: mischen, je 6 Karten, Trumpf aufdecken; den niedrigsten Trumpf hat der Angreifer
create or replace function public._durak_start_round(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_deck text[];
  v_trump text;
  v_players integer;
  v_attacker smallint;
  v_low text;
begin
  select * into game from public.durak_games where id = p_game_id;
  v_deck := public._durak_new_deck();
  v_trump := v_deck[36];

  update public.durak_hands set cards = '{}' where game_id = p_game_id;
  update public.durak_players set hand_count = 0, out_rank = null where game_id = p_game_id;

  update public.durak_hands h
  set cards = v_deck[a.i * 6 + 1 : a.i * 6 + 6]
  from (
    select seat, (row_number() over (order by seat) - 1)::integer as i
    from public.durak_players where game_id = p_game_id and state = 'active'
  ) a
  where h.game_id = p_game_id and h.seat = a.seat;
  update public.durak_players set hand_count = 6 where game_id = p_game_id and state = 'active';

  select count(*) into v_players
  from public.durak_players where game_id = p_game_id and state = 'active';

  insert into public.durak_decks as d (game_id, talon)
  values (p_game_id, coalesce(v_deck[v_players * 6 + 1 :], '{}'))
  on conflict (game_id) do update set talon = excluded.talon;

  -- Niedrigster Trumpf eröffnet; hat niemand Trumpf, der erste Sitz
  select h.seat, c into v_attacker, v_low
  from public.durak_hands h
  join public.durak_players p on p.game_id = h.game_id and p.seat = h.seat and p.state = 'active',
       unnest(h.cards) as c
  where h.game_id = p_game_id and right(c, 1) = right(v_trump, 1)
  order by public._durak_value(c)
  limit 1;
  if v_attacker is null then
    select min(seat) into v_attacker
    from public.durak_players where game_id = p_game_id and state = 'active';
  end if;

  update public.durak_games
  set status = 'playing', trump_card = v_trump, trump_suit = right(v_trump, 1),
      talon_count = greatest(0, 36 - v_players * 6), discard_count = 0, durak_seat = null,
      last_events = '[]'
  where id = p_game_id;

  perform public._durak_log(p_game_id, jsonb_build_object(
    't', 'start', 'round', game.round_no, 'seat', v_attacker, 'card', v_low));
  perform public._durak_new_bout(p_game_id, v_attacker);
end;
$$;

-- Ersetzt ein altes Spiel der Lobby. Sitze in Beitrittsreihenfolge, Host zuerst. Der Aufrufer
-- (start_lobby) hält die Sperren auf Lobby und Mitglieder.
create or replace function public._durak_create_game(p_lobby_id uuid)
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
  delete from public.durak_games where lobby_id = p_lobby_id;

  select count(*) into v_count from public.multiplayer_lobby_members where lobby_id = p_lobby_id;

  insert into public.durak_games (lobby_id, seat_count)
  values (p_lobby_id, v_count)
  returning id into new_game_id;

  insert into public.durak_players (game_id, user_id, seat)
  select new_game_id, m.user_id,
         (row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1)
  from public.multiplayer_lobby_members m
  where m.lobby_id = p_lobby_id;

  insert into public.durak_hands (game_id, seat, user_id)
  select game_id, seat, user_id from public.durak_players where game_id = new_game_id;

  perform public._durak_start_round(new_game_id);
  perform public._game_tick(p_lobby_id);
end;
$$;

-- Zug-Bausteine ohne Rechteprüfung (die machen die öffentlichen Funktionen)
create or replace function public._durak_do_attack(p_game_id uuid, p_seat smallint, p_card text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.durak_hands set cards = array_remove(cards, p_card)
  where game_id = p_game_id and seat = p_seat;
  update public.durak_players set hand_count = hand_count - 1
  where game_id = p_game_id and seat = p_seat;
  update public.durak_games
  set table_cards = table_cards || jsonb_build_array(
        jsonb_build_object('a', p_card, 'd', null, 's', p_seat)),
      passed = '{}', waiting_since = now()
  where id = p_game_id;
  perform public._durak_log(p_game_id,
    jsonb_build_object('t', 'attack', 'seat', p_seat, 'card', p_card));
end;
$$;

create or replace function public._durak_do_take(p_game_id uuid, p_seat smallint)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  update public.durak_games set taking = true, passed = '{}', waiting_since = now()
  where id = p_game_id;
  perform public._durak_log(p_game_id, jsonb_build_object('t', 'taking', 'seat', p_seat));
end;
$$;

-- Ein Spieler verlässt das Spiel (Kick, Verlassen, Konto gelöscht); seine Karten sind aus dem
-- Spiel. Wirft nie, damit Verlassen der Lobby immer klappt.
create or replace function public._durak_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  player public.durak_players;
  v_cards integer;
  v_next smallint;
begin
  begin
    select * into game from public.durak_games where id = p_game_id;
    if not found then
      return;
    end if;

    select * into player
    from public.durak_players where game_id = p_game_id and user_id = p_user_id;
    if not found or player.state = 'left' then
      return;
    end if;

    update public.durak_players set state = 'left', left_at = now(), hand_count = 0
    where game_id = p_game_id and seat = player.seat;
    update public.durak_hands set cards = '{}' where game_id = p_game_id and seat = player.seat;

    if game.status <> 'playing' or player.out_rank is not null then
      return;
    end if;

    update public.durak_games
    set last_events = '[]', discard_count = discard_count + player.hand_count
    where id = p_game_id;
    perform public._durak_log(p_game_id, jsonb_build_object('t', 'left', 'seat', player.seat));

    if (select count(*) from public.durak_players
        where game_id = p_game_id and state = 'active' and out_rank is null) < 2 then
      update public.durak_games
      set status = 'finished', durak_seat = null, attacker_seat = null, defender_seat = null,
          table_cards = '[]', taking = false, passed = '{}', waiting_since = null
      where id = p_game_id;
      return;
    end if;

    if player.seat in (game.attacker_seat, game.defender_seat) then
      -- Angriff fällt aus: Tischkarten weg, neu eröffnen
      select count(*) into v_cards
      from jsonb_array_elements(game.table_cards) as e,
           lateral (values (e ->> 'a'), (e ->> 'd')) as t(v)
      where v is not null;
      update public.durak_games set discard_count = discard_count + v_cards where id = p_game_id;
      if player.seat = game.attacker_seat then
        v_next := public._durak_next_in(p_game_id, player.seat);
      else
        v_next := game.attacker_seat;
      end if;
      perform public._durak_new_bout(p_game_id, v_next);
    else
      update public.durak_games set passed = array_remove(passed, player.seat)
      where id = p_game_id;
      perform public._durak_settle(p_game_id);
    end if;
  exception when others then
    raise warning 'Durak: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

create or replace function public._durak_on_member_removed()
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
  from public.durak_games where lobby_id = old.lobby_id
  for update;

  if v_game_id is not null then
    perform public._durak_remove_player(v_game_id, old.user_id);
    perform public._game_tick(old.lobby_id);
  end if;
  return null;
end;
$$;

-- Läuft neben den Triggern der anderen Spiele; jeder findet nur sein eigenes Spiel.
drop trigger if exists multiplayer_lobby_members_durak_leave on public.multiplayer_lobby_members;
create trigger multiplayer_lobby_members_durak_leave
after delete on public.multiplayer_lobby_members
for each row execute function public._durak_on_member_removed();

-- Sperrt das Spiel für eine öffentliche Funktion (immer zuerst, vor allen Schreibzugriffen)
create or replace function public._durak_lock(p_game_id uuid)
returns public.durak_games
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into game from public.durak_games where id = p_game_id for update;
  if game.id is null then
    raise exception 'Dieses Spiel gibt es nicht mehr.';
  end if;
  return game;
end;
$$;

create or replace function public._durak_is_host(p_game_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.durak_games g
    join public.multiplayer_lobbies l on l.id = g.lobby_id
    where g.id = p_game_id and l.host_user_id = auth.uid()
  );
$$;

-- Sitz des Aufrufers, wenn das Spiel läuft, der Angriff p_bout noch gilt und er mitspielt.
-- null = veraltete Ansicht (nichts tun); nicht (mehr) dabei wirft.
create or replace function public._durak_my_seat(p_game public.durak_games, p_bout integer)
returns smallint
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  player public.durak_players;
begin
  if p_game.status <> 'playing' or p_game.turn_no is distinct from p_bout then
    return null;
  end if;
  select * into player
  from public.durak_players where game_id = p_game.id and user_id = auth.uid();
  if not found or player.state <> 'active' then
    raise exception 'Du spielst in diesem Spiel nicht mit.';
  end if;
  if player.out_rank is not null then
    raise exception 'Du bist schon raus.';
  end if;
  return player.seat;
end;
$$;

revoke execute on function public._durak_value(text) from public, anon, authenticated;
revoke execute on function public._durak_beats(text, text, text) from public, anon, authenticated;
revoke execute on function public._durak_new_deck() from public, anon, authenticated;
revoke execute on function public._durak_table_values(jsonb) from public, anon, authenticated;
revoke execute on function public._durak_log(uuid, jsonb, boolean) from public, anon, authenticated;
revoke execute on function public._durak_next_in(uuid, smallint) from public, anon, authenticated;
revoke execute on function public._durak_draw(uuid, smallint, integer) from public, anon, authenticated;
revoke execute on function public._durak_refill(uuid) from public, anon, authenticated;
revoke execute on function public._durak_new_bout(uuid, smallint) from public, anon, authenticated;
revoke execute on function public._durak_end_bout(uuid) from public, anon, authenticated;
revoke execute on function public._durak_settle(uuid) from public, anon, authenticated;
revoke execute on function public._durak_start_round(uuid) from public, anon, authenticated;
revoke execute on function public._durak_create_game(uuid) from public, anon, authenticated;
revoke execute on function public._durak_do_attack(uuid, smallint, text) from public, anon, authenticated;
revoke execute on function public._durak_do_take(uuid, smallint) from public, anon, authenticated;
revoke execute on function public._durak_remove_player(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._durak_on_member_removed() from public, anon, authenticated;
revoke execute on function public._durak_lock(uuid) from public, anon, authenticated;
revoke execute on function public._durak_is_host(uuid) from public, anon, authenticated;
revoke execute on function public._durak_my_seat(public.durak_games, integer) from public, anon, authenticated;

-- ===========================================================================
-- Durak: öffentliche Funktionen
-- ===========================================================================

-- Angreifen bzw. zulegen: die erste Karte nur der Angreifer, danach alle außer dem Verteidiger
-- mit einem Wert, der schon auf dem Tisch liegt
create or replace function public.durak_attack(p_game_id uuid, p_bout integer, p_card text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
  v_open integer;
  v_defender_hand integer;
begin
  game := public._durak_lock(p_game_id);
  v_seat := public._durak_my_seat(game, p_bout);
  if v_seat is null then
    return;
  end if;

  if v_seat = game.defender_seat then
    raise exception 'Du verteidigst gerade – leg deine Karte auf eine Angriffskarte.';
  end if;

  if not exists (select 1 from public.durak_hands
                 where game_id = p_game_id and seat = v_seat and p_card = any (cards)) then
    raise exception 'Diese Karte hast du nicht.';
  end if;

  if jsonb_array_length(game.table_cards) = 0 then
    if v_seat <> game.attacker_seat then
      raise exception 'Die erste Karte legt der Angreifer.';
    end if;
  else
    if not (public._durak_value(p_card) = any (public._durak_table_values(game.table_cards))) then
      raise exception 'Zulegen darfst du nur Werte, die schon auf dem Tisch liegen.';
    end if;
    if jsonb_array_length(game.table_cards) >= game.bout_limit then
      raise exception 'In diesem Angriff geht keine Karte mehr dazu.';
    end if;
    select count(*) into v_open
    from jsonb_array_elements(game.table_cards) as e where e -> 'd' = 'null'::jsonb;
    select hand_count into v_defender_hand
    from public.durak_players where game_id = p_game_id and seat = game.defender_seat;
    if not game.taking and v_open >= v_defender_hand then
      raise exception 'Der Verteidiger hat nicht mehr Karten.';
    end if;
  end if;

  update public.durak_games set last_events = '[]' where id = p_game_id;
  perform public._durak_do_attack(p_game_id, v_seat, p_card);
  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Verteidigen: Karte p_card auf die Angriffskarte Nummer p_index (ab 0)
create or replace function public.durak_defend(p_game_id uuid, p_bout integer, p_index integer, p_card text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
  v_pair jsonb;
begin
  game := public._durak_lock(p_game_id);
  v_seat := public._durak_my_seat(game, p_bout);
  if v_seat is null then
    return;
  end if;

  if v_seat <> game.defender_seat then
    raise exception 'Verteidigen darf nur, wer angegriffen wird.';
  end if;
  if game.taking then
    raise exception 'Du nimmst die Karten schon auf.';
  end if;

  v_pair := game.table_cards -> p_index;
  if p_index is null or v_pair is null then
    raise exception 'Diese Angriffskarte gibt es nicht.';
  end if;
  if v_pair -> 'd' <> 'null'::jsonb then
    raise exception 'Diese Karte ist schon geschlagen.';
  end if;

  if not exists (select 1 from public.durak_hands
                 where game_id = p_game_id and seat = v_seat and p_card = any (cards)) then
    raise exception 'Diese Karte hast du nicht.';
  end if;

  if not public._durak_beats(v_pair ->> 'a', p_card, game.trump_suit) then
    raise exception 'Diese Karte sticht nicht.';
  end if;

  update public.durak_hands set cards = array_remove(cards, p_card)
  where game_id = p_game_id and seat = v_seat;
  update public.durak_players set hand_count = hand_count - 1
  where game_id = p_game_id and seat = v_seat;
  update public.durak_games
  set last_events = '[]',
      table_cards = jsonb_set(table_cards, array[p_index::text, 'd'], to_jsonb(p_card)),
      waiting_since = now()
  where id = p_game_id;
  perform public._durak_log(p_game_id, jsonb_build_object(
    't', 'defend', 'seat', v_seat, 'card', p_card, 'on', v_pair ->> 'a'));
  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Der Verteidiger nimmt auf (die anderen dürfen noch zulegen)
create or replace function public.durak_take(p_game_id uuid, p_bout integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
begin
  game := public._durak_lock(p_game_id);
  v_seat := public._durak_my_seat(game, p_bout);
  if v_seat is null or game.taking then
    return;
  end if;

  if v_seat <> game.defender_seat then
    raise exception 'Aufnehmen kann nur, wer angegriffen wird.';
  end if;
  if not exists (select 1 from jsonb_array_elements(game.table_cards) as e
                 where e -> 'd' = 'null'::jsonb) then
    raise exception 'Es liegt nichts zum Aufnehmen.';
  end if;

  update public.durak_games set last_events = '[]' where id = p_game_id;
  perform public._durak_do_take(p_game_id, v_seat);
  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- „Fertig“: in diesem Angriff nichts mehr zulegen
create or replace function public.durak_pass(p_game_id uuid, p_bout integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
begin
  game := public._durak_lock(p_game_id);
  v_seat := public._durak_my_seat(game, p_bout);
  if v_seat is null or v_seat = any (game.passed) then
    return;
  end if;

  if v_seat = game.defender_seat then
    raise exception 'Du verteidigst gerade.';
  end if;
  if jsonb_array_length(game.table_cards) = 0 then
    raise exception 'Erst muss angegriffen werden.';
  end if;

  update public.durak_games
  set last_events = '[]', passed = passed || v_seat, waiting_since = now()
  where id = p_game_id;
  perform public._durak_log(p_game_id, jsonb_build_object('t', 'pass', 'seat', v_seat), false);
  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host nach 30 s Wartezeit (25 s lassen Luft): eröffnet der Angreifer nicht, legt der Tisch
-- seine niedrigste Karte (Trumpf zuletzt); wartet der Verteidiger, nimmt er auf; sonst sind
-- alle Angreifer fertig.
create or replace function public.durak_skip(p_game_id uuid, p_waiting_since timestamptz)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_card text;
begin
  game := public._durak_lock(p_game_id);

  if not public._durak_is_host(p_game_id) then
    raise exception 'Nur der Host kann überspringen.';
  end if;

  if game.status <> 'playing' or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  if game.waiting_since > now() - interval '25 seconds' then
    raise exception 'Überspringen geht erst nach 30 Sekunden Wartezeit.';
  end if;

  update public.durak_games set last_events = '[]' where id = p_game_id;

  if jsonb_array_length(game.table_cards) = 0 then
    select c into v_card
    from public.durak_hands h, unnest(h.cards) as c
    where h.game_id = p_game_id and h.seat = game.attacker_seat
    order by right(c, 1) = game.trump_suit, public._durak_value(c)
    limit 1;
    if v_card is null then
      raise exception 'Der Angreifer hat keine Karte mehr.';
    end if;
    perform public._durak_log(p_game_id, jsonb_build_object('t', 'skip', 'seat', game.attacker_seat));
    perform public._durak_do_attack(p_game_id, game.attacker_seat, v_card);
  elsif not game.taking and exists (
          select 1 from jsonb_array_elements(game.table_cards) as e
          where e -> 'd' = 'null'::jsonb) then
    perform public._durak_log(p_game_id, jsonb_build_object('t', 'skip', 'seat', game.defender_seat));
    perform public._durak_do_take(p_game_id, game.defender_seat);
  else
    perform public._durak_log(p_game_id, jsonb_build_object('t', 'skip', 'seat', game.attacker_seat));
    update public.durak_games g
    set passed = coalesce((
      select array_agg(p.seat) from public.durak_players p
      where p.game_id = p_game_id and p.state = 'active' and p.out_rank is null
        and p.seat <> g.defender_seat), '{}'),
        waiting_since = now()
    where g.id = p_game_id;
  end if;

  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host bricht die Runde ab: ohne Durak und ohne Wertung
create or replace function public.durak_end_game(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
begin
  game := public._durak_lock(p_game_id);

  if not public._durak_is_host(p_game_id) then
    raise exception 'Nur der Host kann das Spiel beenden.';
  end if;

  if game.status <> 'playing' then
    raise exception 'Das Spiel ist bereits beendet.';
  end if;

  -- Abbruch: der Ergebnis-Trigger wertet das nicht (gilt nur in dieser Transaktion)
  perform set_config('game.aborted', 'on', true);

  update public.durak_games
  set last_events = '[]', status = 'finished', durak_seat = null, attacker_seat = null,
      defender_seat = null, waiting_since = null, taking = false, passed = '{}'
  where id = p_game_id;
  perform public._durak_log(p_game_id, jsonb_build_object('t', 'end'));
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host startet die nächste Runde mit denselben Leuten. p_round_no: die Runde, die er gesehen hat.
create or replace function public.durak_next_round(p_game_id uuid, p_round_no integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
begin
  game := public._durak_lock(p_game_id);

  if not public._durak_is_host(p_game_id) then
    raise exception 'Nur der Host kann die nächste Runde starten.';
  end if;

  if game.status <> 'finished' or game.round_no is distinct from p_round_no then
    return;
  end if;

  if (select count(*) from public.durak_players
      where game_id = p_game_id and state = 'active') < 2 then
    raise exception 'Für eine neue Runde braucht es mindestens 2 Spieler.';
  end if;

  update public.durak_games set round_no = round_no + 1 where id = p_game_id;
  perform public._durak_start_round(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Zurück in die Warte-Lobby mit denselben Leuten (wie uno_return_to_lobby).
-- Sperrreihenfolge Lobby -> Mitglieder -> Spiel wie Verlassen/Kick.
create or replace function public.durak_return_to_lobby(p_lobby_id uuid)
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
  from public.durak_games where lobby_id = p_lobby_id
  for update;

  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  delete from public.durak_games where lobby_id = p_lobby_id;

  update public.multiplayer_lobbies
  set status = 'open', started_at = null
  where id = p_lobby_id;
end;
$$;

revoke execute on function public.durak_attack(uuid, integer, text) from public, anon;
revoke execute on function public.durak_defend(uuid, integer, integer, text) from public, anon;
revoke execute on function public.durak_take(uuid, integer) from public, anon;
revoke execute on function public.durak_pass(uuid, integer) from public, anon;
revoke execute on function public.durak_skip(uuid, timestamptz) from public, anon;
revoke execute on function public.durak_end_game(uuid) from public, anon;
revoke execute on function public.durak_next_round(uuid, integer) from public, anon;
revoke execute on function public.durak_return_to_lobby(uuid) from public, anon;

grant execute on function public.durak_attack(uuid, integer, text) to authenticated;
grant execute on function public.durak_defend(uuid, integer, integer, text) to authenticated;
grant execute on function public.durak_take(uuid, integer) to authenticated;
grant execute on function public.durak_pass(uuid, integer) to authenticated;
grant execute on function public.durak_skip(uuid, timestamptz) to authenticated;
grant execute on function public.durak_end_game(uuid) to authenticated;
grant execute on function public.durak_next_round(uuid, integer) to authenticated;
grant execute on function public.durak_return_to_lobby(uuid) to authenticated;

-- ===========================================================================
-- Durak: Statistik und Abend-Wertung
-- ===========================================================================

-- Je Runde ein Ergebnis je Spieler: Platz nach Reihenfolge des Rausgehens, der Durak zuletzt,
-- wer gegangen ist, ganz hinten. Gewonnen hat, wer zuerst raus war. Allein am Ende zählt
-- nichts. Ein Fehler hier darf den Zug nie abbrechen.
create or replace function public._durak_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if (select count(*) from public.durak_players
      where game_id = new.id and state <> 'left') < 2 then
    return null;
  end if;

  insert into public.game_results
    (game_id, round_no, user_id, game_key, placement, player_count, won, score)
  select new.id, new.round_no, r.user_id, 'durak', r.placement, r.player_count,
         coalesce(r.out_rank = 1 and r.state <> 'left', false), null
  from (
    select p.user_id, p.state, p.out_rank,
           rank() over (order by p.state = 'left', p.out_rank nulls last) as placement,
           count(*) over () as player_count
    from public.durak_players p
    where p.game_id = new.id
  ) r
  where exists (select 1 from auth.users u where u.id = r.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, new.round_no);
  end if;
  return null;
exception when others then
  raise warning 'Durak: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists durak_games_record_result on public.durak_games;
create trigger durak_games_record_result
after update of status on public.durak_games
for each row when (new.status = 'finished' and old.status <> 'finished'
                   and current_setting('game.aborted', true) is distinct from 'on')
execute function public._durak_record_result();

revoke execute on function public._durak_record_result() from public, anon, authenticated;

-- ===========================================================================
-- Lobby: Durak wählen und starten
-- ===========================================================================

-- Wie in 20261201120200_lobby_imposter_werwolf.sql, plus Durak (ohne Einstellungen, 2–6).
-- Rechte bleiben bei create or replace.
create or replace function public.set_lobby_game(p_lobby_id uuid, p_game_key text, p_settings jsonb)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  target jsonb;
  target_score integer;
  stock jsonb;
  money jsonb;
  settings jsonb;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  -- Sperre gegen gleichzeitiges Starten
  perform 1 from public.multiplayer_lobbies
  where id = p_lobby_id and host_user_id = auth.uid() and status = 'open'
  for update;

  if not found then
    raise exception 'Nur der Host kann das Spiel einstellen.';
  end if;

  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'Ungültige Einstellungen.';
  end if;

  if p_game_key = 'flip-7' then
    if not (p_settings ? 'targetScore') then
      raise exception 'Ungültige Einstellungen.';
    end if;

    target := p_settings -> 'targetScore';
    if jsonb_typeof(target) = 'null' then
      target_score := null;
    elsif jsonb_typeof(target) = 'number'
          and target::numeric = trunc(target::numeric)
          and target::numeric between 50 and 1000 then
      target_score := target::numeric::integer;
    else
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := jsonb_build_object('targetScore', target_score);
  elsif p_game_key = 'skip-bo' then
    -- {} = Standard nach Spielerzahl, sonst genau {"stockSize": 5..50}
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      stock := p_settings -> 'stockSize';
      if (select count(*) from jsonb_object_keys(p_settings)) <> 1
         or jsonb_typeof(stock) is distinct from 'number'
         or stock::numeric <> trunc(stock::numeric)
         or stock::numeric not between 5 and 50 then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object('stockSize', stock::numeric::integer);
    end if;
  elsif p_game_key in ('monopoly', 'nimm-6', 'kniffel', 'mensch', 'durak') then
    -- Monopoly läuft extern, Nimm 6, Kniffel, Mensch und Durak haben keine Einstellungen
    if p_settings <> '{}'::jsonb then
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := '{}'::jsonb;
  elsif p_game_key = 'uno' then
    -- Genau die drei Hausregeln, jede als true/false
    if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
         is distinct from array['drawUntilPlayable', 'sevenZero', 'stacking']
       or exists (select 1 from jsonb_each(p_settings) as e where jsonb_typeof(e.value) <> 'boolean') then
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := p_settings;
  elsif p_game_key = 'blackjack' then
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      money := p_settings -> 'startMoney';
      if (select count(*) from jsonb_object_keys(p_settings)) <> 1
         or jsonb_typeof(money) is distinct from 'number'
         or money::numeric <> trunc(money::numeric)
         or money::numeric not between 100 and 10000
         or money::numeric % 10 <> 0 then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object('startMoney', money::numeric::integer);
    end if;
  elsif p_game_key = 'skyjo' then
    -- {} = Standard (100, beide Regeln an), sonst genau die drei Werte
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
           is distinct from array['clearColumns', 'doubleEnder', 'endScore']
         or jsonb_typeof(p_settings -> 'clearColumns') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'doubleEnder') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'endScore') is distinct from 'number'
         or (p_settings ->> 'endScore')::numeric not in (50, 100, 150) then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object(
        'endScore', (p_settings ->> 'endScore')::numeric::integer,
        'clearColumns', (p_settings ->> 'clearColumns')::boolean,
        'doubleEnder', (p_settings ->> 'doubleEnder')::boolean);
    end if;
  elsif p_game_key = 'imposter' then
    -- {} = Standard, sonst genau die fünf Werte
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
           is distinct from array['category', 'hints', 'imposters', 'rounds', 'showCategory']
         or jsonb_typeof(p_settings -> 'hints') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'showCategory') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'imposters') is distinct from 'number'
         or (p_settings ->> 'imposters')::numeric not in (1, 2)
         or jsonb_typeof(p_settings -> 'rounds') is distinct from 'number'
         or (p_settings ->> 'rounds')::numeric not in (1, 2, 3)
         or jsonb_typeof(p_settings -> 'category') is distinct from 'string'
         or (p_settings ->> 'category' <> 'mix'
             and not exists (select 1 from public.imposter_words
                             where category = p_settings ->> 'category')) then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object(
        'hints', (p_settings ->> 'hints')::boolean,
        'showCategory', (p_settings ->> 'showCategory')::boolean,
        'imposters', (p_settings ->> 'imposters')::numeric::integer,
        'rounds', (p_settings ->> 'rounds')::numeric::integer,
        'category', p_settings ->> 'category');
    end if;
  elsif p_game_key = 'werwolf' then
    -- {} = Standard (Wölfe automatisch, alle Sonderrollen), sonst genau die vier Werte
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
           is distinct from array['hunter', 'seer', 'witch', 'wolves']
         or jsonb_typeof(p_settings -> 'hunter') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'seer') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'witch') is distinct from 'boolean'
         or jsonb_typeof(p_settings -> 'wolves') is distinct from 'number'
         or (p_settings ->> 'wolves')::numeric not in (0, 1, 2, 3) then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object(
        'wolves', (p_settings ->> 'wolves')::numeric::integer,
        'seer', (p_settings ->> 'seer')::boolean,
        'witch', (p_settings ->> 'witch')::boolean,
        'hunter', (p_settings ->> 'hunter')::boolean);
    end if;
  else
    raise exception 'Ungültige Einstellungen.';
  end if;

  update public.multiplayer_lobbies
  set game_key = p_game_key,
      game_settings = settings
  where id = p_lobby_id;
end;
$$;

-- Wie in 20261201120200_lobby_imposter_werwolf.sql, plus Durak (höchstens 6).
create or replace function public.start_lobby(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  member_count integer;
  ready_count integer;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into lobby
  from public.multiplayer_lobbies where id = p_lobby_id
  for update;

  if lobby.id is null or lobby.host_user_id <> auth.uid() then
    raise exception 'Nur der Host kann die Lobby starten.';
  end if;

  if lobby.status <> 'open' then
    raise exception 'Die Lobby wurde bereits gestartet.';
  end if;

  -- Wer gerade geht, ist danach entweder schon weg oder wartet auf das neue
  -- Spiel (der Trigger nimmt ihn dann heraus) – so entsteht kein leerer Platz.
  perform 1 from public.multiplayer_lobby_members where lobby_id = p_lobby_id for update;

  select count(*), count(*) filter (where ready) into member_count, ready_count
  from public.multiplayer_lobby_members where lobby_id = p_lobby_id;

  if lobby.game_key is null then
    raise exception 'Bitte wähle zuerst ein Spiel aus.';
  end if;

  if member_count < (case when lobby.game_key = 'blackjack' then 1 else 2 end) then
    raise exception 'Zum Starten braucht es mindestens 2 Spieler.';
  end if;

  if ready_count < member_count then
    raise exception 'Alle Spieler müssen bereit sein.';
  end if;

  if lobby.game_key = 'monopoly' then
    raise exception 'Monopoly spielt ihr direkt auf richup.io.';
  end if;

  if lobby.game_key = 'skip-bo' and member_count > 6 then
    raise exception 'Skip-Bo geht mit höchstens 6 Spielern.';
  end if;

  if lobby.game_key = 'blackjack' and member_count > 5 then
    raise exception 'Blackjack geht mit höchstens 5 Spielern.';
  end if;

  if lobby.game_key = 'mensch' and member_count > 4 then
    raise exception 'Mensch ärgere dich nicht geht mit höchstens 4 Spielern.';
  end if;

  if lobby.game_key = 'imposter' and member_count < 3 then
    raise exception 'Imposter braucht mindestens 3 Spieler.';
  end if;

  if lobby.game_key = 'werwolf' and member_count < 4 then
    raise exception 'Werwölfe braucht mindestens 4 Spieler.';
  end if;

  if lobby.game_key = 'durak' and member_count > 6 then
    raise exception 'Durak geht mit höchstens 6 Spielern.';
  end if;

  update public.multiplayer_lobbies
  set status = 'started', started_at = now()
  where id = p_lobby_id;

  delete from public.notifications
  where type = 'game_invite' and related_id = p_lobby_id::text;

  if lobby.game_key = 'skip-bo' then
    perform public._skipbo_create_game(p_lobby_id);
  elsif lobby.game_key = 'uno' then
    perform public._uno_create_game(p_lobby_id);
  elsif lobby.game_key = 'blackjack' then
    perform public._blackjack_create_game(p_lobby_id);
  elsif lobby.game_key = 'nimm-6' then
    perform public._nimm6_create_game(p_lobby_id);
  elsif lobby.game_key = 'skyjo' then
    perform public._skyjo_create_game(p_lobby_id);
  elsif lobby.game_key = 'kniffel' then
    perform public._kniffel_create_game(p_lobby_id);
  elsif lobby.game_key = 'mensch' then
    perform public._mensch_create_game(p_lobby_id);
  elsif lobby.game_key = 'imposter' then
    perform public._imposter_create_game(p_lobby_id);
  elsif lobby.game_key = 'werwolf' then
    perform public._werwolf_create_game(p_lobby_id);
  elsif lobby.game_key = 'durak' then
    perform public._durak_create_game(p_lobby_id);
  else
    perform public._flip7_create_game(p_lobby_id);
  end if;
end;
$$;
