-- Chip-Statistik (nur für einen selbst): je Spiel Gewinne, Verluste, beste und schlechteste Runde,
-- dazu höchster Kontostand und Geschenke. Gezählt wird ab dieser Migration, frühere Runden sind
-- nicht mehr vorhanden.
create table public.chip_stats (
  user_id uuid not null references auth.users (id) on delete cascade,
  game_key text not null check (game_key in ('blackjack', 'roulette')),
  rounds integer not null default 0,
  rounds_won integer not null default 0,
  -- Summe der Runden mit Plus bzw. Minus, jeweils ohne den eigenen Einsatz
  won bigint not null default 0,
  lost bigint not null default 0,
  best_round bigint not null default 0,
  worst_round bigint not null default 0,
  max_stake bigint not null default 0,
  primary key (user_id, game_key)
);

alter table public.chip_stats enable row level security;
create policy "Users can read their own chip stats" on public.chip_stats
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.chip_stats from public, anon, authenticated;
grant select on public.chip_stats to authenticated;

alter table public.user_chips add column peak integer not null default 1000;
alter table public.user_chips add column gifts_sent bigint not null default 0;
alter table public.user_chips add column gifts_received bigint not null default 0;
update public.user_chips set peak = balance where balance > peak;

create or replace function public._chips_peak()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.peak := greatest(new.peak, new.balance);
  return new;
end;
$$;

create trigger user_chips_peak before insert or update of balance on public.user_chips
for each row execute function public._chips_peak();

-- Eine abgerechnete Runde. Ein Fehler hier darf das Spiel nicht aufhalten.
create or replace function public._chips_record(p_user_id uuid, p_game_key text, p_stake bigint, p_payout bigint)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_net bigint := p_payout - p_stake;
begin
  if p_stake <= 0 or public._chips_is_guest(p_user_id) then
    return;
  end if;
  insert into public.chip_stats as s
    (user_id, game_key, rounds, rounds_won, won, lost, best_round, worst_round, max_stake)
  values (p_user_id, p_game_key, 1, (v_net > 0)::integer, greatest(v_net, 0), greatest(-v_net, 0),
          greatest(v_net, 0), greatest(-v_net, 0), p_stake)
  on conflict (user_id, game_key) do update
  set rounds = s.rounds + 1,
      rounds_won = s.rounds_won + excluded.rounds_won,
      won = s.won + excluded.won,
      lost = s.lost + excluded.lost,
      best_round = greatest(s.best_round, excluded.best_round),
      worst_round = greatest(s.worst_round, excluded.worst_round),
      max_stake = greatest(s.max_stake, excluded.max_stake);
exception when others then
  raise warning 'Chips: Runde von % nicht gezählt: %', p_user_id, sqlerrm;
end;
$$;

revoke execute on function public._chips_peak() from public, anon, authenticated;
revoke execute on function public._chips_record(uuid, text, bigint, bigint) from public, anon, authenticated;

-- Unverändert bis auf die gezählten Geschenke
create or replace function public._chips_add(p_user_id uuid, p_delta integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  t record;
begin
  update public.user_chips
  set gifts_sent = gifts_sent + greatest(-p_delta, 0),
      gifts_received = gifts_received + greatest(p_delta, 0)
  where user_id = p_user_id;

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

-- Unverändert bis auf die gezählten Runden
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

  -- Statistik: geteilte Hände zählen zusammen als eine Runde
  for hand in
    select p.user_id, sum(h.bet)::bigint as stake, sum(h.payout)::bigint as payout
    from public.blackjack_hands h
    join public.blackjack_players p on p.game_id = h.game_id and p.seat = h.seat
    where h.game_id = p_game_id group by p.user_id
  loop
    perform public._chips_record(hand.user_id, 'blackjack', hand.stake, hand.payout);
  end loop;

  update public.blackjack_games
  set dealer_cards = dealer, dealer_hole = false, round_no = round_no + 1, phase = 'betting',
      turn_seat = null, turn_hand = null, waiting_since = null, first_bet_at = null
  where id = p_game_id;

  -- Bankrott: bis 0 Uhr aussetzen, dann gibt es 500 Chips (my_chips). Das Spiel läuft weiter.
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
    select seat, user_id, bets, balance from public.roulette_players
    where game_id = p_game_id and state = 'active' order by seat
  loop
    v_stake := public._roulette_stake(player.bets);
    select least(coalesce(sum(e.value::bigint * 36 / cardinality(public._roulette_numbers(e.key))), 0),
                 2000000000 - player.balance)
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
      perform public._chips_record(player.user_id, 'roulette', v_stake, v_payout);
    end if;
  end loop;

  -- Bankrott: bis 0 Uhr aussetzen, dann gibt es 500 Chips (my_chips)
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
