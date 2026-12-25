-- Hohe Einsätze: Gewinn als bigint rechnen (Einsatz × 36 lief ab rund 60 Millionen über) und das
-- Guthaben bei 2 Milliarden deckeln (integer)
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
    select seat, bets, balance from public.roulette_players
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
