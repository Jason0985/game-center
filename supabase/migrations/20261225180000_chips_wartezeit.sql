-- Bankrott: 500 neue Chips erst nach 30 Minuten
--
-- Wer unter 10 Chips hat, wartet bis refill_at. Die Zeit steht im Konto (user_chips) und am Tisch
-- in der Spielerzeile (gilt so auch für Gäste). Keine Uhr auf dem Server: my_chips() füllt auf,
-- sobald die Zeit um ist; Lobby und Tisch rufen es dann auf. Wer wartet, setzt aus und hält die
-- anderen nicht auf; das Spiel endet dadurch nicht mehr.

alter table public.user_chips add column if not exists refill_at timestamptz;
alter table public.blackjack_players add column if not exists refill_at timestamptz;
alter table public.roulette_players add column if not exists refill_at timestamptz;

create or replace function public._chips_refill_wait()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '30 minutes' $$;

-- Am Tisch pleite gegangen: Wartezeit ins Konto übernehmen
create or replace function public._chips_broke(p_user_id uuid, p_refill_at timestamptz)
returns void
language sql
security definer set search_path = ''
as $$
  update public.user_chips set refill_at = p_refill_at where user_id = p_user_id and balance < 10;
$$;

-- Chips, mit denen jemand ein Spiel beginnt; unter 10: warten, danach 500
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
  set balance = 500, refills = refills + 1, refill_at = null, updated_at = now()
  where user_id = p_user_id and balance < 10 and refill_at <= now();
  update public.user_chips
  set refill_at = now() + public._chips_refill_wait()
  where user_id = p_user_id and balance < 10 and refill_at is null;
  select balance into v_balance from public.user_chips where user_id = p_user_id;
  return v_balance;
end;
$$;

