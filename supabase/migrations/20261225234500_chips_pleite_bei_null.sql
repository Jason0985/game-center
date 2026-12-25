-- Pleite ist man erst mit 0 Chips, nicht schon unter 10: Einsatz, Geschenke und Bitten gehen ab
-- 1 Chip. Ändert in allen Chip-Funktionen nur die Grenze 10 → 1, der Rest bleibt unverändert.
do $do$
declare
  f regprocedure;
  def text;
  neu text;
begin
  foreach f in array array[
    'public._blackjack_create_game(uuid)', 'public._blackjack_deal_if_ready(uuid)',
    'public._blackjack_settle(uuid)', 'public._blackjack_remove_player(uuid, uuid)',
    'public.blackjack_bet(uuid, integer, integer)',
    'public._roulette_create_game(uuid)', 'public._roulette_spin_if_ready(uuid)',
    'public._chips_add(uuid, integer)', 'public._chips_broke(uuid, timestamptz)',
    'public._chips_refill_tables(uuid)', 'public._chips_store(uuid, integer)',
    'public._chips_take(uuid)', 'public._chips_transfer(uuid, uuid, integer)',
    'public.request_chips(uuid, integer)', 'public.chip_ranking()']::regprocedure[]
  loop
    def := pg_get_functiondef(f);
    neu := regexp_replace(def, '(balance|p_delta|p_amount|p_balance) (<|>=) 10\M', '\1 \2 1', 'g');
    neu := replace(neu, 'muss mindestens 10 sein', 'muss mindestens 1 sein');
    neu := replace(neu, 'einen Betrag ab 10 Chips', 'einen Betrag ab 1 Chip');
    neu := replace(neu, 'Mindestens 10 bleiben bei dir', 'Mindestens 1 Chip bleibt bei dir');
    if neu = def and f <> 'public._blackjack_remove_player(uuid, uuid)'::regprocedure then
      raise exception 'Grenze in % nicht gefunden', f;
    end if;
    execute neu;
  end loop;
end;
$do$;

-- Wer noch Chips hat, ist nicht mehr pleite und wartet nicht
update public.user_chips set refill_at = null where balance >= 1 and refill_at is not null;
update public.blackjack_players set refill_at = null where balance >= 1 and refill_at is not null;
update public.roulette_players set refill_at = null where balance >= 1 and refill_at is not null;
