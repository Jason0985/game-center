-- Chip-Rangliste: alle Konten, die schon einmal um Chips gespielt haben, nach Guthaben
--
-- user_chips bleibt nur für einen selbst lesbar; die Rangliste kommt aus chip_ranking() und
-- zeigt Name und Guthaben. Wer das nicht möchte, blendet sich aus (listed). Gäste haben kein
-- Chip-Konto und sehen sie nicht. played_at setzt der Tisch bei jeder Änderung des Guthabens;
-- nur beschenkt worden zu sein oder die Lobby geöffnet zu haben, zählt nicht.

alter table public.user_chips add column if not exists played_at timestamptz;
alter table public.user_chips add column if not exists listed boolean not null default true;

update public.user_chips set played_at = updated_at where played_at is null and balance <> 1000;

create or replace function public._chips_store(p_user_id uuid, p_balance integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if public._chips_is_guest(p_user_id) then
    return;
  end if;
  insert into public.user_chips as c (user_id, balance, refill_at, played_at)
  values (p_user_id, greatest(p_balance, 0),
          case when p_balance < 10 then now() + public._chips_refill_wait() end, now())
  on conflict (user_id) do update
  set balance = excluded.balance, updated_at = now(), played_at = now(),
      refill_at = case when excluded.balance < 10 then coalesce(c.refill_at, excluded.refill_at) end;
end;
$$;

-- Die ersten 100, dazu immer man selbst und die eigenen Freunde. Gleich viele Chips = gleicher
-- Platz. Fällige 500 neue Chips zählen schon (gutgeschrieben werden sie beim nächsten Spiel).
create or replace function public.chip_ranking()
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'Nicht angemeldet.' using errcode = '42501';
  end if;
  if not public.can_use_multiplayer(v_me) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;
  if public._chips_is_guest(v_me) then
    raise exception 'Die Rangliste gibt es nur mit einem Konto, nicht als Gast.';
  end if;

  return (
    with ranked as (
      select c.user_id, coalesce(p.display_name, p.username) as name, p.username, x.chips,
             rank() over (order by x.chips desc) as place
      from public.user_chips c
      join public.profiles p on p.id = c.user_id and not p.is_guest
      cross join lateral (
        select case when c.balance < 10 and c.refill_at <= now() then 500 else c.balance end as chips
      ) x
      where c.played_at is not null and c.listed
    ), friends as (
      select case when requester_id = v_me then addressee_id else requester_id end as id
      from public.friendships
      where status = 'accepted' and v_me in (requester_id, addressee_id)
    ), shown as (
      select r.*, exists (select 1 from friends f where f.id = r.user_id) as friend from ranked r
    )
    select jsonb_build_object(
      'listed', coalesce((select listed from public.user_chips where user_id = v_me), true),
      'played', exists (select 1 from public.user_chips where user_id = v_me and played_at is not null),
      'total', (select count(*) from ranked),
      'players', coalesce((
        select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'name', s.name,
                                            'username', s.username, 'chips', s.chips,
                                            'place', s.place, 'friend', s.friend)
                         order by s.place, lower(s.name))
        from shown s
        where s.place <= 100 or s.friend or s.user_id = v_me), '[]'::jsonb)));
end;
$$;

create or replace function public.set_chip_ranking_listed(p_listed boolean)
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  if auth.uid() is null or public._chips_is_guest(auth.uid()) then
    raise exception 'Nur mit einem Konto möglich.' using errcode = '42501';
  end if;
  insert into public.user_chips (user_id, listed) values (auth.uid(), coalesce(p_listed, true))
  on conflict (user_id) do update set listed = excluded.listed;
end;
$$;

revoke execute on function public._chips_store(uuid, integer) from public, anon, authenticated;
revoke execute on function public.chip_ranking() from public, anon;
revoke execute on function public.set_chip_ranking_listed(boolean) from public, anon;
grant execute on function public.chip_ranking() to authenticated;
grant execute on function public.set_chip_ranking_listed(boolean) to authenticated;
