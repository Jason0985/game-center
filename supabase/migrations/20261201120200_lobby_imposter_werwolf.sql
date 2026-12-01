-- ===========================================================================
-- Lobby: Imposter und Werwölfe wählen und starten
-- ===========================================================================

-- Nach 20261201120000_imposter.sql und 20261201120100_werwolf.sql (die *_create_game und
-- imposter_words müssen schon da sein).

alter table public.multiplayer_lobbies
  drop constraint if exists multiplayer_lobbies_game_key_check,
  add constraint multiplayer_lobbies_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf'));

alter table public.game_results
  drop constraint if exists game_results_game_key_check,
  add constraint game_results_game_key_check
    check (game_key in ('flip-7', 'skip-bo', 'uno', 'blackjack', 'nimm-6', 'skyjo', 'kniffel',
                        'mensch', 'imposter', 'werwolf'));

alter table public.lobby_messages
  drop constraint if exists lobby_messages_game_key_check,
  add constraint lobby_messages_game_key_check
    check (game_key is null
           or game_key in ('flip-7', 'skip-bo', 'monopoly', 'uno', 'blackjack', 'nimm-6', 'skyjo',
                           'kniffel', 'mensch', 'imposter', 'werwolf'));

-- Wie in 20261029150000_mensch.sql, plus Imposter und Werwölfe.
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
  elsif p_game_key in ('monopoly', 'nimm-6', 'kniffel', 'mensch') then
    -- Monopoly läuft extern, Nimm 6, Kniffel und Mensch haben keine Einstellungen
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

-- Wie in 20261029150000_mensch.sql, plus Imposter (3–8) und Werwölfe (4–8).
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
  else
    perform public._flip7_create_game(p_lobby_id);
  end if;
end;
$$;
