-- ===========================================================================
-- Imposter
-- ===========================================================================

-- Imposter als Lobby-Spiel für 3–8 Spieler. Alle bekommen dasselbe geheime Wort, nur der
-- Imposter (bzw. zwei) nicht – er bekommt je nach Einstellung die Kategorie und einen Tipp.
-- Reihum gibt jeder ein Hinweiswort ab (1–3 Runden), danach stimmen alle geheim ab, wer der
-- Imposter ist. Wird ein Imposter mit den meisten Stimmen erwischt, darf er das Wort aus acht
-- Möglichkeiten raten: richtig = Imposter gewinnt trotzdem, falsch = die Crew gewinnt. Trifft
-- die Abstimmung jemand anderen (oder gibt es Gleichstand), gewinnen die Imposter.
--
-- Anders als bei den offenen Spielen gibt es hier Geheimnisse (Wort, wer Imposter ist,
-- Stimmen). Darum lesen Clients die Tabellen nicht direkt: imposter_load liefert jedem genau,
-- was er sehen darf. Alle Züge laufen über die security-definer-Funktionen unten; jede
-- öffentliche Funktion erhöht game_ticks genau einmal am Ende (Realtime-Signal).
--
-- Einstellungen (lobby.game_settings, beim Start ins Spiel kopiert):
--   hints        Imposter sieht Kategorie und ein Tipp-Wort (Standard an)
--   showCategory alle sehen die Kategorie (Standard aus)
--   imposters    1 oder 2 (2 erst ab 5 Spielern, Standard 1)
--   rounds       Hinweisrunden 1–3 (Standard 2)
--   category     'mix' oder eine Kategorie aus imposter_words (Standard 'mix')

-- ===========================================================================
-- Imposter: Wortliste
-- ===========================================================================

-- Eigene Liste: Wort + Tipp für den Imposter. Der Tipp soll in die richtige Richtung zeigen,
-- ohne das Wort zu verraten. Neue Wörter einfach mit insert ... on conflict do nothing.
create table if not exists public.imposter_words (
  id integer generated always as identity primary key,
  category text not null,
  word text not null,
  hint text not null,
  unique (category, word)
);

alter table public.imposter_words enable row level security;

-- Nur über die Funktionen unten (sonst könnte der Imposter mitlesen)
revoke all on public.imposter_words from anon, authenticated;

