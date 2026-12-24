-- ===========================================================================
-- Durak: Schieben (Perewodnoj) als Lobby-Einstellung
-- ===========================================================================

-- Mit „transfer“ darf der Verteidiger weiterschieben, solange noch keine Karte geschlagen ist:
-- Er legt eine Karte vom selben Wert wie alle Angriffskarten dazu, und der Nächste wird
-- Verteidiger. Der muss dann genug Karten für alle Angriffskarten haben, und es liegen nie
-- mehr als 6 Karten. Der Schiebende greift ab da mit an; die anderen dürfen wie immer zulegen.

alter table public.durak_games
  add column if not exists transfer boolean not null default false;

-- Lobby: Durak hat jetzt {} (ohne Schieben) oder genau {"transfer": true/false}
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

-- Neues Spiel übernimmt die Regel aus der Lobby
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

  insert into public.durak_games (lobby_id, seat_count, transfer)
  values (p_lobby_id, v_count, coalesce((lobby.game_settings ->> 'transfer')::boolean, false))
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

revoke execute on function public._durak_create_game(uuid) from public, anon, authenticated;

-- Schieben: der Verteidiger legt eine Karte vom Wert der Angriffskarten dazu, der Nächste
-- verteidigt alles
create or replace function public.durak_transfer(p_game_id uuid, p_bout integer, p_card text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.durak_games;
  v_seat smallint;
  v_next smallint;
  v_next_hand integer;
  v_count integer;
begin
  game := public._durak_lock(p_game_id);
  v_seat := public._durak_my_seat(game, p_bout);
  if v_seat is null then
    return;
  end if;

  if not game.transfer then
    raise exception 'Schieben ist in diesem Spiel aus.';
  end if;
  if v_seat <> game.defender_seat then
    raise exception 'Schieben kann nur, wer angegriffen wird.';
  end if;
  if game.taking then
    raise exception 'Du nimmst die Karten schon auf.';
  end if;

  v_count := jsonb_array_length(game.table_cards);
  if v_count = 0 then
    raise exception 'Erst muss angegriffen werden.';
  end if;
  if exists (select 1 from jsonb_array_elements(game.table_cards) as e
             where e -> 'd' <> 'null'::jsonb) then
    raise exception 'Schieben geht nur, bevor du eine Karte geschlagen hast.';
  end if;
  if exists (select 1 from jsonb_array_elements(game.table_cards) as e
             where public._durak_value(e ->> 'a') <> public._durak_value(p_card)) then
    raise exception 'Schieben geht nur mit dem gleichen Wert wie die Angriffskarten.';
  end if;

  if not exists (select 1 from public.durak_hands
                 where game_id = p_game_id and seat = v_seat and p_card = any (cards)) then
    raise exception 'Diese Karte hast du nicht.';
  end if;

  if v_count + 1 > 6 then
    raise exception 'Mehr als 6 Karten gehen nicht.';
  end if;
  v_next := public._durak_next_in(p_game_id, v_seat);
  select hand_count into v_next_hand
  from public.durak_players where game_id = p_game_id and seat = v_next;
  if v_next is null or coalesce(v_next_hand, 0) < v_count + 1 then
    raise exception 'Der Nächste hat nicht genug Karten zum Verteidigen.';
  end if;

  update public.durak_hands set cards = array_remove(cards, p_card)
  where game_id = p_game_id and seat = v_seat;
  update public.durak_players set hand_count = hand_count - 1
  where game_id = p_game_id and seat = v_seat;
  update public.durak_games
  set last_events = '[]',
      table_cards = table_cards || jsonb_build_array(
        jsonb_build_object('a', p_card, 'd', null, 's', v_seat)),
      attacker_seat = v_seat,
      defender_seat = v_next,
      bout_limit = least(6, v_next_hand),
      passed = '{}',
      waiting_since = now()
  where id = p_game_id;
  perform public._durak_log(p_game_id, jsonb_build_object(
    't', 'transfer', 'seat', v_seat, 'card', p_card, 'to', v_next));
  perform public._durak_settle(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

revoke execute on function public.durak_transfer(uuid, integer, text) from public, anon;
grant execute on function public.durak_transfer(uuid, integer, text) to authenticated;
