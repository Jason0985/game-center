-- ===========================================================================
-- Erinnerungen: eigene Push-Nachrichten zu einem gewählten Zeitpunkt
-- ===========================================================================

-- Das Werkzeug „Erinnerungen“ legt Zeilen mit source 'custom' an, der Ankunftsplaner höchstens
-- eine offene mit 'departure' („Jetzt losfahren“). Jede Minute macht der Cron-Job aus fälligen
-- Zeilen eine Mitteilung; Push und Glocke laufen dann wie bei allen anderen Mitteilungen.

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  message text not null default '' check (char_length(message) <= 300),
  due_at timestamptz not null,
  source text not null default 'custom' check (source in ('custom', 'departure')),
  created_at timestamptz not null default now(),
  -- Verschickt; danach räumt der Cron-Job die Zeile nach einer Woche weg
  sent_at timestamptz
);

create index if not exists reminders_user_idx on public.reminders (user_id, due_at);
create index if not exists reminders_open_idx on public.reminders (due_at) where sent_at is null;
create unique index if not exists reminders_one_departure_idx
  on public.reminders (user_id) where source = 'departure' and sent_at is null;

alter table public.reminders enable row level security;

drop policy if exists "Users read their own reminders" on public.reminders;
create policy "Users read their own reminders"
  on public.reminders for select to authenticated
  using (user_id = (select auth.uid()));

-- Nur mit Konto (Gäste können keine Push-Nachrichten bekommen)
drop policy if exists "Users add their own reminders" on public.reminders;
create policy "Users add their own reminders"
  on public.reminders for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.is_guest()));

drop policy if exists "Users change their own open reminders" on public.reminders;
create policy "Users change their own open reminders"
  on public.reminders for update to authenticated
  using (user_id = (select auth.uid()) and sent_at is null)
  with check (user_id = (select auth.uid()));

drop policy if exists "Users delete their own reminders" on public.reminders;
create policy "Users delete their own reminders"
  on public.reminders for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.reminders from anon, authenticated;
grant select, delete on public.reminders to authenticated;
grant insert (title, message, due_at, source), update (title, message, due_at)
  on public.reminders to authenticated;

-- Zeitpunkt prüfen und höchstens 50 offene je Konto (auch gegen Fluten der Push-Dienste)
create or replace function public._reminders_check()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.due_at < now() - interval '1 minute' then
    raise exception 'Der Zeitpunkt ist schon vorbei.';
  end if;
  if new.due_at > now() + interval '1 year' then
    raise exception 'Höchstens ein Jahr im Voraus.';
  end if;
  if tg_op = 'INSERT' then
    -- Gleichzeitige Aufrufe desselben Kontos nacheinander zählen
    perform pg_advisory_xact_lock(hashtextextended('reminders:' || new.user_id, 0));
    if (select count(*) from public.reminders
        where user_id = new.user_id and sent_at is null) >= 50 then
      raise exception 'Du hast schon 50 offene Erinnerungen. Lösche zuerst eine.';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public._reminders_check() from public, anon, authenticated;

drop trigger if exists reminders_check on public.reminders;
create trigger reminders_check
before insert or update of due_at on public.reminders
for each row execute function public._reminders_check();

-- Neue Mitteilungsart, auch zum Stummschalten
alter table public.notifications
  drop constraint if exists notifications_type_check,
  add constraint notifications_type_check
    check (type in ('friend_request', 'friend_accepted', 'game_invite', 'lobby_request',
                    'system_info', 'system_alert', 'route_alert', 'chip_gift', 'chip_request',
                    'reminder'));

alter table public.push_preferences
  drop constraint if exists push_preferences_muted_types_check,
  add constraint push_preferences_muted_types_check
    check (muted_types <@ array['friend_request', 'friend_accepted', 'game_invite',
                                'lobby_request', 'system_info', 'system_alert', 'route_alert',
                                'chip_gift', 'chip_request', 'reminder']::text[]);

-- Wie im Core-Schema, nur: Erinnerungen kommen auch, wenn die App gerade offen ist (sie kann ja
-- am PC offen sein, während das Handy in der Tasche steckt)
create or replace function public._send_push(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_message text,
  p_url text default 'notifications',
  p_tag text default null
)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not exists (select 1 from public.push_subscriptions where user_id = p_user_id)
     or exists (select 1 from public.push_preferences
                where user_id = p_user_id and p_type = any(muted_types))
     or (p_type <> 'reminder'
         and exists (select 1 from public.user_presence
                     where user_id = p_user_id and active_until > now())) then
    return;
  end if;

  select btrim(decrypted_secret, E' \r\n\t') into v_url
  from vault.decrypted_secrets where name = 'project_url';
  select btrim(decrypted_secret, E' \r\n\t') into v_secret
  from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object(
      'recipient_id', p_user_id,
      'type', p_type,
      'title', p_title,
      'message', p_message,
      'url', p_url,
      'tag', p_tag));
exception when others then
  raise warning 'Push (%) an % nicht verschickt: %', p_type, p_user_id, sqlerrm;
end;
$$;

-- Fällige Erinnerungen verschicken und alte wegräumen
create or replace function public._reminders_cron()
returns void
language sql
security definer set search_path = ''
as $$
  with due as (
    update public.reminders set sent_at = now()
    where id in (
      select id from public.reminders
      where sent_at is null and due_at <= now()
      order by due_at
      limit 500
      for update skip locked
    )
    returning id, user_id, title, message, due_at
  )
  insert into public.notifications (recipient_id, sender_name, type, title, message, related_id)
  select user_id, 'Erinnerung', 'reminder', title,
         coalesce(nullif(btrim(message), ''),
                  'Deine Erinnerung für '
                  || to_char(due_at at time zone 'Europe/Berlin', 'HH24:MI') || ' Uhr'),
         id::text
  from due;

  delete from public.reminders where sent_at < now() - interval '7 days';
$$;

revoke execute on function public._reminders_cron() from public, anon, authenticated;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'reminders';
  perform cron.schedule('reminders', '* * * * *', 'select public._reminders_cron()');
end;
$$;
