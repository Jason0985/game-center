-- Konto-Chips und Roulette
--
-- Chips: Jedes Konto hat ein Chip-Guthaben (user_chips, Start 1.000), mit dem es Blackjack und
-- Roulette spielt. Gewinne und Verluste bleiben im Konto, nach oben offen. Wer bankrott ist
-- (unter 10), bekommt 500 Chips und spielt weiter. Gäste spielen mit 1.000 Chips, die nicht
-- gespeichert werden. Das Spiel hält das Guthaben in seiner Spielerzeile; ein Trigger schreibt
-- jede Änderung sofort ins Konto zurück (auch Einsätze, die beim Verlassen verfallen).
--
-- Roulette (europäisch, eine Null): Alle setzen auf dem Gerät und tippen „Bereit“; erst dann
-- gehen die Einsätze an den Server (roulette_ready). Sind alle am Tisch bereit, dreht der
-- Server und zahlt aus. Keine Uhren: gedreht wird nur, wenn alle bereit sind.

-- ===========================================================================
-- Chips
-- ===========================================================================

create table if not exists public.user_chips (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 1000 check (balance >= 0),
  -- So oft gab es nach einem Bankrott 500 Chips
  refills integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.user_chips enable row level security;

drop policy if exists "Users can read their own chips" on public.user_chips;
create policy "Users can read their own chips"
  on public.user_chips for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.user_chips from anon;
revoke insert, update, delete, truncate, references, trigger on public.user_chips from authenticated;
grant select on public.user_chips to authenticated;

-- Gast oder unbekannt: nichts speichern
create or replace function public._chips_is_guest(p_user_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select coalesce((select is_guest from public.profiles where id = p_user_id), true);
$$;

-- Chips, mit denen jemand ein Spiel beginnt (Bankrott: 500)
create or replace function public._chips_take(p_user_id uuid)
returns integer
language plpgsql
security definer set search_path = ''
as $$
declare
  v_balance integer;
begin
  if public._chips_is_guest(p_user_id) then
    return 1000;
  end if;
  insert into public.user_chips (user_id) values (p_user_id) on conflict do nothing;
  update public.user_chips
  set balance = 500, refills = refills + 1, updated_at = now()
  where user_id = p_user_id and balance < 10;
  select balance into v_balance from public.user_chips where user_id = p_user_id;
  return v_balance;
end;
$$;

create or replace function public._chips_store(p_user_id uuid, p_balance integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if public._chips_is_guest(p_user_id) then
    return;
  end if;
  insert into public.user_chips (user_id, balance) values (p_user_id, greatest(p_balance, 0))
  on conflict (user_id) do update set balance = excluded.balance, updated_at = now();
end;
$$;

-- Eigenes Guthaben für Lobby und Profil; null = Gast (wird nicht gespeichert)
create or replace function public.my_chips()
returns integer
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if public.is_guest() or public._chips_is_guest(auth.uid()) then
    return null;
  end if;
  return public._chips_take(auth.uid());
end;
$$;

-- Spielerzeilen mit Guthaben schreiben ins Konto zurück
create or replace function public._chips_sync()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  perform public._chips_store(new.user_id, new.balance);
  return null;
exception when others then
  raise warning 'Chips: Guthaben von % nicht gespeichert: %', new.user_id, sqlerrm;
  return null;
end;
$$;

revoke execute on function public._chips_is_guest(uuid) from public, anon, authenticated;
revoke execute on function public._chips_take(uuid) from public, anon, authenticated;
revoke execute on function public._chips_store(uuid, integer) from public, anon, authenticated;
revoke execute on function public._chips_sync() from public, anon, authenticated;
revoke execute on function public.my_chips() from public, anon;
grant execute on function public.my_chips() to authenticated;

-- ===========================================================================
-- Blackjack mit Konto-Chips
-- ===========================================================================

alter table public.blackjack_players
  add column if not exists start_balance integer,
  add column if not exists refilled integer not null default 0;

drop trigger if exists blackjack_players_chips on public.blackjack_players;
create trigger blackjack_players_chips
after update of balance on public.blackjack_players
for each row when (new.balance is distinct from old.balance)
execute function public._chips_sync();

create or replace function public._blackjack_settle(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_hole text;
  dealer text[];
  dealer_total smallint;
  dealer_bj boolean;
  hand record;
  v_broke smallint;
begin
  select g.dealer_cards || array_remove(array[s.hole], null), s.hole into dealer, v_hole
  from public.blackjack_games g join public.blackjack_shoes s on s.game_id = g.id
  where g.id = p_game_id;
  update public.blackjack_shoes set hole = null where game_id = p_game_id;
  if v_hole is not null then
    perform public._blackjack_log(p_game_id, jsonb_build_object('t', 'reveal', 'card', v_hole));
  end if;

  -- Gegen überkaufte Hände und Blackjacks muss der Dealer nicht ziehen
  if exists (select 1 from public.blackjack_hands
             where game_id = p_game_id and state in ('playing', 'stood')) then
    while public._blackjack_total(dealer) < 17 loop
      dealer := dealer || public._blackjack_draw(p_game_id);
    end loop;
  end if;
  dealer_total := public._blackjack_total(dealer);
  dealer_bj := cardinality(dealer) = 2 and dealer_total = 21;
  perform public._blackjack_log(p_game_id, jsonb_build_object(
    't', 'dealer', 'n', dealer_total, 'bj', dealer_bj));

  update public.blackjack_hands h
  set result = r.result,
      payout = case r.result when 'blackjack' then h.bet + h.bet * 3 / 2
                             when 'win' then h.bet * 2
                             when 'push' then h.bet
                             else 0 end
  from (
    select seat, hand_no,
           case when state = 'bust' then 'lose'
                when state = 'blackjack' and dealer_bj then 'push'
                when state = 'blackjack' then 'blackjack'
                when dealer_bj then 'lose'
                when dealer_total > 21 or public._blackjack_total(cards) > dealer_total then 'win'
                when public._blackjack_total(cards) = dealer_total then 'push'
                else 'lose' end as result
    from public.blackjack_hands where game_id = p_game_id
  ) r
  where h.game_id = p_game_id and h.seat = r.seat and h.hand_no = r.hand_no;

  update public.blackjack_players p
  set balance = p.balance + h.total
  from (select seat, sum(payout)::integer as total from public.blackjack_hands
        where game_id = p_game_id group by seat) h
  where p.game_id = p_game_id and p.seat = h.seat;

  for hand in
    select seat, hand_no, result, payout - bet as delta from public.blackjack_hands
    where game_id = p_game_id order by seat, hand_no
  loop
    perform public._blackjack_log(p_game_id, jsonb_build_object(
      't', 'result', 'seat', hand.seat, 'hand', hand.hand_no, 'k', hand.result, 'n', hand.delta));
  end loop;

  update public.blackjack_games
  set dealer_cards = dealer, dealer_hole = false, round_no = round_no + 1, phase = 'betting',
      turn_seat = null, turn_hand = null, waiting_since = null, first_bet_at = null
  where id = p_game_id;

  -- Bankrott: wer unter 10 hat, bekommt 500 Chips und spielt weiter
  for v_broke in
    update public.blackjack_players
    set balance = balance + 500, refilled = refilled + 500
    where game_id = p_game_id and state = 'active' and bet = 0 and balance < 10
    returning seat
  loop
    perform public._blackjack_log(p_game_id, jsonb_build_object('t', 'refill', 'seat', v_broke, 'n', 500));
  end loop;

  if not exists (select 1 from public.blackjack_players
                 where game_id = p_game_id and state = 'active' and balance >= 10) then
    update public.blackjack_games set status = 'finished' where id = p_game_id;
    perform public._blackjack_log(p_game_id, jsonb_build_object('t', 'broke'));
  end if;
end;
$$;

create or replace function public._blackjack_create_game(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  new_game_id uuid;
  money integer;
begin
  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id;
  delete from public.blackjack_games where lobby_id = p_lobby_id;
  money := 1000;

  insert into public.blackjack_games (lobby_id, seat_count, start_money, shoe_count)
  values (p_lobby_id,
          (select count(*) from public.multiplayer_lobby_members where lobby_id = p_lobby_id),
          money, 312)
  returning id into new_game_id;

  -- Jeder spielt mit seinen Konto-Chips (Gäste: 1.000, nicht gespeichert)
  insert into public.blackjack_players (game_id, user_id, seat, balance, start_balance)
  select new_game_id, c.user_id, c.seat, c.chips, c.chips
  from (
    select m.user_id,
           (row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1) as seat,
           public._chips_take(m.user_id) as chips
    from public.multiplayer_lobby_members m
    where m.lobby_id = p_lobby_id
  ) c;

  insert into public.blackjack_shoes (game_id, cards) values (new_game_id, public._blackjack_new_shoe());

  -- Erste Tick-Zeile jetzt, solange die Lobby gesperrt ist (wie _uno_create_game)
  perform public._game_tick(p_lobby_id);
end;
$$;

create or replace function public._blackjack_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.round_no <= 1
     or (select count(*) from public.blackjack_players
         where game_id = new.id and state <> 'left') < 2 then
    return null;
  end if;

  insert into public.game_results (game_id, user_id, game_key, placement, player_count, won, score)
  select new.id, r.user_id, 'blackjack', r.placement, r.player_count,
         r.placement = 1 and r.state <> 'left', r.profit
  from (
    select p.user_id, p.state,
           p.balance - coalesce(p.start_balance, g.start_money) - p.refilled as profit,
           rank() over (order by p.state = 'left',
                        p.balance - coalesce(p.start_balance, g.start_money) - p.refilled desc) as placement,
           count(*) over () as player_count
    from public.blackjack_players p
    join public.blackjack_games g on g.id = p.game_id
    where p.game_id = new.id
  ) r
  where exists (select 1 from auth.users u where u.id = r.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, 0);
  end if;
  return null;
exception when others then
  raise warning 'Blackjack: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

-- ===========================================================================
-- Roulette: schema
-- ===========================================================================

create table if not exists public.roulette_games (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null unique references public.multiplayer_lobbies(id) on delete cascade,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  seat_count smallint not null check (seat_count between 1 and 8),
  -- Runde, für die gerade gesetzt wird; +1 bei jedem Dreh
  round_no integer not null default 1,
  -- Zuletzt gefallene Zahl (null vor dem ersten Dreh), neueste zuerst in history
  last_number smallint check (last_number between 0 and 36),
  history smallint[] not null default '{}',
  last_events jsonb not null default '[]' check (jsonb_typeof(last_events) = 'array'),
  round_log jsonb not null default '[]' check (jsonb_typeof(round_log) = 'array'),
  -- Keine Zugzeiten: bleiben null (gemeinsamer Tisch-Rahmen erwartet die Spalten)
  turn_seat smallint,
  waiting_since timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.roulette_players (
  game_id uuid not null references public.roulette_games(id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat between 0 and 7),
  state text not null default 'active' check (state in ('active', 'left')),
  balance integer not null check (balance >= 0),
  start_balance integer not null,
  refilled integer not null default 0,
  ready boolean not null default false,
  -- Einsätze der laufenden Runde (ab „Bereit“, schon vom Guthaben abgezogen), z. B.
  -- {"n:17": 50, "red": 100}
  bets jsonb not null default '{}' check (jsonb_typeof(bets) = 'object'),
  -- Letzte Runde: Einsätze, Summe und Auszahlung (inklusive Einsatz)
  last_bets jsonb not null default '{}' check (jsonb_typeof(last_bets) = 'object'),
  last_stake integer not null default 0,
  last_payout integer not null default 0,
  left_at timestamptz,
  primary key (game_id, user_id),
  unique (game_id, seat)
);

alter table public.roulette_games enable row level security;
alter table public.roulette_players enable row level security;

drop policy if exists "Multiplayer users can read roulette games" on public.roulette_games;
create policy "Multiplayer users can read roulette games"
  on public.roulette_games for select
  to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Multiplayer users can read roulette players" on public.roulette_players;
create policy "Multiplayer users can read roulette players"
  on public.roulette_players for select
  to authenticated
  using ((select public.can_use_multiplayer((select auth.uid()))));

drop policy if exists "Guests only see their roulette game" on public.roulette_games;
create policy "Guests only see their roulette game"
  on public.roulette_games as restrictive for select
  to authenticated
  using (not (select public.is_guest()) or lobby_id = (select public.my_lobby_id()));

drop policy if exists "Guests only see their roulette players" on public.roulette_players;
create policy "Guests only see their roulette players"
  on public.roulette_players as restrictive for select
  to authenticated
  using (
    not (select public.is_guest())
    or game_id = (
      select g.id from public.roulette_games g where g.lobby_id = (select public.my_lobby_id())
    )
  );

revoke all on public.roulette_games, public.roulette_players from anon;
revoke insert, update, delete, truncate, references, trigger
  on public.roulette_games, public.roulette_players from authenticated;
grant select on public.roulette_games, public.roulette_players to authenticated;

drop trigger if exists roulette_players_chips on public.roulette_players;
create trigger roulette_players_chips
after update of balance on public.roulette_players
for each row when (new.balance is distinct from old.balance)
execute function public._chips_sync();

alter table public.multiplayer_lobbies
  drop constraint if exists multiplayer_lobbies_game_key_check,
  add constraint multiplayer_lobbies_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak', 'roulette'));

alter table public.game_results
  drop constraint if exists game_results_game_key_check,
  add constraint game_results_game_key_check
    check (game_key in ('flip-7', 'skip-bo', 'uno', 'blackjack', 'nimm-6', 'skyjo', 'kniffel',
                        'mensch', 'imposter', 'werwolf', 'durak', 'roulette'));

alter table public.lobby_messages
  drop constraint if exists lobby_messages_game_key_check,
  add constraint lobby_messages_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf', 'durak', 'roulette'));

-- ===========================================================================
-- Roulette: engine (intern)
-- ===========================================================================

-- Zahlen eines Einsatzes; null = ungültig. Schlüssel:
--   n:17 (Plein), s:17-20 (Cheval), t:13 (Transversale plein), c:13 (Carré, linke obere Zahl),
--   l:13 (Transversale simple), doz:1..3, col:1..3, red, black, even, odd, low, high
-- Auszahlung inklusive Einsatz: Einsatz × 36 / Anzahl Zahlen (Null verliert bei einfachen Chancen)
create or replace function public._roulette_numbers(p_key text)
returns smallint[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  a integer;
  b integer;
  parts text[];
begin
  if p_key = 'red' then
    return '{1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36}';
  elsif p_key = 'black' then
    return '{2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35}';
  elsif p_key in ('even', 'odd', 'low', 'high') then
    return array(select n::smallint from generate_series(1, 36) n
                 where case p_key when 'even' then n % 2 = 0 when 'odd' then n % 2 = 1
                                  when 'low' then n <= 18 else n >= 19 end);
  end if;

  parts := regexp_match(p_key, '^(n|s|t|c|l|doz|col):([0-9]{1,2})(?:-([0-9]{1,2}))?$');
  if parts is null then
    return null;
  end if;
  a := parts[2]::integer;
  b := parts[3]::integer;

  if parts[1] = 'n' and b is null and a between 0 and 36 then
    return array[a::smallint];
  elsif parts[1] = 's' and b is not null
        and ((a between 1 and 33 and b = a + 3)
             or (a between 1 and 35 and b = a + 1 and a % 3 <> 0)
             or (a = 0 and b between 1 and 3)) then
    return array[a::smallint, b::smallint];
  elsif parts[1] = 't' and b is null and a between 1 and 34 and a % 3 = 1 then
    return array[a, a + 1, a + 2]::smallint[];
  elsif parts[1] = 'c' and b is null and a between 1 and 32 and a % 3 <> 0 then
    return array[a, a + 1, a + 3, a + 4]::smallint[];
  elsif parts[1] = 'l' and b is null and a between 1 and 31 and a % 3 = 1 then
    return array(select n::smallint from generate_series(a, a + 5) n);
  elsif parts[1] = 'doz' and b is null and a between 1 and 3 then
    return array(select n::smallint from generate_series(a * 12 - 11, a * 12) n);
  elsif parts[1] = 'col' and b is null and a between 1 and 3 then
    return array(select n::smallint from generate_series(a, 36, 3) n);
  end if;
  return null;
end;
$$;

create or replace function public._roulette_log(p_game_id uuid, p_event jsonb, p_history boolean default true)
returns void
language sql
security definer set search_path = ''
as $$
  update public.roulette_games
  set last_events = last_events || jsonb_build_array(p_event),
      round_log = case when not p_history then round_log else (
        select coalesce(jsonb_agg(l.e order by l.i), '[]'::jsonb)
        from jsonb_array_elements(
               round_log || jsonb_build_array(p_event || jsonb_build_object('r', round_no, 'at', now()))
             ) with ordinality as l(e, i)
        where l.i > jsonb_array_length(round_log) - 79
      ) end
  where id = p_game_id;
$$;

-- Summe der Einsätze
create or replace function public._roulette_stake(p_bets jsonb)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(sum(value::integer), 0)::integer from jsonb_each_text(p_bets);
$$;

-- Dreht, wenn alle am Tisch bereit sind: Zahl ziehen, auszahlen, Bankrott auffüllen
create or replace function public._roulette_spin_if_ready(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_n smallint;
  player record;
  v_payout integer;
  v_stake integer;
begin
  if exists (select 1 from public.roulette_players
             where game_id = p_game_id and state = 'active' and not ready)
     or not exists (select 1 from public.roulette_players
                    where game_id = p_game_id and state = 'active') then
    return;
  end if;

  v_n := floor(random() * 37)::smallint;
  perform public._roulette_log(p_game_id, jsonb_build_object('t', 'spin', 'n', v_n));

  for player in
    select seat, bets from public.roulette_players
    where game_id = p_game_id and state = 'active' order by seat
  loop
    v_stake := public._roulette_stake(player.bets);
    select coalesce(sum(e.value::integer * 36 / cardinality(public._roulette_numbers(e.key))), 0)
    into v_payout
    from jsonb_each_text(player.bets) e
    where v_n = any(public._roulette_numbers(e.key));

    update public.roulette_players
    set balance = balance + v_payout, last_bets = bets, last_stake = v_stake,
        last_payout = v_payout, bets = '{}', ready = false
    where game_id = p_game_id and seat = player.seat;

    if v_stake > 0 then
      perform public._roulette_log(p_game_id, jsonb_build_object(
        't', 'result', 'seat', player.seat, 'n', v_payout - v_stake, 'stake', v_stake));
    end if;
  end loop;

  -- Bankrott: unter 10 gibt es 500 Chips
  for player in
    update public.roulette_players
    set balance = balance + 500, refilled = refilled + 500
    where game_id = p_game_id and state = 'active' and balance < 10
    returning seat
  loop
    perform public._roulette_log(p_game_id, jsonb_build_object('t', 'refill', 'seat', player.seat, 'n', 500));
  end loop;

  update public.roulette_games
  set last_number = v_n, history = (array[v_n] || history)[1:18], round_no = round_no + 1
  where id = p_game_id;
end;
$$;

create or replace function public._roulette_create_game(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  new_game_id uuid;
begin
  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id;
  delete from public.roulette_games where lobby_id = p_lobby_id;

  insert into public.roulette_games (lobby_id, seat_count)
  values (p_lobby_id,
          (select count(*) from public.multiplayer_lobby_members where lobby_id = p_lobby_id))
  returning id into new_game_id;

  insert into public.roulette_players (game_id, user_id, seat, balance, start_balance)
  select new_game_id, c.user_id, c.seat, c.chips, c.chips
  from (
    select m.user_id,
           (row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1) as seat,
           public._chips_take(m.user_id) as chips
    from public.multiplayer_lobby_members m
    where m.lobby_id = p_lobby_id
  ) c;

  perform public._game_tick(p_lobby_id);
end;
$$;

-- Verlassen: noch nicht gedrehte Einsätze gehen zurück. Wirft nie.
create or replace function public._roulette_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.roulette_games;
  player public.roulette_players;
begin
  begin
    select * into game from public.roulette_games where id = p_game_id;
    select * into player from public.roulette_players where game_id = p_game_id and user_id = p_user_id;
    if game.id is null or player.game_id is null or player.state = 'left' then
      return;
    end if;

    update public.roulette_players
    set state = 'left', left_at = now(), ready = false, bets = '{}',
        balance = balance + public._roulette_stake(bets)
    where game_id = p_game_id and seat = player.seat;

    if game.status <> 'playing' then
      return;
    end if;

    update public.roulette_games set last_events = '[]' where id = p_game_id;
    perform public._roulette_log(p_game_id, jsonb_build_object('t', 'left', 'seat', player.seat));

    if not exists (select 1 from public.roulette_players where game_id = p_game_id and state = 'active') then
      update public.roulette_games set status = 'finished' where id = p_game_id;
      return;
    end if;
    perform public._roulette_spin_if_ready(p_game_id);
  exception when others then
    raise warning 'Roulette: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

create or replace function public._roulette_on_member_removed()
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
  select id into v_game_id from public.roulette_games where lobby_id = old.lobby_id for update;
  if v_game_id is not null then
    perform public._roulette_remove_player(v_game_id, old.user_id);
    perform public._game_tick(old.lobby_id);
  end if;
  return null;
end;
$$;

drop trigger if exists multiplayer_lobby_members_roulette_leave on public.multiplayer_lobby_members;
create trigger multiplayer_lobby_members_roulette_leave
after delete on public.multiplayer_lobby_members
for each row execute function public._roulette_on_member_removed();

create or replace function public._roulette_lock(p_game_id uuid)
returns public.roulette_games
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.roulette_games;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;
  select * into game from public.roulette_games where id = p_game_id for update;
  if game.id is null then
    raise exception 'Dieses Spiel gibt es nicht mehr.';
  end if;
  return game;
end;
$$;

-- Eigene Spielerzeile; null = veraltete Ansicht (nichts tun), nicht dabei wirft
create or replace function public._roulette_me(p_game public.roulette_games, p_round_no integer)
returns public.roulette_players
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  player public.roulette_players;
begin
  select * into player from public.roulette_players where game_id = p_game.id and user_id = auth.uid();
  if player.game_id is null or player.state <> 'active' then
    raise exception 'Du spielst in diesem Spiel nicht mit.';
  end if;
  if p_game.status <> 'playing' or p_game.round_no is distinct from p_round_no then
    return null;
  end if;
  return player;
end;
$$;

revoke execute on function public._roulette_numbers(text) from public, anon, authenticated;
revoke execute on function public._roulette_log(uuid, jsonb, boolean) from public, anon, authenticated;
revoke execute on function public._roulette_stake(jsonb) from public, anon, authenticated;
revoke execute on function public._roulette_spin_if_ready(uuid) from public, anon, authenticated;
revoke execute on function public._roulette_create_game(uuid) from public, anon, authenticated;
revoke execute on function public._roulette_remove_player(uuid, uuid) from public, anon, authenticated;
revoke execute on function public._roulette_on_member_removed() from public, anon, authenticated;
revoke execute on function public._roulette_lock(uuid) from public, anon, authenticated;
revoke execute on function public._roulette_me(public.roulette_games, integer) from public, anon, authenticated;

-- ===========================================================================
-- Roulette: Züge
-- ===========================================================================

-- Einsätze abgeben und bereit sein (leer = diese Runde aussetzen). Dreht, wenn alle bereit sind.
create or replace function public.roulette_ready(p_game_id uuid, p_round_no integer, p_bets jsonb)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.roulette_games;
  me public.roulette_players;
  v_total integer;
begin
  game := public._roulette_lock(p_game_id);
  me := public._roulette_me(game, p_round_no);
  if me.game_id is null or me.ready then
    return;
  end if;

  if p_bets is null or jsonb_typeof(p_bets) <> 'object'
     or (select count(*) from jsonb_object_keys(p_bets)) > 160
     or exists (select 1 from jsonb_each(p_bets) e
                where public._roulette_numbers(e.key) is null
                   or jsonb_typeof(e.value) <> 'number'
                   or e.value::numeric <> trunc(e.value::numeric)
                   or e.value::numeric < 1) then
    raise exception 'Ungültige Einsätze.';
  end if;

  v_total := public._roulette_stake(p_bets);
  if v_total > me.balance then
    raise exception 'So viele Chips hast du nicht.';
  end if;

  update public.roulette_players
  set balance = balance - v_total, bets = p_bets, ready = true
  where game_id = p_game_id and seat = me.seat;
  update public.roulette_games set last_events = '[]' where id = p_game_id;
  perform public._roulette_log(p_game_id, jsonb_build_object('t', 'ready', 'seat', me.seat, 'n', v_total));

  perform public._roulette_spin_if_ready(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Doch noch nicht bereit: Einsätze zurück
create or replace function public.roulette_unready(p_game_id uuid, p_round_no integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.roulette_games;
  me public.roulette_players;
begin
  game := public._roulette_lock(p_game_id);
  me := public._roulette_me(game, p_round_no);
  if me.game_id is null or not me.ready then
    return;
  end if;

  update public.roulette_players
  set balance = balance + public._roulette_stake(bets), bets = '{}', ready = false
  where game_id = p_game_id and seat = me.seat;
  update public.roulette_games set last_events = '[]' where id = p_game_id;
  perform public._roulette_log(p_game_id, jsonb_build_object('t', 'unready', 'seat', me.seat), false);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host beendet: offene Einsätze gehen zurück, dann Endstand
create or replace function public.roulette_end_game(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.roulette_games;
begin
  game := public._roulette_lock(p_game_id);
  if not exists (select 1 from public.multiplayer_lobbies
                 where id = game.lobby_id and host_user_id = auth.uid()) then
    raise exception 'Nur der Host kann das Spiel beenden.';
  end if;
  if game.status <> 'playing' then
    raise exception 'Das Spiel ist bereits beendet.';
  end if;

  update public.roulette_players
  set balance = balance + public._roulette_stake(bets), bets = '{}', ready = false
  where game_id = p_game_id and bets <> '{}';
  update public.roulette_games set last_events = '[]', status = 'finished' where id = p_game_id;
  perform public._roulette_log(p_game_id, jsonb_build_object('t', 'end'));
  perform public._game_tick(game.lobby_id);
end;
$$;

create or replace function public.roulette_return_to_lobby(p_lobby_id uuid)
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

  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id for update;
  if lobby.id is null or lobby.host_user_id <> auth.uid() then
    raise exception 'Nur der Host kann zur Warte-Lobby zurückkehren.';
  end if;
  if lobby.status <> 'started' then
    raise exception 'Die Lobby ist bereits wieder offen.';
  end if;

  update public.multiplayer_lobby_members set ready = false where lobby_id = p_lobby_id;

  select status into game_status from public.roulette_games where lobby_id = p_lobby_id for update;
  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  delete from public.roulette_games where lobby_id = p_lobby_id;
  update public.multiplayer_lobbies set status = 'open', started_at = null where id = p_lobby_id;
end;
$$;

revoke execute on function public.roulette_ready(uuid, integer, jsonb) from public, anon;
revoke execute on function public.roulette_unready(uuid, integer) from public, anon;
revoke execute on function public.roulette_end_game(uuid) from public, anon;
revoke execute on function public.roulette_return_to_lobby(uuid) from public, anon;
grant execute on function public.roulette_ready(uuid, integer, jsonb) to authenticated;
grant execute on function public.roulette_unready(uuid, integer) to authenticated;
grant execute on function public.roulette_end_game(uuid) to authenticated;
grant execute on function public.roulette_return_to_lobby(uuid) to authenticated;

-- Wertung beim Beenden: Platz nach Gewinn (Guthaben − Start − Auffüllungen), ab 2 Spielern
-- und mindestens einem Dreh
create or replace function public._roulette_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.round_no <= 1
     or (select count(*) from public.roulette_players
         where game_id = new.id and state <> 'left') < 2 then
    return null;
  end if;

  insert into public.game_results (game_id, user_id, game_key, placement, player_count, won, score)
  select new.id, r.user_id, 'roulette', r.placement, r.player_count,
         r.placement = 1 and r.state <> 'left', r.profit
  from (
    select p.user_id, p.state, p.balance - p.start_balance - p.refilled as profit,
           rank() over (order by p.state = 'left', p.balance - p.start_balance - p.refilled desc) as placement,
           count(*) over () as player_count
    from public.roulette_players p
    where p.game_id = new.id
  ) r
  where exists (select 1 from auth.users u where u.id = r.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, 0);
  end if;
  return null;
exception when others then
  raise warning 'Roulette: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists roulette_games_record_result on public.roulette_games;
create trigger roulette_games_record_result
after update of status on public.roulette_games
for each row when (new.status = 'finished' and old.status <> 'finished')
execute function public._roulette_record_result();

revoke execute on function public._roulette_record_result() from public, anon, authenticated;

-- ===========================================================================
-- Lobby: Roulette wählen und starten, Blackjack ohne Startgeld
-- ===========================================================================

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
  elsif p_game_key in ('monopoly', 'nimm-6', 'kniffel', 'mensch', 'roulette') then
    -- Monopoly läuft extern, Nimm 6, Kniffel und Mensch haben keine Einstellungen
    if p_settings <> '{}'::jsonb then
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := '{}'::jsonb;
  elsif p_game_key = 'durak' then
    -- {} = ohne Schieben, sonst genau {"transfer": true/false}
    if p_settings = '{}'::jsonb then
      settings := '{}'::jsonb;
    else
      if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
           is distinct from array['transfer']
         or jsonb_typeof(p_settings -> 'transfer') is distinct from 'boolean' then
        raise exception 'Ungültige Einstellungen.';
      end if;
      settings := jsonb_build_object('transfer', (p_settings ->> 'transfer')::boolean);
    end if;
  elsif p_game_key = 'uno' then
    -- Genau die drei Hausregeln, jede als true/false
    if (select array_agg(k order by k) from jsonb_object_keys(p_settings) as k)
         is distinct from array['drawUntilPlayable', 'sevenZero', 'stacking']
       or exists (select 1 from jsonb_each(p_settings) as e where jsonb_typeof(e.value) <> 'boolean') then
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := p_settings;
  elsif p_game_key = 'blackjack' then
    -- Startgeld gibt es nicht mehr (Konto-Chips); ältere Clients schicken es noch mit
    if p_settings <> '{}'::jsonb
       and (select array_agg(k) from jsonb_object_keys(p_settings) as k) is distinct from array['startMoney'] then
      raise exception 'Ungültige Einstellungen.';
    end if;
    settings := '{}'::jsonb;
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

  if member_count < (case when lobby.game_key in ('blackjack', 'roulette') then 1 else 2 end) then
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
  elsif lobby.game_key = 'roulette' then
    perform public._roulette_create_game(p_lobby_id);
  else
    perform public._flip7_create_game(p_lobby_id);
  end if;
end;
$$;

revoke execute on function public._blackjack_settle(uuid) from public, anon, authenticated;
revoke execute on function public._blackjack_create_game(uuid) from public, anon, authenticated;
revoke execute on function public._blackjack_record_result() from public, anon, authenticated;
