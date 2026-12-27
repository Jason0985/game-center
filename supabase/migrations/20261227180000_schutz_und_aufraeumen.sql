-- Schutz vor Überlastung und Datenmüll, dazu Aufräumen im Hintergrund. Die Grenzen liegen weit
-- über normaler Nutzung; wer sie erreicht, bekommt eine Fehlermeldung statt der Aktion.

-- ---------------------------------------------------------------------------
-- Zähler je Konto und Aktion (festes Zeitfenster ab der ersten Aktion)
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  window_start timestamptz not null default now(),
  hits integer not null default 1,
  primary key (user_id, action)
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

create index rate_limits_window_idx on public.rate_limits (window_start);

-- Zählt eine Aktion und sagt, ob sie noch erlaubt ist. Aufrufer: Trigger unten und die
-- Edge Functions (service_role), nie der Browser.
create or replace function public._rate_limit(
  p_user_id uuid, p_action text, p_max integer, p_window interval
)
returns boolean
language sql
volatile
security definer set search_path = ''
as $$
  insert into public.rate_limits as r (user_id, action) values (p_user_id, p_action)
  on conflict (user_id, action) do update
    set hits = case when r.window_start <= now() - p_window then 1 else r.hits + 1 end,
        window_start = case when r.window_start <= now() - p_window then now()
                            else r.window_start end
  returning hits <= p_max;
$$;
revoke all on function public._rate_limit(uuid, text, integer, interval)
  from public, anon, authenticated;
grant execute on function public._rate_limit(uuid, text, integer, interval) to service_role;

-- ---------------------------------------------------------------------------
-- Mitteilungen von Spielern an Spieler: jede löst auch eine Push-Nachricht aus. Ein Trigger
-- deckt Freundschaftsanfragen, Einladungen, Beitrittsanfragen und Chips zusammen ab.
-- ---------------------------------------------------------------------------
create or replace function public._notifications_limit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public._rate_limit(new.sender_id, 'notify:' || new.recipient_id, 15, interval '10 minutes')
     or not public._rate_limit(new.sender_id, 'notify', 100, interval '1 hour') then
    raise exception 'Nicht so schnell – warte ein paar Minuten und versuche es dann noch einmal.';
  end if;
  return new;
end;
$$;
revoke all on function public._notifications_limit() from public, anon, authenticated;

create trigger notifications_limit
  before insert on public.notifications
  for each row
  when (new.sender_id is not null
        and new.type in ('friend_request', 'friend_accepted', 'game_invite', 'lobby_request',
                         'chip_gift', 'chip_request'))
  execute function public._notifications_limit();

-- ---------------------------------------------------------------------------
-- Lobbys: Eröffnen und Schließen in Schleife würde die Übersicht aller Spieler fluten
-- ---------------------------------------------------------------------------
create or replace function public._lobbies_limit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if not public._rate_limit(new.host_user_id, 'lobby', 20, interval '10 minutes') then
    raise exception 'Du hast gerade sehr viele Lobbys eröffnet. Warte ein paar Minuten.';
  end if;
  return new;
end;
$$;
revoke all on function public._lobbies_limit() from public, anon, authenticated;

create trigger multiplayer_lobbies_limit
  before insert on public.multiplayer_lobbies
  for each row execute function public._lobbies_limit();

-- ---------------------------------------------------------------------------
-- Höchstzahl gespeicherter Einträge je Konto (Größe je Eintrag ist schon begrenzt)
-- ---------------------------------------------------------------------------
create or replace function public._row_limit()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  -- Gleichzeitige Aufrufe desselben Kontos nacheinander zählen
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || new.user_id, 0));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name)
    into v_count using new.user_id;
  if v_count >= tg_argv[0]::integer then
    raise exception 'Mehr als % Einträge kannst du nicht speichern.', tg_argv[0];
  end if;
  return new;
end;
$$;
revoke all on function public._row_limit() from public, anon, authenticated;

create trigger build_plans_limit
  before insert on public.build_plans
  for each row execute function public._row_limit(100);
create trigger f1_strategy_overrides_limit
  before insert on public.f1_strategy_overrides
  for each row execute function public._row_limit(100);
create trigger route_watches_limit
  before insert on public.route_watches
  for each row execute function public._row_limit(5);

-- Push: höchstens 20 Geräte je Konto, das älteste fällt heraus
create or replace function public._push_subscriptions_trim()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  delete from public.push_subscriptions
  where endpoint in (
    select endpoint from public.push_subscriptions
    where user_id = new.user_id
    order by created_at desc, (endpoint = new.endpoint) desc
    offset 20
  );
  return null;
end;
$$;
revoke all on function public._push_subscriptions_trim() from public, anon, authenticated;

create trigger push_subscriptions_trim
  after insert on public.push_subscriptions
  for each row execute function public._push_subscriptions_trim();

-- Fehlermeldungen: zusätzlich zur Grenze je Minute auch eine je Tag (Schreiben darf jeder)
create or replace function public._client_errors_throttle()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if (select count(*) from public.client_errors
      where created_at > now() - interval '1 minute') >= 30
     or (select count(*) from public.client_errors
         where created_at > now() - interval '1 day') >= 1000 then
    return null;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Indizes: fehlende für Fremdschlüssel (Konto löschen), doppelter weg
-- ---------------------------------------------------------------------------
create index if not exists lobby_messages_user_idx on public.lobby_messages (user_id);
create index if not exists lobby_chat_reads_user_idx on public.lobby_chat_reads (user_id);
create index if not exists imposter_games_word_idx on public.imposter_games (word_id);
-- friendships_unique_pair beginnt schon mit requester_id
drop index if exists public.friendships_requester_idx;

-- ---------------------------------------------------------------------------
-- Täglich aufräumen: alte Zähler und das Protokoll der Hintergrundaufgaben (jede Minute
-- kommt dort eine Zeile dazu, Supabase löscht sie nie)
-- ---------------------------------------------------------------------------
select cron.schedule('cleanup-logs', '29 4 * * *', $$
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days';
$$);