-- Guthaben vom Tisch ins Konto. Unter 10 läuft die Wartezeit ab jetzt (auch wenn jemand mitten in
-- der Runde geht); verliert er erst später, setzt _chips_broke sie neu.
create or replace function public._chips_store(p_user_id uuid, p_balance integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if public._chips_is_guest(p_user_id) then
    return;
  end if;
  insert into public.user_chips as c (user_id, balance, refill_at)
  values (p_user_id, greatest(p_balance, 0),
          case when p_balance < 10 then now() + public._chips_refill_wait() end)
  on conflict (user_id) do update
  set balance = excluded.balance, updated_at = now(),
      refill_at = case when excluded.balance < 10 then coalesce(c.refill_at, excluded.refill_at) end;
end;
$$;

-- Wartezeit am Tisch um: 500 Chips in die Spielerzeile (der Trigger schreibt sie ins Konto)
create or replace function public._chips_refill_tables(p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  t record;
  v_seat smallint;
begin
  for t in
    select g.id, g.lobby_id
    from public.roulette_players p join public.roulette_games g on g.id = p.game_id
    where p.user_id = p_user_id and p.state = 'active' and p.balance < 10
      and p.refill_at <= now() and g.status = 'playing'
  loop
    perform 1 from public.roulette_games where id = t.id and status = 'playing' for update;
    continue when not found;
    update public.roulette_players
    set balance = balance + 500, refilled = refilled + 500, refill_at = null, ready = false
    where game_id = t.id and user_id = p_user_id and state = 'active' and balance < 10
      and refill_at <= now() and bets = '{}'
    returning seat into v_seat;
    continue when not found;
    update public.roulette_games set last_events = '[]' where id = t.id;
    perform public._roulette_log(t.id, jsonb_build_object('t', 'refill', 'seat', v_seat, 'n', 500));
    perform public._game_tick(t.lobby_id);
  end loop;

  for t in
    select g.id, g.lobby_id
    from public.blackjack_players p join public.blackjack_games g on g.id = p.game_id
    where p.user_id = p_user_id and p.state = 'active' and p.balance < 10
      and p.refill_at <= now() and g.status = 'playing'
  loop
    perform 1 from public.blackjack_games where id = t.id and status = 'playing' for update;
    continue when not found;
    update public.blackjack_players
    set balance = balance + 500, refilled = refilled + 500, refill_at = null
    where game_id = t.id and user_id = p_user_id and state = 'active' and balance < 10
      and refill_at <= now() and bet = 0
    returning seat into v_seat;
    continue when not found;
    update public.blackjack_games set last_events = '[]' where id = t.id;
    perform public._blackjack_log(t.id, jsonb_build_object('t', 'refill', 'seat', v_seat, 'n', 500));
    perform public._game_tick(t.lobby_id);
  end loop;
end;
$$;

-- Eigenes Guthaben; füllt nach der Wartezeit auf (Tisch und Konto). null = Gast
create or replace function public.my_chips()
returns integer
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  perform public._chips_refill_tables(auth.uid());
  if public.is_guest() or public._chips_is_guest(auth.uid()) then
    return null;
  end if;
  return public._chips_take(auth.uid());
end;
$$;

revoke execute on function public._chips_refill_wait() from public, anon, authenticated;
revoke execute on function public._chips_broke(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public._chips_refill_tables(uuid) from public, anon, authenticated;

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
  broke record;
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

  -- Bankrott: 30 Minuten aussetzen, dann gibt es 500 Chips (my_chips). Das Spiel läuft weiter.
  update public.blackjack_players set refill_at = null
  where game_id = p_game_id and balance >= 10 and refill_at is not null;
  for broke in
    update public.blackjack_players
    set refill_at = now() + public._chips_refill_wait()
    where game_id = p_game_id and state = 'active' and bet = 0 and balance < 10 and refill_at is null
    returning seat, user_id, refill_at
  loop
    perform public._chips_broke(broke.user_id, broke.refill_at);
    perform public._blackjack_log(p_game_id, jsonb_build_object('t', 'broke', 'seat', broke.seat));
  end loop;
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

  -- Schon pleite: die laufende Wartezeit gilt auch am Tisch
  update public.blackjack_players p set refill_at = c.refill_at
  from public.user_chips c
  where p.game_id = new_game_id and c.user_id = p.user_id and p.balance < 10;

  insert into public.blackjack_shoes (game_id, cards) values (new_game_id, public._blackjack_new_shoe());

  -- Erste Tick-Zeile jetzt, solange die Lobby gesperrt ist (wie _uno_create_game)
  perform public._game_tick(p_lobby_id);
end;
$$;

-- Solange noch jemand am Tisch ist, läuft das Spiel weiter (auch wenn alle auf Chips warten)
create or replace function public._blackjack_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.blackjack_games;
  player public.blackjack_players;
begin
  begin
    select * into game from public.blackjack_games where id = p_game_id;
    if not found then
      return;
    end if;

    select * into player
    from public.blackjack_players where game_id = p_game_id and user_id = p_user_id;
    if not found or player.state = 'left' then
      return;
    end if;

    update public.blackjack_games set last_events = '[]' where id = p_game_id;
    delete from public.blackjack_hands where game_id = p_game_id and seat = player.seat;
    update public.blackjack_players set state = 'left', left_at = now(), bet = 0
    where game_id = p_game_id and seat = player.seat;
    perform public._blackjack_log(p_game_id, jsonb_build_object('t', 'left', 'seat', player.seat));

    if game.status = 'playing' then
      if not exists (select 1 from public.blackjack_players
                     where game_id = p_game_id and state = 'active') then
        update public.blackjack_games
        set status = 'finished', phase = 'betting', turn_seat = null, turn_hand = null,
            waiting_since = null
        where id = p_game_id;
      elsif game.phase = 'playing' and game.turn_seat = player.seat then
        perform public._blackjack_next_turn(p_game_id);
      elsif game.phase = 'betting' then
        perform public._blackjack_deal_if_ready(p_game_id);
      end if;
    end if;
  exception when others then
    raise warning 'Blackjack: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

-- Wer pleite ist, zählt beim Drehen nicht mit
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
             where game_id = p_game_id and state = 'active' and not ready and balance >= 10)
     or not exists (select 1 from public.roulette_players
                    where game_id = p_game_id and state = 'active' and ready) then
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

  -- Bankrott: 30 Minuten aussetzen, dann gibt es 500 Chips (my_chips)
  update public.roulette_players set refill_at = null
  where game_id = p_game_id and balance >= 10 and refill_at is not null;
  for player in
    update public.roulette_players
    set refill_at = now() + public._chips_refill_wait()
    where game_id = p_game_id and state = 'active' and balance < 10 and refill_at is null
    returning seat, user_id, refill_at
  loop
    perform public._chips_broke(player.user_id, player.refill_at);
    perform public._roulette_log(p_game_id, jsonb_build_object('t', 'broke', 'seat', player.seat));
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

  -- Schon pleite: die laufende Wartezeit gilt auch am Tisch
  update public.roulette_players p set refill_at = c.refill_at
  from public.user_chips c
  where p.game_id = new_game_id and c.user_id = p.user_id and p.balance < 10;

  perform public._game_tick(p_lobby_id);
end;
$$;
