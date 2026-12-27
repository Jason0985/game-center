-- E-Mail-Bestätigung ohne Zwang: Registrieren meldet sofort an („Confirm email“ bleibt aus), die
-- App erinnert aber, bis jemand einen Link aus einer Mail an diese Adresse geöffnet hat.
-- auth.users.email_confirmed_at hilft nicht, das setzt Supabase dann bei jeder Registrierung.
create table public.email_confirmations (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- Seit wann die Adresse gilt; ältere Links bestätigen sie nicht. null = seit der Registrierung
  email_since timestamptz,
  confirmed_at timestamptz
);

alter table public.email_confirmations enable row level security;
revoke all on public.email_confirmations from anon, authenticated;
grant select on public.email_confirmations to service_role;

-- Neue Adresse: wieder unbestätigt, und alte Links (Passwort, Bestätigung) gelten nicht mehr
create or replace function public._email_changed()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.email_confirmations (user_id, email_since, confirmed_at)
  values (new.id, now(), null)
  on conflict (user_id) do update set email_since = excluded.email_since, confirmed_at = null;
  delete from auth.one_time_tokens where user_id = new.id;
  return null;
end;
$$;
revoke all on function public._email_changed() from public, anon, authenticated;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email and new.email is not null)
  execute function public._email_changed();

-- Eigene Adresse und ob sie bestätigt ist. Kam die Sitzung über einen Link aus einer Mail
-- (amr „otp“ im Token, von Supabase signiert), gilt die Adresse ab jetzt als bestätigt.
create or replace function public.my_email_status()
returns jsonb
language plpgsql
security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_since timestamptz;
  v_confirmed timestamptz;
begin
  select u.email, coalesce(c.email_since, u.created_at), c.confirmed_at
    into v_email, v_since, v_confirmed
    from auth.users u
    left join public.email_confirmations c on c.user_id = u.id
    where u.id = v_uid;
  if coalesce(v_email, '') = '' then
    return null;
  end if;

  if v_confirmed is null and exists (
    select 1
    from jsonb_array_elements(
      case when jsonb_typeof(auth.jwt() -> 'amr') = 'array' then auth.jwt() -> 'amr' else '[]' end
    ) a
    where a ->> 'method' in ('otp', 'magiclink')
      and to_timestamp((a ->> 'timestamp')::double precision) >= date_trunc('second', v_since)
  ) then
    insert into public.email_confirmations (user_id, confirmed_at)
    values (v_uid, now())
    on conflict (user_id) do update set confirmed_at = excluded.confirmed_at;
    v_confirmed := now();
  end if;

  return jsonb_build_object('email', v_email, 'confirmed', v_confirmed is not null);
end;
$$;
revoke all on function public.my_email_status() from public, anon;
grant execute on function public.my_email_status() to authenticated;