insert into public.imposter_words (category, word, hint) values
  -- Essen & Trinken
  ('essen', 'Pizza', 'Ofen'),
  ('essen', 'Spaghetti', 'lang'),
  ('essen', 'Döner', 'Spieß'),
  ('essen', 'Currywurst', 'Ruhrpott'),
  ('essen', 'Pommes', 'Fritteuse'),
  ('essen', 'Sushi', 'Stäbchen'),
  ('essen', 'Burger', 'Brötchen'),
  ('essen', 'Brezel', 'Knoten'),
  ('essen', 'Schnitzel', 'paniert'),
  ('essen', 'Käsefondue', 'Gabel'),
  ('essen', 'Pfannkuchen', 'flach'),
  ('essen', 'Popcorn', 'Kino'),
  ('essen', 'Schokolade', 'Tafel'),
  ('essen', 'Eis', 'Waffel'),
  ('essen', 'Kaffee', 'Bohne'),
  ('essen', 'Tee', 'Beutel'),
  ('essen', 'Bier', 'Schaum'),
  ('essen', 'Sekt', 'Anstoßen'),
  ('essen', 'Apfel', 'Baum'),
  ('essen', 'Banane', 'krumm'),
  ('essen', 'Erdbeere', 'Sommer'),
  ('essen', 'Zitrone', 'sauer'),
  ('essen', 'Ei', 'Frühstück'),
  ('essen', 'Honig', 'klebrig'),
  ('essen', 'Lebkuchen', 'Advent'),
  ('essen', 'Kartoffelsalat', 'Grillen'),
  ('essen', 'Müsli', 'Schüssel'),
  ('essen', 'Taco', 'knusprig'),

  -- Tiere
  ('tiere', 'Hund', 'Gassi'),
  ('tiere', 'Katze', 'schnurren'),
  ('tiere', 'Pferd', 'Stall'),
  ('tiere', 'Kuh', 'Weide'),
  ('tiere', 'Schwein', 'Matsch'),
  ('tiere', 'Elefant', 'grau'),
  ('tiere', 'Giraffe', 'hoch'),
  ('tiere', 'Löwe', 'Mähne'),
  ('tiere', 'Pinguin', 'Eis'),
  ('tiere', 'Delfin', 'klug'),
  ('tiere', 'Hai', 'Flosse'),
  ('tiere', 'Krokodil', 'Zähne'),
  ('tiere', 'Schlange', 'Haut'),
  ('tiere', 'Adler', 'Gipfel'),
  ('tiere', 'Eule', 'Nacht'),
  ('tiere', 'Papagei', 'bunt'),
  ('tiere', 'Biene', 'Blume'),
  ('tiere', 'Spinne', 'Netz'),
  ('tiere', 'Schnecke', 'langsam'),
  ('tiere', 'Känguru', 'Beutel'),
  ('tiere', 'Faultier', 'hängen'),
  ('tiere', 'Igel', 'Herbst'),
  ('tiere', 'Frosch', 'Teich'),
  ('tiere', 'Hamster', 'Rad'),
  ('tiere', 'Zebra', 'Muster'),
  ('tiere', 'Fledermaus', 'Höhle'),

  -- Orte
  ('orte', 'Strand', 'Handtuch'),
  ('orte', 'Krankenhaus', 'Flur'),
  ('orte', 'Schule', 'Pause'),
  ('orte', 'Flughafen', 'Koffer'),
  ('orte', 'Bahnhof', 'Gleis'),
  ('orte', 'Kino', 'dunkel'),
  ('orte', 'Supermarkt', 'Kasse'),
  ('orte', 'Bibliothek', 'leise'),
  ('orte', 'Zoo', 'Gehege'),
  ('orte', 'Freizeitpark', 'Schlange'),
  ('orte', 'Fitnessstudio', 'Schweiß'),
  ('orte', 'Kirche', 'Glocke'),
  ('orte', 'Gefängnis', 'Gitter'),
  ('orte', 'Schwimmbad', 'Chlor'),
  ('orte', 'Bäckerei', 'morgens'),
  ('orte', 'Friseur', 'Spiegel'),
  ('orte', 'Zahnarzt', 'Bohrer'),
  ('orte', 'Museum', 'alt'),
  ('orte', 'Campingplatz', 'Zelt'),
  ('orte', 'Weihnachtsmarkt', 'Glühwein'),
  ('orte', 'Disco', 'Bass'),
  ('orte', 'Burg', 'Mauer'),
  ('orte', 'Wüste', 'Durst'),
  ('orte', 'Insel', 'Wasser'),
  ('orte', 'Baustelle', 'Helm'),
  ('orte', 'Tankstelle', 'Säule'),

  -- Berufe
  ('berufe', 'Arzt', 'Kittel'),
  ('berufe', 'Lehrer', 'Tafel'),
  ('berufe', 'Polizist', 'Uniform'),
  ('berufe', 'Feuerwehrmann', 'Leiter'),
  ('berufe', 'Koch', 'Mütze'),
  ('berufe', 'Pilot', 'Wolken'),
  ('berufe', 'Bäcker', 'Mehl'),
  ('berufe', 'Friseurin', 'Schere'),
  ('berufe', 'Astronaut', 'schwerelos'),
  ('berufe', 'Clown', 'Nase'),
  ('berufe', 'Zauberer', 'Hut'),
  ('berufe', 'Detektiv', 'Lupe'),
  ('berufe', 'Gärtner', 'grün'),
  ('berufe', 'Mechaniker', 'Öl'),
  ('berufe', 'Postbote', 'Klingel'),
  ('berufe', 'Fotograf', 'Blitz'),
  ('berufe', 'Richter', 'Hammer'),
  ('berufe', 'Tierarzt', 'Praxis'),
  ('berufe', 'DJ', 'Platten'),
  ('berufe', 'Schauspieler', 'Bühne'),
  ('berufe', 'Kellner', 'Trinkgeld'),
  ('berufe', 'Busfahrer', 'Haltestelle'),
  ('berufe', 'Programmierer', 'Bildschirm'),
  ('berufe', 'Bauer', 'Traktor'),
  ('berufe', 'Taucher', 'Flasche'),

  -- Sport & Hobbys
  ('sport', 'Fußball', 'Tor'),
  ('sport', 'Basketball', 'Korb'),
  ('sport', 'Tennis', 'Netz'),
  ('sport', 'Tischtennis', 'Platte'),
  ('sport', 'Golf', 'Loch'),
  ('sport', 'Schwimmen', 'Bahn'),
  ('sport', 'Skifahren', 'Piste'),
  ('sport', 'Boxen', 'Handschuh'),
  ('sport', 'Bowling', 'Kegel'),
  ('sport', 'Surfen', 'Welle'),
  ('sport', 'Klettern', 'Seil'),
  ('sport', 'Yoga', 'Matte'),
  ('sport', 'Angeln', 'Geduld'),
  ('sport', 'Schach', 'König'),
  ('sport', 'Darts', 'Scheibe'),
  ('sport', 'Reiten', 'Sattel'),
  ('sport', 'Joggen', 'Schuhe'),
  ('sport', 'Fahrradfahren', 'Kette'),
  ('sport', 'Karaoke', 'Mikrofon'),
  ('sport', 'Stricken', 'Wolle'),
  ('sport', 'Puzzeln', 'Teile'),
  ('sport', 'Zocken', 'Controller'),
  ('sport', 'Tanzen', 'Takt'),
  ('sport', 'Minigolf', 'Hindernis'),
  ('sport', 'Eishockey', 'Puck'),

  -- Haushalt & Alltag
  ('alltag', 'Zahnbürste', 'morgens'),
  ('alltag', 'Regenschirm', 'aufspannen'),
  ('alltag', 'Kühlschrank', 'kalt'),
  ('alltag', 'Waschmaschine', 'drehen'),
  ('alltag', 'Staubsauger', 'laut'),
  ('alltag', 'Bett', 'weich'),
  ('alltag', 'Spiegel', 'Glas'),
  ('alltag', 'Schlüssel', 'Bund'),
  ('alltag', 'Brille', 'Gläser'),
  ('alltag', 'Kerze', 'Docht'),
  ('alltag', 'Wecker', 'Snooze'),
  ('alltag', 'Toaster', 'springen'),
  ('alltag', 'Mikrowelle', 'Teller'),
  ('alltag', 'Sofa', 'Kissen'),
  ('alltag', 'Fernbedienung', 'Tasten'),
  ('alltag', 'Socke', 'Paar'),
  ('alltag', 'Rucksack', 'Träger'),
  ('alltag', 'Portemonnaie', 'Münzen'),
  ('alltag', 'Klopapier', 'Rolle'),
  ('alltag', 'Bügeleisen', 'heiß'),
  ('alltag', 'Handtuch', 'trocken'),
  ('alltag', 'Briefkasten', 'Schlitz'),
  ('alltag', 'Mülleimer', 'Deckel'),
  ('alltag', 'Kissen', 'Federn'),
  ('alltag', 'Schere', 'scharf'),

  -- Natur & Wetter
  ('natur', 'Regenbogen', 'Farben'),
  ('natur', 'Gewitter', 'Donner'),
  ('natur', 'Schnee', 'weiß'),
  ('natur', 'Vulkan', 'Lava'),
  ('natur', 'Wasserfall', 'rauschen'),
  ('natur', 'Wald', 'Pilze'),
  ('natur', 'Berg', 'Gipfelkreuz'),
  ('natur', 'Mond', 'Phasen'),
  ('natur', 'Sonne', 'Creme'),
  ('natur', 'Sternschnuppe', 'Wunsch'),
  ('natur', 'Nebel', 'Sicht'),
  ('natur', 'Tornado', 'Wirbel'),
  ('natur', 'Rose', 'Dornen'),
  ('natur', 'Kaktus', 'Topf'),
  ('natur', 'Sonnenblume', 'Kerne'),
  ('natur', 'Eiche', 'Blätter'),
  ('natur', 'Meer', 'salzig'),
  ('natur', 'Gletscher', 'langsam'),
  ('natur', 'Höhle', 'Tropfen'),
  ('natur', 'Polarlicht', 'Norden'),
  ('natur', 'Erdbeben', 'wackeln'),
  ('natur', 'Hagel', 'Körner'),
  ('natur', 'Pfütze', 'Gummistiefel'),
  ('natur', 'Lagerfeuer', 'Stockbrot'),

  -- Verkehr & Reisen
  ('verkehr', 'Fahrrad', 'Klingel'),
  ('verkehr', 'Auto', 'Lenkrad'),
  ('verkehr', 'Flugzeug', 'Flügel'),
  ('verkehr', 'Zug', 'Verspätung'),
  ('verkehr', 'Schiff', 'Anker'),
  ('verkehr', 'U-Bahn', 'Tunnel'),
  ('verkehr', 'Taxi', 'Taxameter'),
  ('verkehr', 'Hubschrauber', 'Rotor'),
  ('verkehr', 'Heißluftballon', 'Korb'),
  ('verkehr', 'Wohnmobil', 'unterwegs'),
  ('verkehr', 'Motorrad', 'Helm'),
  ('verkehr', 'Skateboard', 'Rollen'),
  ('verkehr', 'Kreuzfahrt', 'Buffet'),
  ('verkehr', 'Rakete', 'Countdown'),
  ('verkehr', 'Seilbahn', 'Gondel'),
  ('verkehr', 'Traktor', 'Feld'),
  ('verkehr', 'Kinderwagen', 'schieben'),
  ('verkehr', 'Ampel', 'warten'),
  ('verkehr', 'Stau', 'Autobahn'),
  ('verkehr', 'Reisepass', 'Stempel'),
  ('verkehr', 'Koffer', 'packen'),
  ('verkehr', 'Navi', 'abbiegen'),
  ('verkehr', 'E-Scooter', 'leihen'),
  ('verkehr', 'Kanu', 'Paddel'),

  -- Feste & Freizeit
  ('feiern', 'Geburtstag', 'Kerzen'),
  ('feiern', 'Hochzeit', 'Ring'),
  ('feiern', 'Weihnachten', 'Baum'),
  ('feiern', 'Silvester', 'Mitternacht'),
  ('feiern', 'Ostern', 'suchen'),
  ('feiern', 'Halloween', 'Kostüm'),
  ('feiern', 'Karneval', 'Kamelle'),
  ('feiern', 'Oktoberfest', 'Maß'),
  ('feiern', 'Festival', 'Bändchen'),
  ('feiern', 'Grillparty', 'Kohle'),
  ('feiern', 'Junggesellenabschied', 'peinlich'),
  ('feiern', 'Picknick', 'Decke'),
  ('feiern', 'Konzert', 'Zugabe'),
  ('feiern', 'Spieleabend', 'Würfel'),
  ('feiern', 'Urlaub', 'Erholung'),
  ('feiern', 'Wellness', 'Sauna'),
  ('feiern', 'Flohmarkt', 'handeln'),
  ('feiern', 'Zirkus', 'Manege'),
  ('feiern', 'Feuerwerk', 'knallen'),
  ('feiern', 'Abschlussball', 'Anzug'),
  ('feiern', 'Valentinstag', 'Herz'),
  ('feiern', 'Kindergeburtstag', 'Topfschlagen'),
  ('feiern', 'Schneeballschlacht', 'werfen'),
  ('feiern', 'Escape Room', 'Rätsel'),

  -- Film & Fantasie
  ('fantasie', 'Vampir', 'Blut'),
  ('fantasie', 'Drache', 'Feuer'),
  ('fantasie', 'Einhorn', 'Horn'),
  ('fantasie', 'Pirat', 'Schatz'),
  ('fantasie', 'Ritter', 'Rüstung'),
  ('fantasie', 'Prinzessin', 'Krone'),
  ('fantasie', 'Hexe', 'Besen'),
  ('fantasie', 'Roboter', 'Metall'),
  ('fantasie', 'Alien', 'Ufo'),
  ('fantasie', 'Zombie', 'Gehirn'),
  ('fantasie', 'Geist', 'Laken'),
  ('fantasie', 'Superheld', 'Umhang'),
  ('fantasie', 'Meerjungfrau', 'Schuppen'),
  ('fantasie', 'Zwerg', 'Bart'),
  ('fantasie', 'Riese', 'groß'),
  ('fantasie', 'Ninja', 'lautlos'),
  ('fantasie', 'Cowboy', 'Pferd'),
  ('fantasie', 'Mumie', 'Binden'),
  ('fantasie', 'Weihnachtsmann', 'Rentier'),
  ('fantasie', 'Osterhase', 'Korb'),
  ('fantasie', 'Fee', 'Flügel'),
  ('fantasie', 'Werwolf', 'Vollmond'),
  ('fantasie', 'Dinosaurier', 'ausgestorben'),
  ('fantasie', 'Zeitmaschine', 'Zukunft'),

  -- Technik
  ('technik', 'Smartphone', 'Akku'),
  ('technik', 'Laptop', 'aufklappen'),
  ('technik', 'Kopfhörer', 'Ohren'),
  ('technik', 'Drucker', 'Papierstau'),
  ('technik', 'Spielkonsole', 'Couch'),
  ('technik', 'Fernseher', 'Programm'),
  ('technik', 'Kamera', 'Linse'),
  ('technik', 'Drohne', 'Propeller'),
  ('technik', 'Smartwatch', 'Handgelenk'),
  ('technik', 'WLAN', 'Passwort'),
  ('technik', 'Ladekabel', 'Stecker'),
  ('technik', 'Taschenrechner', 'Zahlen'),
  ('technik', 'Glühbirne', 'Fassung'),
  ('technik', 'Batterie', 'Pole'),
  ('technik', 'Mikrofon', 'Stimme'),
  ('technik', 'Lautsprecher', 'Musik'),
  ('technik', 'Navigationsgerät', 'Route'),
  ('technik', 'Virtuelle Realität', 'Brille'),
  ('technik', 'Emoji', 'Gesicht'),
  ('technik', 'Selfie', 'Arm'),
  ('technik', 'Passwort', 'geheim'),
  ('technik', 'Tastatur', 'tippen'),
  ('technik', 'Ventilator', 'Wind'),
  ('technik', 'Staubsaugerroboter', 'Ecken')
