-- Routen-Check nach Stundenplan: Mit einem Rapla-Link (DHBW) prüft die Route an jedem Tag mit
-- Vorlesung von selbst. Der Hinweg meldet sich rapla_lead_minutes vor der ersten Vorlesung, der
-- Rückweg zum Ende der letzten. rapla_hidden: Modul-Titel, die nicht zählen (null = Standard:
-- Freie Zeit, Selbststudium usw.). Die Edge Function route-traffic liest den Plan der Woche
-- und merkt ihn sich in rapla_lectures (rapla_week = Montag der Woche).
-- Den Link setzt nur die Edge Function (prüft, dass er zu rapla.dhbw.de gehört); Vorlauf und
-- ausgeblendete Module darf der Besitzer direkt ändern. Lässt sich gefahrlos erneut ausführen.

alter table public.route_watches
  add column if not exists rapla_url text,
  add column if not exists rapla_lead_minutes integer not null default 60,
  add column if not exists rapla_hidden text[],
  add column if not exists rapla_lectures jsonb not null default '[]'::jsonb,
  add column if not exists rapla_week date,
  add column if not exists rapla_fetched_at timestamptz;

alter table public.route_watches drop constraint if exists route_watches_rapla_url_check;
alter table public.route_watches add constraint route_watches_rapla_url_check
  check (rapla_url is null or (char_length(rapla_url) <= 1000 and rapla_url like 'https://%'));

alter table public.route_watches drop constraint if exists route_watches_rapla_lead_check;
alter table public.route_watches add constraint route_watches_rapla_lead_check
  check (rapla_lead_minutes between 0 and 240);

alter table public.route_watches drop constraint if exists route_watches_rapla_hidden_check;
alter table public.route_watches add constraint route_watches_rapla_hidden_check
  check (rapla_hidden is null or cardinality(rapla_hidden) <= 200);

alter table public.route_watches drop constraint if exists route_watches_rapla_lectures_check;
alter table public.route_watches add constraint route_watches_rapla_lectures_check
  check (jsonb_typeof(rapla_lectures) = 'array' and jsonb_array_length(rapla_lectures) <= 200);

grant update (rapla_lead_minutes, rapla_hidden) on public.route_watches to authenticated;
