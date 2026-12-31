-- Bots: Computergegner für alle Spiele, in drei Stärken.
--
-- Ein Bot ist ein echtes Gastkonto (niemand kann sich damit anmelden) und sitzt als normales
-- Mitglied in der Lobby. Deshalb gelten für ihn dieselben Regeln wie für Menschen: Er zieht über
-- dieselben Funktionen (uno_play, durak_attack, …). Was er zieht, überlegt die Edge Function
-- bot-move; sie bekommt nur, was dieser Bot auch sehen darf (bot_view), und führt den Zug als er
-- aus (bot_act).

alter table public.profiles
  add column bot_level text
  constraint profiles_bot_level_check check (bot_level in ('leicht', 'mittel', 'schwer'));
create index profiles_bots_idx on public.profiles (id) where bot_level is not null;
comment on column public.profiles.bot_level is
  'Nur Bots: Spielstärke. Setzen allein add_lobby_bots und set_lobby_bot_level.';

create function public._is_bot(p_user_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_user_id and bot_level is not null);
$$;

-- ---------------------------------------------------------------------------
-- Lobby: Bots dazuholen, Stärke ändern (entfernen: kick_lobby_member)
-- ---------------------------------------------------------------------------

-- Freier Bot, dessen Name in dieser Lobby noch nicht vorkommt; gibt es keinen, ein neuer.
-- Bots behalten ihren Namen für immer, die App merkt sich Namen je Konto.
create function public._free_bot(p_lobby_id uuid)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  v_names constant text[] := array['Pixel', 'Byte', 'Gizmo', 'Bolt', 'Nova', 'Turbo', 'Robi',
                                   'Lumi', 'Zack', 'Kiki', 'Orbit', 'Momo'];
  v_free text[];
  v_bot uuid;
begin
  v_free := array(
    select n from unnest(v_names) as n
    where n not in (select p.display_name
                    from public.multiplayer_lobby_members m
                    join public.profiles p on p.id = m.user_id
                    where m.lobby_id = p_lobby_id and p.display_name is not null)
    order by random());

  select p.id into v_bot
  from public.profiles p
  where p.bot_level is not null and p.display_name = any (v_free)
    and not exists (select 1 from public.multiplayer_lobby_members m where m.user_id = p.id)
  order by array_position(v_free, p.display_name)
  limit 1;
  if v_bot is not null then
    return v_bot;
  end if;

  -- Leere Texte statt null: Die Kontenverwaltung von Supabase kommt mit null dort nicht zurecht.
  -- Ohne Passwort, E-Mail und Sitzung kann sich niemand als Bot anmelden.
  v_bot := gen_random_uuid();
  insert into auth.users
    (instance_id, id, aud, role, raw_app_meta_data, raw_user_meta_data, is_anonymous,
     confirmation_token, recovery_token, email_change_token_new, email_change,
     created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', v_bot, 'authenticated', 'authenticated',
     '{"provider": "anonymous", "providers": ["anonymous"]}',
     jsonb_build_object('display_name', v_free[1]), true, '', '', '', '', now(), now());
  -- Das Profil legt handle_new_user als Gast an
  update public.profiles
  set username = 'bot_' || left(replace(id::text, '-', ''), 10), bot_level = 'mittel'
  where id = v_bot;
  return v_bot;
end;
$$;