on conflict (category, word) do nothing;

-- ===========================================================================
-- Imposter: schema
-- ===========================================================================

create table if not exists public.imposter_games (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null unique references public.multiplayer_lobbies(id) on delete cascade,
  status text not null default 'playing' check (status in ('playing', 'finished')),
  -- reveal: Karte ansehen; clues: reihum Hinweise; vote: abstimmen; guess: Imposter rät;
  -- done: vorbei
  phase text not null default 'reveal'
    check (phase in ('reveal', 'clues', 'vote', 'guess', 'done')),
  -- Wirksame Einstellungen (alle fünf Schlüssel, imposters schon an die Spielerzahl angepasst)
  settings jsonb not null check (jsonb_typeof(settings) = 'object'),
  seat_count smallint not null check (seat_count between 3 and 8),
  -- Geheim
  word_id integer not null references public.imposter_words(id),
  -- Wer die Hinweisrunden beginnt (nie ein Imposter)
  start_seat smallint not null default 0,
  round_no smallint not null default 1,
  -- Wer gerade einen Hinweis gibt bzw. (guess) raten darf
  turn_seat smallint,
  -- Meiste Stimmen (null = Gleichstand bzw. noch offen)
  accused_seat smallint,
  -- Acht Wörter der Kategorie zum Raten, das richtige darunter
  guess_options integer[],
  guess_id integer,
  -- null bei Abbruch oder wenn zu viele gegangen sind
  winner text check (winner in ('crew', 'imposter')),
  waiting_since timestamptz,
  created_at timestamptz not null default now()
);

