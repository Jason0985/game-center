-- Bankrott: 500 neue Chips erst um 0 Uhr (deutsche Zeit) statt nach 30 Minuten. Alle Stellen
-- rechnen now() + _chips_refill_wait(); wer schon wartet, behält seine Zeit.
create or replace function public._chips_refill_wait()
returns interval
language sql
stable
set search_path = ''
as $$
  select (date_trunc('day', now() at time zone 'Europe/Berlin') + interval '1 day')
           at time zone 'Europe/Berlin' - now();
$$;