create function public.add_lobby_bots(p_lobby_id uuid, p_level text, p_count integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_members integer;
  v_bot uuid;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  perform 1 from public.multiplayer_lobbies
  where id = p_lobby_id and host_user_id = auth.uid() and status = 'open'
  for update;
  if not found then
    raise exception 'Nur der Host kann in der offenen Lobby Bots dazuholen.';
  end if;

  if p_level is null or p_level not in ('leicht', 'mittel', 'schwer')
     or p_count is null or p_count not between 1 and 7 then
    raise exception 'Ungültige Einstellungen.';
  end if;

  -- Sonst griffen zwei Lobbys gleichzeitig nach demselben freien Bot
  perform pg_advisory_xact_lock(hashtext('lobby_bots'));

  select count(*) into v_members
  from public.multiplayer_lobby_members where lobby_id = p_lobby_id;
  if v_members + p_count > 8 then
    raise exception 'So viele Plätze sind nicht mehr frei.';
  end if;

  for i in 1..p_count loop
    v_bot := public._free_bot(p_lobby_id);
    update public.profiles set bot_level = p_level where id = v_bot;
    -- clock_timestamp: sonst säßen alle auf einmal hinzugefügten Bots in zufälliger Reihenfolge
    insert into public.multiplayer_lobby_members (lobby_id, user_id, ready, joined_at)
    values (p_lobby_id, v_bot, true, clock_timestamp());
  end loop;
end;
$$;

create function public.set_lobby_bot_level(p_lobby_id uuid, p_user_id uuid, p_level text)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.multiplayer_lobbies
                 where id = p_lobby_id and host_user_id = auth.uid()) then
    raise exception 'Nur der Host kann Bots einstellen.';
  end if;
  if p_level is null or p_level not in ('leicht', 'mittel', 'schwer') then
    raise exception 'Ungültige Einstellungen.';
  end if;

  -- Schreibt die Zeile neu, damit die anderen Handys die Lobby neu laden
  update public.multiplayer_lobby_members set ready = true
  where lobby_id = p_lobby_id and user_id = p_user_id and public._is_bot(p_user_id);
  if not found then
    raise exception 'Dieser Bot ist nicht mehr in der Lobby.';
  end if;
  update public.profiles set bot_level = p_level where id = p_user_id;
end;
$$;

-- Bots sind immer bereit, auch wenn nach einem Spiel alle zurückgesetzt werden
create function public._bots_stay_ready()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not new.ready and public._is_bot(new.user_id) then
    new.ready := true;
  end if;
  return new;
end;
$$;

create trigger multiplayer_lobby_members_bots_ready
  before update of ready on public.multiplayer_lobby_members
  for each row execute function public._bots_stay_ready();