-- user_id ohne Fremdschlüssel, wie die anderen *_players
create table if not exists public.imposter_players (
  game_id uuid not null references public.imposter_games(id) on delete cascade,
  user_id uuid not null,
  seat smallint not null check (seat between 0 and 7),
  state text not null default 'active' check (state in ('active', 'left')),
  -- Geheim bis zum Ende
  imposter boolean not null default false,
  -- Hat seine Karte angesehen
  seen boolean not null default false,
  -- Stimme (geheim, bis alle abgestimmt haben)
  vote_seat smallint,
  left_at timestamptz,
  primary key (game_id, user_id),
  unique (game_id, seat)
);

create table if not exists public.imposter_clues (
  game_id uuid not null references public.imposter_games(id) on delete cascade,
  round_no smallint not null,
  seat smallint not null,
  -- null = übersprungen
  clue text check (clue is null or char_length(clue) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (game_id, round_no, seat)
);

alter table public.imposter_games enable row level security;

alter table public.imposter_players enable row level security;

alter table public.imposter_clues enable row level security;

-- Kein direkter Zugriff: alles über imposter_load und die Zug-Funktionen
revoke all on public.imposter_games, public.imposter_players, public.imposter_clues
  from anon, authenticated;

-- ===========================================================================
-- Imposter: engine (intern, nicht über /rest/v1/rpc aufrufbar)
-- ===========================================================================

-- Einstellungen mit Standardwerten
create or replace function public._imposter_settings(p_settings jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'hints', coalesce((p_settings ->> 'hints')::boolean, true),
    'showCategory', coalesce((p_settings ->> 'showCategory')::boolean, false),
    'imposters', coalesce((p_settings ->> 'imposters')::integer, 1),
    'rounds', coalesce((p_settings ->> 'rounds')::integer, 2),
    'category', coalesce(p_settings ->> 'category', 'mix'));
$$;

-- Nächster aktiver Sitz ohne Hinweis in dieser Runde, reihum ab start_seat; null = Runde voll
create or replace function public._imposter_next_seat(p_game_id uuid)
returns smallint
language sql
stable
security definer set search_path = ''
as $$
  select p.seat
  from public.imposter_games g
  join public.imposter_players p on p.game_id = g.id
  where g.id = p_game_id and p.state = 'active'
    and not exists (select 1 from public.imposter_clues c
                    where c.game_id = g.id and c.round_no = g.round_no and c.seat = p.seat)
  order by (p.seat - g.start_seat + g.seat_count) % g.seat_count
  limit 1;
$$;

-- Abstimmung auswerten (auch mit fehlenden Stimmen, wenn der Host überspringt)
create or replace function public._imposter_resolve_vote(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_top smallint;
  v_top_votes integer;
  v_second integer;
  v_imposter boolean;
begin
  select * into game from public.imposter_games where id = p_game_id;

  select t.vote_seat, t.n into v_top, v_top_votes
  from (select vote_seat, count(*)::integer as n
        from public.imposter_players
        where game_id = p_game_id and state = 'active' and vote_seat is not null
        group by vote_seat) t
  order by t.n desc
  limit 1;

  select t.n into v_second
  from (select vote_seat, count(*)::integer as n
        from public.imposter_players
        where game_id = p_game_id and state = 'active' and vote_seat is not null
        group by vote_seat) t
  order by t.n desc
  offset 1 limit 1;

  -- Gleichstand oder keine Stimmen: niemand ist erwischt
  if v_top is null or v_top_votes = v_second then
    update public.imposter_games
    set status = 'finished', phase = 'done', turn_seat = null, accused_seat = null,
        winner = 'imposter', waiting_since = null
    where id = p_game_id;
    return;
  end if;

  select imposter into v_imposter
  from public.imposter_players where game_id = p_game_id and seat = v_top;

  if v_imposter then
    -- Erwischt: er darf noch raten
    update public.imposter_games
    set phase = 'guess', turn_seat = v_top, accused_seat = v_top, waiting_since = now(),
        guess_options = (
          select array_agg(o.id order by random())
          from (
            select game.word_id as id
            union all
            (select w.id from public.imposter_words w
             where w.category = (select category from public.imposter_words where id = game.word_id)
               and w.id <> game.word_id
             order by random()
             limit 7)
          ) o)
    where id = p_game_id;
  else
    update public.imposter_games
    set status = 'finished', phase = 'done', turn_seat = null, accused_seat = v_top,
        winner = 'imposter', waiting_since = null
    where id = p_game_id;
  end if;
end;
$$;

-- Bringt das Spiel nach jeder Änderung in den passenden Zustand (alle gesehen, nächster
-- Hinweis, nächste Runde, alle abgestimmt, zu wenige Spieler)
create or replace function public._imposter_progress(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_active integer;
  v_imposters integer;
  v_next smallint;
begin
  select * into game from public.imposter_games where id = p_game_id;
  if not found or game.status <> 'playing' then
    return;
  end if;

  select count(*), count(*) filter (where imposter) into v_active, v_imposters
  from public.imposter_players where game_id = p_game_id and state = 'active';

  -- Zu wenige oder kein Imposter mehr da: ohne Wertung vorbei
  if v_active < 3 or v_imposters = 0
     or (game.phase = 'guess' and not exists (
           select 1 from public.imposter_players
           where game_id = p_game_id and seat = game.turn_seat and state = 'active')) then
    update public.imposter_games
    set status = 'finished', phase = 'done', turn_seat = null, winner = null, waiting_since = null
    where id = p_game_id;
    return;
  end if;

  if game.phase = 'reveal' then
    if not exists (select 1 from public.imposter_players
                   where game_id = p_game_id and state = 'active' and not seen) then
      update public.imposter_games set phase = 'clues', round_no = 1 where id = p_game_id;
      game.phase := 'clues';
      game.round_no := 1;
      game.turn_seat := null;
    end if;
  end if;

  if game.phase = 'clues' then
    v_next := public._imposter_next_seat(p_game_id);
    if v_next is null then
      if game.round_no < (game.settings ->> 'rounds')::integer then
        update public.imposter_games set round_no = round_no + 1 where id = p_game_id;
        v_next := public._imposter_next_seat(p_game_id);
        update public.imposter_games set turn_seat = v_next, waiting_since = now()
        where id = p_game_id;
      else
        update public.imposter_games
        set phase = 'vote', turn_seat = null, waiting_since = now()
        where id = p_game_id;
        game.phase := 'vote';
      end if;
    elsif v_next is distinct from game.turn_seat then
      update public.imposter_games set turn_seat = v_next, waiting_since = now()
      where id = p_game_id;
    end if;
  end if;

  if game.phase = 'vote' then
    if not exists (select 1 from public.imposter_players
                   where game_id = p_game_id and state = 'active' and vote_seat is null) then
      perform public._imposter_resolve_vote(p_game_id);
    end if;
  end if;
end;
$$;

-- Ersetzt ein altes Spiel der Lobby. Sitze in Beitrittsreihenfolge, Host zuerst. Der Aufrufer
-- (start_lobby, imposter_restart) hält die Sperren auf Lobby und Mitglieder.
create or replace function public._imposter_create_game(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  v_settings jsonb;
  v_count integer;
  v_imposters integer;
  v_word integer;
  v_game_id uuid;
  v_start smallint;
begin
  select * into lobby from public.multiplayer_lobbies where id = p_lobby_id;
  delete from public.imposter_games where lobby_id = p_lobby_id;

  select count(*) into v_count from public.multiplayer_lobby_members where lobby_id = p_lobby_id;

  v_settings := public._imposter_settings(lobby.game_settings);
  -- Zwei Imposter erst ab fünf Spielern
  v_imposters := case when v_count >= 5 then least((v_settings ->> 'imposters')::integer, 2) else 1 end;
  v_settings := v_settings || jsonb_build_object('imposters', v_imposters);

  select id into v_word
  from public.imposter_words
  where v_settings ->> 'category' = 'mix' or category = v_settings ->> 'category'
  order by random()
  limit 1;

  if v_word is null then
    raise exception 'Für diese Kategorie gibt es keine Wörter.';
  end if;

  insert into public.imposter_games (lobby_id, settings, seat_count, word_id, waiting_since)
  values (p_lobby_id, v_settings, v_count, v_word, now())
  returning id into v_game_id;

  insert into public.imposter_players (game_id, user_id, seat)
  select v_game_id, m.user_id,
         row_number() over (order by (m.user_id = lobby.host_user_id) desc, m.joined_at, m.user_id) - 1
  from public.multiplayer_lobby_members m
  where m.lobby_id = p_lobby_id;

  update public.imposter_players set imposter = true
  where game_id = v_game_id
    and seat in (select seat from public.imposter_players where game_id = v_game_id
                 order by random() limit v_imposters);

  -- Ein Imposter fängt nie an
  select seat into v_start from public.imposter_players
  where game_id = v_game_id and not imposter
  order by random() limit 1;

  update public.imposter_games set start_seat = v_start where id = v_game_id;

  perform public._game_tick(p_lobby_id);
end;
$$;

-- Ein Spieler verlässt das Spiel (Kick, Verlassen, Konto gelöscht). Wirft nie.
create or replace function public._imposter_remove_player(p_game_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  player public.imposter_players;
begin
  begin
    select * into player
    from public.imposter_players where game_id = p_game_id and user_id = p_user_id;
    if not found or player.state = 'left' then
      return;
    end if;

    update public.imposter_players set state = 'left', left_at = now(), vote_seat = null
    where game_id = p_game_id and seat = player.seat;

    -- Stimmen für ihn zählen nicht mehr, die Wähler stimmen neu ab
    update public.imposter_players set vote_seat = null
    where game_id = p_game_id and vote_seat = player.seat;

    perform public._imposter_progress(p_game_id);
  exception when others then
    raise warning 'Imposter: Spieler % konnte nicht aus Spiel % entfernt werden: %',
      p_user_id, p_game_id, sqlerrm;
  end;
end;
$$;

create or replace function public._imposter_on_member_removed()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  if not exists (select 1 from public.multiplayer_lobbies where id = old.lobby_id) then
    return null;
  end if;

  select id into v_game_id
  from public.imposter_games where lobby_id = old.lobby_id
  for update;

  if v_game_id is not null then
    perform public._imposter_remove_player(v_game_id, old.user_id);
    perform public._game_tick(old.lobby_id);
  end if;
  return null;
end;
$$;

drop trigger if exists multiplayer_lobby_members_imposter_leave on public.multiplayer_lobby_members;
create trigger multiplayer_lobby_members_imposter_leave
after delete on public.multiplayer_lobby_members
for each row execute function public._imposter_on_member_removed();

create or replace function public._imposter_lock(p_game_id uuid)
returns public.imposter_games
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into game from public.imposter_games where id = p_game_id for update;
  if game.id is null then
    raise exception 'Dieses Spiel gibt es nicht mehr.';
  end if;
  return game;
end;
$$;

create or replace function public._imposter_is_host(p_game_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.imposter_games g
    join public.multiplayer_lobbies l on l.id = g.lobby_id
    where g.id = p_game_id and l.host_user_id = auth.uid()
  );
$$;

-- Sitz des Aufrufers als aktiver Spieler, sonst Fehler
create or replace function public._imposter_my_seat(p_game_id uuid)
returns smallint
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  v_seat smallint;
begin
  select seat into v_seat from public.imposter_players
  where game_id = p_game_id and user_id = auth.uid() and state = 'active';
  if v_seat is null then
    raise exception 'Du spielst hier nicht mit.';
  end if;
  return v_seat;
end;
$$;

revoke execute on function public._imposter_settings(jsonb) from public, anon, authenticated;

revoke execute on function public._imposter_next_seat(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_resolve_vote(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_progress(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_create_game(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_remove_player(uuid, uuid) from public, anon, authenticated;

revoke execute on function public._imposter_on_member_removed() from public, anon, authenticated;

revoke execute on function public._imposter_lock(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_is_host(uuid) from public, anon, authenticated;

revoke execute on function public._imposter_my_seat(uuid) from public, anon, authenticated;

-- ===========================================================================
-- Imposter: öffentliche Funktionen
-- ===========================================================================

-- Alles, was der Aufrufer sehen darf; null = zur Lobby gibt es (noch) kein Spiel.
-- Wort nur für die Crew, Tipp und Kategorie für den Imposter (mit hints), Stimmen erst nach
-- der Abstimmung, Imposter und Wort für alle erst am Ende.
create or replace function public.imposter_load(p_lobby_id uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  me public.imposter_players;
  w public.imposter_words;
  v_over boolean;
  v_hints boolean;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  if not exists (select 1 from public.multiplayer_lobby_members
                 where lobby_id = p_lobby_id and user_id = auth.uid()) then
    raise exception 'Du bist nicht in dieser Lobby.';
  end if;

  select * into game from public.imposter_games where lobby_id = p_lobby_id;
  if not found then
    return null;
  end if;

  select * into me from public.imposter_players where game_id = game.id and user_id = auth.uid();
  select * into w from public.imposter_words where id = game.word_id;
  v_over := game.status = 'finished';
  v_hints := (game.settings ->> 'hints')::boolean;

  return jsonb_build_object(
    'id', game.id,
    'status', game.status,
    'phase', game.phase,
    'settings', game.settings,
    'seat_count', game.seat_count,
    'round_no', game.round_no,
    'start_seat', game.start_seat,
    'turn_seat', game.turn_seat,
    'accused_seat', game.accused_seat,
    'winner', game.winner,
    'waiting_since', game.waiting_since,
    'category', case
      when v_over or (game.settings ->> 'showCategory')::boolean or (me.imposter and v_hints)
        then w.category end,
    'word', case when v_over then w.word end,
    'guess', case when v_over then (select word from public.imposter_words where id = game.guess_id) end,
    'guess_options', case when game.phase = 'guess' then (
      select jsonb_agg(jsonb_build_object('id', x.id, 'word', iw.word) order by x.k)
      from unnest(game.guess_options) with ordinality as x(id, k)
      join public.imposter_words iw on iw.id = x.id) end,
    'me', case when me.user_id is not null then jsonb_build_object(
      'seat', me.seat,
      'imposter', me.imposter,
      'word', case when not me.imposter then w.word end,
      'hint', case when me.imposter and v_hints then w.hint end,
      'vote_seat', me.vote_seat) end,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.user_id,
        'seat', p.seat,
        'state', p.state,
        'seen', p.seen,
        'voted', p.vote_seat is not null,
        'vote_seat', case when game.phase in ('guess', 'done') then p.vote_seat end,
        'imposter', case when v_over then p.imposter end) order by p.seat)
      from public.imposter_players p where p.game_id = game.id), '[]'::jsonb),
    'clues', coalesce((
      select jsonb_agg(jsonb_build_object('round_no', c.round_no, 'seat', c.seat, 'clue', c.clue)
                       order by c.round_no, c.created_at)
      from public.imposter_clues c where c.game_id = game.id), '[]'::jsonb)
  );
end;
$$;

-- Karte angesehen
create or replace function public.imposter_seen(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_seat smallint;
begin
  game := public._imposter_lock(p_game_id);
  v_seat := public._imposter_my_seat(p_game_id);

  if game.phase <> 'reveal' then
    return;
  end if;

  update public.imposter_players set seen = true where game_id = p_game_id and seat = v_seat;
  perform public._imposter_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Hinweiswort des Spielers am Zug
create or replace function public.imposter_clue(p_game_id uuid, p_waiting_since timestamptz, p_clue text)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_seat smallint;
  v_clue text := btrim(regexp_replace(coalesce(p_clue, ''), '\s+', ' ', 'g'));
begin
  game := public._imposter_lock(p_game_id);
  v_seat := public._imposter_my_seat(p_game_id);

  if game.status <> 'playing' or game.phase <> 'clues'
     or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  if game.turn_seat is distinct from v_seat then
    raise exception 'Du bist nicht dran.';
  end if;

  if char_length(v_clue) not between 1 and 40 then
    raise exception 'Der Hinweis braucht 1 bis 40 Zeichen.';
  end if;

  insert into public.imposter_clues (game_id, round_no, seat, clue)
  values (p_game_id, game.round_no, v_seat, v_clue)
  on conflict do nothing;

  perform public._imposter_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Stimme abgeben bzw. ändern, solange noch nicht alle abgestimmt haben
create or replace function public.imposter_vote(p_game_id uuid, p_seat integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_seat smallint;
begin
  game := public._imposter_lock(p_game_id);
  v_seat := public._imposter_my_seat(p_game_id);

  if game.status <> 'playing' or game.phase <> 'vote' then
    raise exception 'Gerade wird nicht abgestimmt.';
  end if;

  if p_seat is null or p_seat = v_seat
     or not exists (select 1 from public.imposter_players
                    where game_id = p_game_id and seat = p_seat and state = 'active') then
    raise exception 'Für diesen Spieler kannst du nicht stimmen.';
  end if;

  update public.imposter_players set vote_seat = p_seat where game_id = p_game_id and seat = v_seat;
  perform public._imposter_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Der erwischte Imposter rät das Wort
create or replace function public.imposter_guess(p_game_id uuid, p_waiting_since timestamptz, p_word_id integer)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
  v_seat smallint;
begin
  game := public._imposter_lock(p_game_id);
  v_seat := public._imposter_my_seat(p_game_id);

  if game.status <> 'playing' or game.phase <> 'guess'
     or game.waiting_since is distinct from p_waiting_since then
    return;
  end if;

  if game.turn_seat is distinct from v_seat then
    raise exception 'Nur der erwischte Imposter darf raten.';
  end if;

  if p_word_id is null or not (p_word_id = any(game.guess_options)) then
    raise exception 'Dieses Wort steht nicht zur Wahl.';
  end if;

  update public.imposter_games
  set guess_id = p_word_id,
      winner = case when p_word_id = game.word_id then 'imposter' else 'crew' end,
      status = 'finished', phase = 'done', turn_seat = null, waiting_since = null
  where id = p_game_id;
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Host nach 30 s Wartezeit (25 s lassen Luft): Karte gilt als gesehen, Hinweis wird
-- übersprungen, die Abstimmung wird mit den vorhandenen Stimmen ausgewertet bzw. das Raten
-- zählt als falsch.
create or replace function public.imposter_skip(p_game_id uuid, p_waiting_since timestamptz)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
begin
  game := public._imposter_lock(p_game_id);

  if not public._imposter_is_host(p_game_id) then
    raise exception 'Nur der Host kann überspringen.';
  end if;

  if game.waiting_since is distinct from p_waiting_since or game.status <> 'playing' then
    return;
  end if;

  if game.waiting_since > now() - interval '25 seconds' then
    raise exception 'Überspringen geht erst nach 30 Sekunden Wartezeit.';
  end if;

  if game.phase = 'reveal' then
    update public.imposter_players set seen = true where game_id = p_game_id and state = 'active';
  elsif game.phase = 'clues' then
    insert into public.imposter_clues (game_id, round_no, seat, clue)
    values (p_game_id, game.round_no, game.turn_seat, null)
    on conflict do nothing;
  elsif game.phase = 'vote' then
    perform public._imposter_resolve_vote(p_game_id);
  elsif game.phase = 'guess' then
    update public.imposter_games
    set winner = 'crew', status = 'finished', phase = 'done', turn_seat = null, waiting_since = null
    where id = p_game_id;
  end if;

  perform public._imposter_progress(p_game_id);
  perform public._game_tick(game.lobby_id);
end;
$$;

-- Abbruch ohne Wertung, danach zurück in die Warte-Lobby
create or replace function public.imposter_end_game(p_game_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  game public.imposter_games;
begin
  game := public._imposter_lock(p_game_id);

  if not public._imposter_is_host(p_game_id) then
    raise exception 'Nur der Host kann das Spiel abbrechen.';
  end if;

  if game.status <> 'playing' then
    raise exception 'Das Spiel ist bereits vorbei.';
  end if;

  perform set_config('game.aborted', 'on', true);

  update public.imposter_games
  set status = 'finished', phase = 'done', turn_seat = null, waiting_since = null, winner = null
  where id = p_game_id;
  perform public._game_tick(game.lobby_id);
  perform public.imposter_return_to_lobby(game.lobby_id);
end;
$$;

-- Zurück in die Warte-Lobby mit denselben Leuten (Sperrreihenfolge Lobby -> Mitglieder -> Spiel)
create or replace function public.imposter_return_to_lobby(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  game_status text;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into lobby
  from public.multiplayer_lobbies where id = p_lobby_id
  for update;

  if lobby.id is null or lobby.host_user_id <> auth.uid() then
    raise exception 'Nur der Host kann zur Warte-Lobby zurückkehren.';
  end if;

  if lobby.status <> 'started' then
    raise exception 'Die Lobby ist bereits wieder offen.';
  end if;

  update public.multiplayer_lobby_members set ready = false where lobby_id = p_lobby_id;

  select status into game_status
  from public.imposter_games where lobby_id = p_lobby_id
  for update;

  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  delete from public.imposter_games where lobby_id = p_lobby_id;

  update public.multiplayer_lobbies
  set status = 'open', started_at = null
  where id = p_lobby_id;
end;
$$;

-- Nach dem Ende direkt eine neue Runde mit neuem Wort (gleiche Leute, gleiche Einstellungen)
create or replace function public.imposter_restart(p_lobby_id uuid)
returns void
language plpgsql
security definer set search_path = ''
as $$
declare
  lobby public.multiplayer_lobbies;
  game_status text;
  v_count integer;
begin
  if not public.can_use_multiplayer(auth.uid()) then
    raise exception 'Multiplayer ist für dich noch nicht freigeschaltet.' using errcode = '42501';
  end if;

  select * into lobby
  from public.multiplayer_lobbies where id = p_lobby_id
  for update;

  if lobby.id is null or lobby.host_user_id <> auth.uid() then
    raise exception 'Nur der Host kann eine neue Runde starten.';
  end if;

  if lobby.status <> 'started' or lobby.game_key is distinct from 'imposter' then
    raise exception 'Hier läuft kein Imposter.';
  end if;

  perform 1 from public.multiplayer_lobby_members where lobby_id = p_lobby_id for update;
  select count(*) into v_count from public.multiplayer_lobby_members where lobby_id = p_lobby_id;
  if v_count < 3 then
    raise exception 'Imposter braucht mindestens 3 Spieler.';
  end if;

  select status into game_status
  from public.imposter_games where lobby_id = p_lobby_id
  for update;

  if game_status is not null and game_status <> 'finished' then
    raise exception 'Das Spiel läuft noch.';
  end if;

  perform public._imposter_create_game(p_lobby_id);
end;
$$;

revoke execute on function public.imposter_load(uuid) from public, anon;

revoke execute on function public.imposter_seen(uuid) from public, anon;

revoke execute on function public.imposter_clue(uuid, timestamptz, text) from public, anon;

revoke execute on function public.imposter_vote(uuid, integer) from public, anon;

revoke execute on function public.imposter_guess(uuid, timestamptz, integer) from public, anon;

revoke execute on function public.imposter_skip(uuid, timestamptz) from public, anon;

revoke execute on function public.imposter_end_game(uuid) from public, anon;

revoke execute on function public.imposter_return_to_lobby(uuid) from public, anon;

revoke execute on function public.imposter_restart(uuid) from public, anon;

grant execute on function public.imposter_load(uuid) to authenticated;

grant execute on function public.imposter_seen(uuid) to authenticated;

grant execute on function public.imposter_clue(uuid, timestamptz, text) to authenticated;

grant execute on function public.imposter_vote(uuid, integer) to authenticated;

grant execute on function public.imposter_guess(uuid, timestamptz, integer) to authenticated;

grant execute on function public.imposter_skip(uuid, timestamptz) to authenticated;

grant execute on function public.imposter_end_game(uuid) to authenticated;

grant execute on function public.imposter_return_to_lobby(uuid) to authenticated;

grant execute on function public.imposter_restart(uuid) to authenticated;

-- ===========================================================================
-- Imposter: Statistik und Abend-Wertung
-- ===========================================================================

-- Ein Ergebnis je verbliebenem Spieler: Platz 1 = Gewinnerteam. Ohne Sieger (zu viele
-- gegangen) zählt nichts. Ein Fehler hier darf den Zug nie abbrechen.
create or replace function public._imposter_record_result()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if new.winner is null then
    return null;
  end if;

  insert into public.game_results (game_id, user_id, game_key, placement, player_count, won, score)
  select new.id, r.user_id, 'imposter', r.placement, r.player_count, r.won, null
  from (
    select p.user_id,
           (p.imposter = (new.winner = 'imposter')) as won,
           dense_rank() over (order by (p.imposter = (new.winner = 'imposter')) desc) as placement,
           count(*) over () as player_count
    from public.imposter_players p
    where p.game_id = new.id and p.state = 'active'
  ) r
  where exists (select 1 from auth.users u where u.id = r.user_id)
  on conflict do nothing;
  if found then
    perform public._lobby_count_wins(new.lobby_id, new.id, 0);
  end if;
  return null;
exception when others then
  raise warning 'Imposter: Ergebnis von Spiel % nicht gespeichert: %', new.id, sqlerrm;
  return null;
end;
$$;

drop trigger if exists imposter_games_record_result on public.imposter_games;
create trigger imposter_games_record_result
after update of status on public.imposter_games
for each row when (new.status = 'finished' and old.status <> 'finished'
                   and current_setting('game.aborted', true) is distinct from 'on')
execute function public._imposter_record_result();

revoke execute on function public._imposter_record_result() from public, anon, authenticated;