-- Wie bisher, nur: Ist die Lobby voll, macht ein Bot einem Menschen Platz
create or replace function public._add_lobby_member(p_lobby_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby_status text;
  member_count integer;
begin
  select status into lobby_status
  from public.multiplayer_lobbies where id = p_lobby_id
  for update;

  if lobby_status is distinct from 'open' then
    raise exception 'Die Lobby ist nicht mehr offen.';
  end if;

  if exists (
    select 1 from public.multiplayer_lobby_members
    where lobby_id = p_lobby_id and user_id = p_user_id
  ) then
    return;
  end if;

  select count(*) into member_count
  from public.multiplayer_lobby_members where lobby_id = p_lobby_id;

  if member_count >= 8 then
    delete from public.multiplayer_lobby_members
    where lobby_id = p_lobby_id and user_id = (
      select m.user_id from public.multiplayer_lobby_members m
      where m.lobby_id = p_lobby_id and public._is_bot(m.user_id)
      order by m.joined_at desc limit 1);
    if not found then
      raise exception 'Die Lobby ist voll.';
    end if;
  end if;

  begin
    insert into public.multiplayer_lobby_members (lobby_id, user_id)
    values (p_lobby_id, p_user_id);
  exception when unique_violation then
    raise exception 'Du bist bereits in einer anderen Lobby.';
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- Wertung: Wer allein gegen Bots spielt, bekommt die Siege in der Lobby gezählt, aber nicht in
-- seiner Statistik
-- ---------------------------------------------------------------------------
alter table public.game_results add column vs_bots boolean not null default false;
comment on column public.game_results.vs_bots is
  'Außer diesem Spieler saßen nur Bots am Tisch: zählt nicht für die Statistik.';

create or replace function public._lobby_count_wins(p_lobby_id uuid, p_game_id uuid, p_round_no integer)
returns void
language sql
security definer set search_path = ''
as $$
  update public.multiplayer_lobbies l
  set wins = l.wins || coalesce((
    select jsonb_object_agg(r.user_id, coalesce((l.wins ->> r.user_id::text)::int, 0) + 1)
    from public.game_results r
    where r.game_id = p_game_id and r.round_no = p_round_no and r.won
  ), '{}')
  where l.id = p_lobby_id;

  update public.game_results
  set vs_bots = true
  where game_id = p_game_id and round_no = p_round_no
    and (select count(*) from public.game_results r
         where r.game_id = p_game_id and r.round_no = p_round_no
           and not public._is_bot(r.user_id)) < 2;
$$;

-- Bots bleiben (sie werden wiederverwendet), nur ihre alten Ergebnisse gehen weg
create or replace function public.cleanup_guest_users()
returns integer
language sql
security definer set search_path = ''
as $$
  delete from public.game_results
  where finished_at < now() - interval '1 day' and public._is_bot(user_id);

  with deleted as (
    delete from auth.users u
    where u.is_anonymous
      and not public._is_bot(u.id)
      and (
        u.created_at < now() - interval '3 days'
        or (
          u.created_at < now() - interval '1 day'
          and not exists (
            select 1 from public.multiplayer_lobby_members m where m.user_id = u.id
          )
        )
      )
    returning 1
  )
  select count(*)::integer from deleted;
$$;

-- Admin-Seite: Bots nirgends mitzählen (weder als Gäste noch als Spieler). Nur zwei Stellen der
-- langen Funktion ändern sich, deshalb hier ersetzt statt noch einmal komplett.
do $$
declare
  v_def text := replace(pg_get_functiondef('public.admin_activity_stats(boolean)'::regprocedure), E'\r', '');
  v_new text;
begin
  v_new := regexp_replace(v_def,
    'if p_exclude_admins then\s+select coalesce\(array_agg\(id\), ''\{\}''\) into v_ex from public\.profiles where ''admin'' = any\(roles\);\s+end if;',
    'select coalesce(array_agg(id), ''{}'') into v_ex from public.profiles
  where bot_level is not null or (p_exclude_admins and ''admin'' = any(roles));');
  v_new := replace(v_new, 'coalesce(array_length(v_ex, 1), 0)',
    '(select count(*) from public.profiles where p_exclude_admins and ''admin'' = any(roles))');
  if v_new not like '%bot_level is not null%' or v_new like '%array_length(v_ex%' then
    raise exception 'admin_activity_stats sieht anders aus als erwartet';
  end if;
  execute v_new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Für die Edge Function bot-move (nur service_role)
-- ---------------------------------------------------------------------------

-- Bis zum Ende der Transaktion handelt die Datenbank als dieser Bot (auth.uid())
create function public._act_as(p_user_id uuid)
returns void
language sql
security definer set search_path = ''
as $$
  select set_config('request.jwt.claim.sub', p_user_id::text, true),
         set_config('request.jwt.claims', jsonb_build_object(
           'sub', p_user_id, 'role', 'authenticated', 'is_anonymous', true)::text, true);
$$;

-- Laufendes Spiel einer Lobby, so weit Bots es sehen dürfen: der offene Stand und die Hände der
-- Bots. Fremde Hände, Nachziehstapel und Rollen bleiben hier. null = nichts zu tun.
-- p_caller: Wer fragt, muss selbst am Tisch sitzen (null: Aufruf aus bot_act).
create function public.bot_view(p_lobby_id uuid, p_caller uuid)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_key text;
  v_prefix text;
  v_game jsonb;
  v_id uuid;
  v_players jsonb;
  v_bots jsonb;
  v_hands jsonb := '{}';
  v_own jsonb := '{}';
  v_extra jsonb := '{}';
  v_changed timestamptz;
  v_bot record;
begin
  select l.game_key into v_key
  from public.multiplayer_lobbies l
  where l.id = p_lobby_id and l.status = 'started'
    and (p_caller is null or exists (
      select 1 from public.multiplayer_lobby_members m
      where m.lobby_id = l.id and m.user_id = p_caller));
  if v_key is null then
    return null;
  end if;

  select jsonb_object_agg(p.id, p.bot_level) into v_bots
  from public.multiplayer_lobby_members m
  join public.profiles p on p.id = m.user_id
  where m.lobby_id = p_lobby_id and p.bot_level is not null;
  if v_bots is null then
    return null;
  end if;

  -- flip-7 → flip7_games, skip-bo → skipbo_games, …
  v_prefix := replace(v_key, '-', '');
  execute format('select to_jsonb(g), g.id from public.%I g where g.lobby_id = $1', v_prefix || '_games')
    into v_game, v_id using p_lobby_id;
  if v_id is null or v_game ->> 'status' <> 'playing' then
    return null;
  end if;

  if v_key in ('imposter', 'werwolf') then
    -- Geheime Rollen: Jeder Bot bekommt genau die Ansicht, die ein Mensch an seinem Platz hätte
    for v_bot in select k.key::uuid as id from jsonb_object_keys(v_bots) as k(key) loop
      perform public._act_as(v_bot.id);
      v_own := v_own || jsonb_build_object(v_bot.id, case v_key
        when 'imposter' then public.imposter_load(p_lobby_id)
        else public.werwolf_load(p_lobby_id) end);
    end loop;
    v_game := jsonb_build_object('id', v_id, 'lobby_id', p_lobby_id, 'phase', v_game -> 'phase',
                                 'waiting_since', v_game -> 'waiting_since');
    -- Namen und was am Tisch seit Beginn der Phase gesagt wurde: Bots hören auf Verdächtigungen
    select jsonb_build_object(
      'names', jsonb_object_agg(p.id, coalesce(p.display_name, p.username)),
      'chat', coalesce((
        select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'body', c.body) order by c.id)
        from public.lobby_messages c
        where c.lobby_id = p_lobby_id
          and c.created_at > (v_game ->> 'waiting_since')::timestamptz), '[]'))
    into v_extra
    from public.multiplayer_lobby_members m
    join public.profiles p on p.id = m.user_id
    where m.lobby_id = p_lobby_id;
  else
    execute format('select jsonb_agg(to_jsonb(p) order by p.seat) from public.%I p where p.game_id = $1',
                   v_prefix || '_players')
      into v_players using v_id;
    if v_key in ('uno', 'skip-bo', 'durak', 'nimm-6') then
      execute format('select jsonb_object_agg(h.seat, to_jsonb(h)) from public.%I h
                      where h.game_id = $1 and $2 ? h.user_id::text', v_prefix || '_hands')
        into v_hands using v_id, v_bots;
    end if;
    if v_key = 'blackjack' then
      select jsonb_agg(to_jsonb(h) order by h.seat, h.hand_no) into v_extra
      from public.blackjack_hands h where h.game_id = v_id;
    elsif v_key = 'flip-7' then
      -- Der Ablagestapel lag offen: Wer aufpasst, weiß, was noch kommen kann
      select to_jsonb(d.discard_pile) into v_extra from public.flip7_decks d where d.game_id = v_id;
    elsif v_key = 'durak' then
      -- Abgelegte Karten hat jeder gesehen: alle, die weder in einer Hand noch im Stapel noch
      -- auf dem Tisch sind
      select jsonb_agg(c) into v_extra
      from unnest(public._durak_new_deck()) as c
      where not exists (select 1 from public.durak_hands h where h.game_id = v_id and c = any (h.cards))
        and not exists (select 1 from public.durak_decks d where d.game_id = v_id and c = any (d.talon))
        and not exists (select 1 from jsonb_array_elements(v_game -> 'table_cards') as e
                        where c in (e ->> 'a', e ->> 'd'));
    end if;
  end if;

  -- Bei den geheimen Rollen zählt der Beginn der Phase: Die Bots stimmen gestaffelt ab, ohne dass
  -- jede Stimme die Uhr zurückstellt
  select max(t.at) into v_changed
  from (select (v_game ->> 'waiting_since')::timestamptz as at
        union all select updated_at from public.game_ticks
          where lobby_id = p_lobby_id and v_key not in ('imposter', 'werwolf')
        union all select updated_at from public.flip7_game_ticks where lobby_id = p_lobby_id) t;

  return jsonb_build_object(
    'key', v_key,
    -- Millisekunden seit der letzten Änderung: Danach richten sich die Denkpausen
    'idle', coalesce(round(extract(epoch from clock_timestamp() - v_changed) * 1000), 0),
    'game', v_game, 'players', coalesce(v_players, '[]'), 'bots', v_bots,
    'hands', coalesce(v_hands, '{}'), 'own', v_own, 'extra', coalesce(v_extra, 'null'));
end;
$$;

-- Züge von Bots ausführen, danach der neue Stand (wie bot_view, dazu errors: abgelehnte Züge).
-- p_moves: [{bot, calls: [{fn, args}]}], args mit den Parameternamen der Funktion.
create function public.bot_act(p_lobby_id uuid, p_moves jsonb)
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_move jsonb;
  v_bot uuid;
  v_call jsonb;
  v_fn text;
  v_args text;
  v_errors jsonb := '[]';
begin
  for v_move in select * from jsonb_array_elements(p_moves) loop
    v_bot := (v_move ->> 'bot')::uuid;
    continue when not public._is_bot(v_bot) or not exists (
      select 1 from public.multiplayer_lobby_members
      where lobby_id = p_lobby_id and user_id = v_bot);

    -- Lehnt das Spiel einen Zug ab, gilt keiner der Aufrufe dieses Bots; die anderen ziehen weiter
    begin
      perform public._act_as(v_bot);
      for v_call in select * from jsonb_array_elements(v_move -> 'calls') loop
        v_fn := v_call ->> 'fn';
        if v_fn = 'bot_rebuy' then
          perform public._bot_rebuy(p_lobby_id, v_bot);
          continue;
        end if;
        if v_fn is null or not v_fn = any (array[
          'flip7_hit', 'flip7_stay', 'flip7_choose_target', 'skipbo_play', 'skipbo_discard',
          'uno_play', 'uno_draw', 'uno_pass', 'uno_call',
          'durak_attack', 'durak_defend', 'durak_pass', 'durak_take', 'durak_transfer',
          'blackjack_bet', 'blackjack_play', 'roulette_ready', 'nimm6_choose', 'nimm6_take_row',
          'skyjo_draw', 'skyjo_swap', 'skyjo_discard', 'skyjo_flip',
          'kniffel_roll', 'kniffel_score', 'mensch_roll', 'mensch_move',
          'schiffe_place', 'schiffe_shoot',
          'imposter_seen', 'imposter_clue', 'imposter_vote', 'imposter_guess',
          'werwolf_night', 'werwolf_witch', 'werwolf_vote', 'werwolf_shoot', 'lobby_send_message'
        ]) then
          raise exception 'Unbekannter Zug: %', v_fn;
        end if;
        select string_agg(format('%I => %L', a.key, a.value), ', ') into v_args
        from jsonb_each_text(v_call -> 'args') as a;
        execute format('select public.%I(%s)', v_fn, v_args);
      end loop;
    exception when others then
      v_errors := v_errors || jsonb_build_object('fn', v_fn, 'error', sqlerrm);
    end;
  end loop;

  return coalesce(public.bot_view(p_lobby_id, null), '{}') || jsonb_build_object('errors', v_errors);
end;
$$;

-- Glücksspiele: Ein Bot ohne Chips kauft sich mit 1.000 neu ein, statt bis morgen auszusetzen
create function public._bot_rebuy(p_lobby_id uuid, p_bot uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_game uuid;
  v_seat smallint;
  v_event jsonb;
begin
  select id into v_game from public.blackjack_games
  where lobby_id = p_lobby_id and status = 'playing' and phase = 'betting' for update;
  if found then
    update public.blackjack_players
    set balance = balance + 1000, refilled = refilled + 1000, refill_at = null
    where game_id = v_game and user_id = p_bot and state = 'active' and balance < 1 and bet = 0
    returning seat into v_seat;
    if found then
      v_event := jsonb_build_object('t', 'refill', 'seat', v_seat, 'n', 1000);
      update public.blackjack_games set last_events = '[]' where id = v_game;
      perform public._blackjack_log(v_game, v_event);
      perform public._game_tick(p_lobby_id);
    end if;
    return;
  end if;

  select id into v_game from public.roulette_games
  where lobby_id = p_lobby_id and status = 'playing' for update;
  if found then
    update public.roulette_players
    set balance = balance + 1000, refilled = refilled + 1000, refill_at = null
    where game_id = v_game and user_id = p_bot and state = 'active' and balance < 1 and not ready
    returning seat into v_seat;
    if found then
      v_event := jsonb_build_object('t', 'refill', 'seat', v_seat, 'n', 1000);
      update public.roulette_games set last_events = '[]' where id = v_game;
      perform public._roulette_log(v_game, v_event);
      perform public._game_tick(p_lobby_id);
    end if;
  end if;
end;
$$;

revoke all on function public._is_bot(uuid) from public, anon, authenticated;
revoke all on function public._free_bot(uuid) from public, anon, authenticated;
revoke all on function public._bots_stay_ready() from public, anon, authenticated;
revoke all on function public._act_as(uuid) from public, anon, authenticated;
revoke all on function public._bot_rebuy(uuid, uuid) from public, anon, authenticated;
revoke all on function public.bot_view(uuid, uuid) from public, anon, authenticated;
revoke all on function public.bot_act(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.bot_view(uuid, uuid) to service_role;
grant execute on function public.bot_act(uuid, jsonb) to service_role;

revoke all on function public.add_lobby_bots(uuid, text, integer) from public, anon;
revoke all on function public.set_lobby_bot_level(uuid, uuid, text) from public, anon;
grant execute on function public.add_lobby_bots(uuid, text, integer) to authenticated;
grant execute on function public.set_lobby_bot_level(uuid, uuid, text) to authenticated;
