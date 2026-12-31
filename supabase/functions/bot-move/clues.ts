// Was den Bots zu den Imposter-Wörtern einfällt. Eine Zeile je Kategorie-Eintrag:
// Wort: Hinweis, Hinweis, … Fehlt ein neues Wort hier, bleibt der Bot vage.

const LISTS: Record<string, string> = {
  alltag: `
Bett: schlafen, Matratze, nachts, müde, Decke, gemütlich
Briefkasten: Post, gelb, Rechnung, Haustür, einwerfen, Name
Brille: Nase, sehen, putzen, Optiker, scharf, Gestell
Bügeleisen: Hemd, Dampf, Falten, glatt, Wäsche, Kabel
Fernbedienung: umschalten, Couch, Batterien, suchen, Knöpfe, faul
Handtuch: Bad, duschen, Haken, weich, Strand, nass
Kerze: Wachs, Flamme, romantisch, Licht, anzünden, Torte
Kissen: Kopf, weich, Schlacht, schlafen, Bezug, Sofa
Klopapier: weiß, Bad, hamstern, dreilagig, Blatt, peinlich
Kühlschrank: Küche, Milch, Magnet, Licht, Reste, nachts
Mikrowelle: Küche, Piepen, aufwärmen, schnell, Strahlen, Reste
Mülleimer: stinken, wegwerfen, Tüte, rausbringen, Tonne, voll
Portemonnaie: Geld, Karten, Hosentasche, Leder, Ausweis, leer
Regenschirm: nass, vergessen, Wetter, Wind, Griff, offen
Rucksack: wandern, Schule, tragen, Reißverschluss, Fächer, schwer
Schere: schneiden, Papier, basteln, Griffe, spitz, Friseur
Schlüssel: Tür, verlieren, Metall, aufschließen, Tasche, klein
Socke: Fuß, Loch, Waschmaschine, warm, Wolle, verschwinden
Sofa: Wohnzimmer, sitzen, Fernsehen, bequem, Nickerchen, Ecke
Spiegel: Bad, Gesicht, schminken, zerbrechen, Wand, eitel
Staubsauger: putzen, Teppich, Beutel, Krümel, Schlauch, Katze
Toaster: Brot, Frühstück, knusprig, Hebel, Küche, verbrannt
Waschmaschine: Trommel, Keller, Socken, schleudern, Pulver, Wasser
Wecker: morgens, klingeln, nervig, Uhr, aufstehen, laut
Zahnbürste: Bad, Borsten, Minze, schrubben, zweimal, elektrisch`,
  berufe: `
Arzt: Praxis, gesund, Spritze, Wartezimmer, weiß, Rezept
Astronaut: Weltall, Mond, Helm, Rakete, Anzug, weit
Bauer: Feld, Tiere, früh, Stall, Ernte, Land
Busfahrer: Fahrplan, Lenkrad, Türen, Ticket, vorne, viele
Bäcker: nachts, Brötchen, Ofen, Teig, warm, früh
Clown: Zirkus, rot, lachen, Schuhe, Luftballon, gruselig
DJ: Musik, Party, Kopfhörer, nachts, Regler, Club
Detektiv: Hut, Spuren, Rätsel, heimlich, Pfeife, Fall
Feuerwehrmann: rot, löschen, Sirene, Schlauch, Held, retten
Fotograf: Kamera, lächeln, Hochzeit, Linse, Bild, Studio
Friseurin: Haare, waschen, Spiegel, färben, reden, Föhn
Gärtner: Pflanzen, Hecke, Erde, Gießkanne, draußen, Rasen
Kellner: Tablett, Restaurant, Bestellung, freundlich, Rechnung, laufen
Koch: Küche, Messer, würzen, heiß, Restaurant, Topf
Lehrer: Schule, Noten, erklären, Kreide, Ferien, korrigieren
Mechaniker: Werkstatt, Auto, schrauben, schmutzig, Reifen, reparieren
Pilot: fliegen, Cockpit, Uniform, Urlaub, oben, Funk
Polizist: Blaulicht, Streife, Strafzettel, Dienst, Handschellen, Gesetz
Postbote: Briefe, gelb, Paket, Hund, Fahrrad, morgens
Programmierer: Code, Kaffee, Fehler, Tastatur, sitzen, Nacht
Richter: Gericht, Urteil, Robe, gerecht, streng, Gesetz
Schauspieler: Film, Rolle, Text, berühmt, Applaus, verkleiden
Taucher: Wasser, tief, Fische, Flossen, Luft, Riff
Tierarzt: Hund, Spritze, Katze, helfen, Pfote, Wartezimmer
Zauberer: Kaninchen, Trick, Stab, verschwinden, Bühne, Karten`,
  essen: `
Apfel: Obst, knackig, rot, Kern, gesund, Saft
Banane: gelb, Affe, Schale, Obst, weich, tropisch
Bier: Bayern, Hopfen, Feierabend, Flasche, kalt, Kneipe
Brezel: Salz, Bayern, Teig, Butter, Bäcker, braun
Burger: Käse, Pommes, Fleisch, Amerika, saftig, Salat
Currywurst: scharf, Imbiss, Pommes, rot, Berlin, Soße
Döner: Fladenbrot, scharf, Berlin, Fleisch, nachts, Soße
Ei: Huhn, oval, zerbrechlich, kochen, Schale, Ostern
Eis: Sommer, kalt, Kugel, schmelzen, süß, lecken
Erdbeere: rot, Marmelade, süß, Kerne, pflücken, Kuchen
Honig: Biene, süß, gelb, Glas, Brot, Tee
Kaffee: morgens, wach, Tasse, schwarz, heiß, Milch
Kartoffelsalat: Mayo, Schüssel, Würstchen, Oma, Party, kalt
Käsefondue: Topf, Schweiz, dippen, Brot, warm, Winter
Lebkuchen: Weihnachten, Gewürz, Nürnberg, Herz, braun, süß
Müsli: Milch, morgens, Haferflocken, gesund, Rosinen, knusprig
Pfannkuchen: Pfanne, Apfelmus, wenden, süß, Teig, rund
Pizza: rund, Italien, Käse, bestellen, Karton, Stück
Pommes: Ketchup, salzig, Kartoffel, Freibad, gelb, frittiert
Popcorn: Mais, salzig, Film, knallen, Eimer, süß
Schnitzel: Wien, Zitrone, flach, Pommes, Fleisch, braten
Schokolade: süß, braun, Kakao, schmelzen, naschen, Stück
Sekt: Korken, Silvester, prickeln, Glas, Feier, Orange
Spaghetti: Italien, Tomate, drehen, Gabel, kochen, Soße
Sushi: Fisch, Japan, Reis, roh, rollen, scharf
Taco: Mexiko, scharf, Mais, Füllung, Schale, bröseln
Tee: heiß, Tasse, Kräuter, England, krank, ziehen
Zitrone: gelb, Saft, Obst, Gesicht, frisch, Tequila`,
  fantasie: `
Alien: grün, Weltall, fremd, Planet, landen, Film
Cowboy: Hut, Westen, Lasso, Stiefel, reiten, Duell
Dinosaurier: groß, Museum, Knochen, uralt, Zähne, Ei
Drache: fliegen, Ritter, Schuppen, Höhle, grün, Schatz
Einhorn: weiß, Regenbogen, Glitzer, Pferd, Mädchen, selten
Fee: Wunsch, klein, Zauberstab, Glitzer, fliegen, Märchen
Geist: weiß, spuken, Schloss, unsichtbar, nachts, buh
Hexe: Warze, Katze, Kessel, zaubern, Wald, fliegen
Meerjungfrau: Wasser, singen, Muschel, Flosse, Haare, Prinz
Mumie: Ägypten, Pyramide, alt, eingewickelt, Pharao, Fluch
Ninja: schwarz, Japan, Schwert, schleichen, Maske, schnell
Osterhase: Ei, Garten, Frühling, verstecken, Schokolade, Ohren
Pirat: Schiff, Augenklappe, Papagei, Meer, Säbel, Rum
Prinzessin: Schloss, Kleid, rosa, König, Märchen, Frosch
Riese: Stampfen, stark, Märchen, hoch, Bohne, laut
Ritter: Schwert, Burg, Pferd, Mittelalter, Turnier, Helm
Roboter: Technik, piepen, Zukunft, Strom, steif, Fabrik
Superheld: fliegen, retten, stark, Maske, Comic, geheim
Vampir: Zähne, Fledermaus, Knoblauch, Nacht, blass, Sarg
Weihnachtsmann: Bart, rot, Geschenke, Schlitten, Sack, Kamin
Werwolf: heulen, Fell, Nacht, Krallen, Wald, verwandeln
Zeitmaschine: reisen, Vergangenheit, Film, Knopf, Physik, Dinosaurier
Zombie: untot, langsam, beißen, Friedhof, stöhnen, Apokalypse
Zwerg: klein, Mütze, sieben, Garten, Schaufel, Höhle`,
  feiern: `
Abschlussball: tanzen, Kleid, Schule, Foto, Eltern, letzte
Escape Room: eingesperrt, Team, Uhr, Schlüssel, knobeln, Hinweis
Festival: Zelt, Musik, Matsch, Bühne, draußen, Sommer
Feuerwerk: bunt, Himmel, laut, Silvester, Rakete, Hund
Flohmarkt: alt, billig, Decke, stöbern, früh, Schnäppchen
Geburtstag: Torte, Geschenk, älter, singen, jährlich, Überraschung
Grillparty: Würstchen, Garten, Sommer, Rauch, Salat, Nachbarn
Halloween: Kürbis, Süßes, gruselig, Oktober, verkleiden, klingeln
Hochzeit: weiß, Kirche, Torte, Kuss, weinen, tanzen
Junggesellenabschied: T-Shirt, Freunde, Kneipe, letzte, Bauchladen, betrunken
Karneval: Köln, verkleiden, Umzug, Musik, Februar, Clown
Kindergeburtstag: Kuchen, laut, Spiele, Luftballon, Tüte, Schokolade
Konzert: Band, laut, Bühne, Tickets, singen, Menge
Oktoberfest: München, Zelt, Lederhose, Brezel, Bier, Dirndl
Ostern: Eier, Hase, Frühling, Garten, bunt, Schokolade
Picknick: Wiese, Korb, Ameisen, Park, Sonne, Brot
Schneeballschlacht: kalt, Winter, Handschuhe, Kinder, nass, lachen
Silvester: Raketen, Vorsätze, Sekt, Countdown, Raclette, laut
Spieleabend: Freunde, Karten, gewinnen, Tisch, Streit, Snacks
Urlaub: Koffer, Strand, Hotel, frei, Sonne, Foto
Valentinstag: Rose, Liebe, Februar, Schokolade, Paar, rot
Weihnachten: Geschenke, Familie, Kerzen, Dezember, Plätzchen, Lieder
Wellness: entspannen, Massage, Bademantel, Gurke, ruhig, Öl
Zirkus: Clown, Zelt, Akrobat, Popcorn, Löwe, Direktor`,
  natur: `
Berg: hoch, wandern, Schnee, Aussicht, Alpen, steil
Eiche: Baum, alt, Eichhörnchen, Holz, Wald, stark
Erdbeben: Skala, Risse, Boden, gefährlich, Japan, zittern
Gewitter: Blitz, Regen, laut, Himmel, Angst, dunkel
Gletscher: Eis, schmelzen, Berge, kalt, blau, uralt
Hagel: Auto, Dellen, Eis, Himmel, Sturm, klopfen
Höhle: dunkel, Fledermaus, Stein, feucht, Bär, Echo
Kaktus: stachelig, Wüste, grün, trocken, Fensterbank, Mexiko
Lagerfeuer: Gitarre, Holz, warm, Marshmallow, Abend, Funken
Meer: Wellen, blau, Strand, tief, Fische, Horizont
Mond: Nacht, rund, Krater, Himmel, Werwolf, hell
Nebel: grau, morgens, Auto, Herbst, feucht, gruselig
Pfütze: Regen, springen, nass, Kinder, Straße, spiegeln
Polarlicht: grün, Himmel, Nacht, kalt, tanzen, selten
Regenbogen: bunt, Regen, Sonne, Gold, Himmel, sieben
Rose: rot, Liebe, Vase, Duft, Blume, stechen
Schnee: kalt, Winter, Schlitten, Flocken, schmelzen, leise
Sonne: gelb, warm, Himmel, Sommer, Brille, hell
Sonnenblume: gelb, groß, Feld, drehen, Öl, Sommer
Sternschnuppe: Nacht, Himmel, schnell, August, leuchten, Glück
Tornado: Sturm, Amerika, Trichter, zerstören, drehen, Kuh
Vulkan: heiß, ausbrechen, Berg, Asche, Island, rot
Wald: Bäume, grün, spazieren, Reh, dunkel, Moos
Wasserfall: hoch, nass, Fluss, Foto, laut, stürzen`,
  orte: `
Bahnhof: Zug, warten, Durchsage, Koffer, Uhr, Verspätung
Baustelle: laut, Kran, Absperrung, Bagger, gelb, Stau
Bibliothek: Bücher, Regal, lesen, ausleihen, Studium, flüstern
Burg: Ritter, alt, Turm, Zugbrücke, Mittelalter, Hügel
Bäckerei: Brötchen, Duft, Schlange, Teig, Kuchen, Theke
Campingplatz: Wohnwagen, Natur, Schlafsack, Holland, Duschmarke, Heringe
Disco: tanzen, Kugel, laut, nachts, Türsteher, Licht
Fitnessstudio: Hanteln, Januar, Muskeln, Laufband, Vertrag, pumpen
Flughafen: Gate, Urlaub, Kontrolle, warten, fliegen, Pass
Freizeitpark: Achterbahn, Zuckerwatte, schreien, Kinder, Ticket, schwindelig
Friseur: Haare, Schere, Termin, waschen, Föhn, Zeitschrift
Gefängnis: Zelle, Wärter, Strafe, ausbrechen, streng, gestreift
Insel: Palme, einsam, Meer, Fähre, Urlaub, Robinson
Kino: Popcorn, Film, Leinwand, Sessel, Date, Werbung
Kirche: Turm, Sonntag, beten, Hochzeit, still, Orgel
Krankenhaus: Bett, Ärzte, Notfall, steril, Besuch, Gips
Museum: Bilder, still, Führung, Kunst, Eintritt, Ausflug
Schule: lernen, Klingel, Tafel, Ferien, Freunde, Noten
Schwimmbad: Rutsche, nass, Bademeister, Pommes, springen, Sommer
Strand: Sand, Meer, Sonne, Muschel, liegen, Urlaub
Supermarkt: einkaufen, Wagen, Regal, Milch, Schlange, Pfand
Tankstelle: Benzin, teuer, Auto, nachts, Autobahn, Snacks
Weihnachtsmarkt: Dezember, kalt, Lichter, Buden, Mandeln, Tasse
Wüste: Sand, Kamel, heiß, Kaktus, trocken, Oase
Zahnarzt: Angst, Mund, Stuhl, Loch, Karies, weit
Zoo: Tiere, Affe, füttern, Eintritt, Familie, Elefant`,
  sport: `
Angeln: Fisch, See, Haken, warten, Wurm, ruhig
Basketball: hoch, orange, werfen, dribbeln, Amerika, groß
Bowling: Kugel, Strike, Schuhe, rollen, Bahn, zehn
Boxen: Ring, schlagen, Runde, Gong, blau, k.o.
Darts: Pfeile, Kneipe, Mitte, werfen, England, 180
Eishockey: kalt, Schläger, Schlittschuhe, schnell, Kanada, Zähne
Fahrradfahren: Helm, treten, Sattel, draußen, Klingel, Balance
Fußball: Rasen, Elf, Schiedsrichter, Stadion, rund, Fans
Golf: Rasen, teuer, Schläger, grün, ruhig, Ball
Joggen: laufen, morgens, Park, schwitzen, Atem, Runde
Karaoke: singen, peinlich, Bar, Text, Japan, laut
Klettern: hoch, Wand, Fels, Griff, sichern, schwindelfrei
Minigolf: Ball, Bahn, Schläger, Sommer, Familie, klein
Puzzeln: Tisch, Geduld, Rand, Bild, tausend, ruhig
Reiten: Pferd, Stall, Helm, Galopp, springen, Mädchen
Schach: schwarz, denken, Brett, matt, Uhr, Figuren
Schwimmen: Wasser, Badehose, nass, tauchen, Brust, Seepferdchen
Skifahren: Schnee, Berg, Winter, Lift, kalt, Schwung
Stricken: Oma, Nadeln, Schal, Masche, warm, Pullover
Surfen: Brett, Meer, Hawaii, Balance, Neopren, nass
Tanzen: Musik, Disco, drehen, Paar, Füße, Hochzeit
Tennis: gelb, Schläger, Aufschlag, weiß, Satz, Ball
Tischtennis: klein, China, Schläger, Keller, schnell, Ball
Yoga: atmen, dehnen, ruhig, Hund, biegsam, Indien
Zocken: Bildschirm, nachts, Level, Konsole, online, Snacks`,
  technik: `
Batterie: Strom, leer, Fernbedienung, laden, klein, wechseln
Drohne: fliegen, filmen, surren, Himmel, Akku, steuern
Drucker: Papier, Tinte, Büro, nervig, schwarz, Patrone
Emoji: gelb, Chat, lachen, Herz, Handy, klein
Fernseher: Wohnzimmer, Sofa, abends, flach, Film, Fernbedienung
Glühbirne: Licht, Idee, hell, Decke, heiß, drehen
Kamera: Foto, Blitz, lächeln, Urlaub, Bild, scharf
Kopfhörer: Musik, leise, kabellos, Bahn, Bass, allein
Ladekabel: leer, Steckdose, verlieren, kurz, Strom, Handy
Laptop: Arbeit, tragbar, Bildschirm, Tastatur, Café, Akku
Lautsprecher: laut, Bass, Party, Box, Nachbarn, Ton
Mikrofon: singen, Bühne, laut, Podcast, Ton, halten
Navigationsgerät: Auto, abbiegen, Stau, Karte, sprechen, Umweg
Passwort: vergessen, Sterne, Konto, sicher, 1234, merken
Selfie: Foto, Handy, lächeln, Spiegel, Urlaub, Filter
Smartphone: Hosentasche, tippen, App, Display, immer, klingeln
Smartwatch: Schritte, Puls, Zeit, Sport, klein, Armband
Spielkonsole: Controller, Fernseher, zocken, Abend, Freunde, Level
Staubsaugerroboter: rund, putzen, alleine, Teppich, Katze, laden
Taschenrechner: Mathe, plus, Tasten, Schule, klein, Ergebnis
Tastatur: Buchstaben, Computer, Finger, Enter, klackern, Krümel
Ventilator: Sommer, drehen, kühl, surren, heiß, Luft
Virtuelle Realität: Spiel, Kopf, unecht, schwindelig, Zukunft, Controller
WLAN: Internet, langsam, unsichtbar, Router, Café, Empfang`,
  tiere: `
Adler: fliegen, Schnabel, Wappen, Beute, Augen, Federn
Biene: Honig, gelb, stechen, fleißig, summen, Stock
Delfin: Meer, springen, grau, Show, schwimmen, freundlich
Elefant: groß, Rüssel, Afrika, Ohren, schwer, Zoo
Eule: Wald, Augen, weise, fliegen, Mäuse, drehen
Faultier: langsam, Baum, schlafen, Dschungel, Krallen, gemütlich
Fledermaus: Nacht, Vampir, fliegen, kopfüber, dunkel, Flügel
Frosch: grün, quaken, springen, Prinz, nass, Zunge
Giraffe: Hals, Afrika, Flecken, Blätter, lang, Zoo
Hai: Meer, Zähne, gefährlich, Film, grau, Surfer
Hamster: klein, Käfig, Backen, laufen, nachts, Körner
Hund: bellen, Leine, treu, Knochen, Pfote, Freund
Igel: Stacheln, Garten, klein, Laub, Winterschlaf, rollen
Katze: Maus, Pfote, eigensinnig, Milch, kratzen, Sofa
Krokodil: Fluss, grün, gefährlich, Leder, Maul, Nil
Kuh: Milch, Euter, Gras, Bauer, Flecken, Glocke
Känguru: Australien, hüpfen, boxen, Schwanz, Baby, weit
Löwe: König, brüllen, Afrika, Rudel, gelb, Zoo
Papagei: sprechen, fliegen, Pirat, Käfig, Federn, Dschungel
Pferd: reiten, Galopp, Hufe, Heu, Sattel, groß
Pinguin: schwarz, watscheln, kalt, Frack, Fisch, Südpol
Schlange: Gift, zischen, lang, züngeln, Gras, kriechen
Schnecke: Haus, Schleim, Salat, Regen, Garten, kriechen
Schwein: rosa, grunzen, Bauernhof, Glück, Schwanz, dick
Spinne: acht, Ecke, Angst, Beine, Faden, Keller
Zebra: gestreift, Afrika, schwarz, Pferd, Herde, Straße`,
  verkehr: `
Ampel: rot, Kreuzung, grün, stehen, Licht, Straße
Auto: fahren, Reifen, Motor, Straße, Garage, Benzin
E-Scooter: Stadt, App, Gehweg, schnell, stehen, Akku
Fahrrad: Sattel, treten, Helm, Kette, Reifen, Stadt
Flugzeug: Himmel, Pilot, Urlaub, Wolken, laut, Fenster
Heißluftballon: Himmel, Feuer, leise, bunt, langsam, Aussicht
Hubschrauber: laut, landen, Rettung, drehen, Himmel, schweben
Kanu: Fluss, nass, wackeln, zu zweit, See, kippen
Kinderwagen: Baby, Eltern, Räder, schlafen, Park, Treppe
Koffer: Urlaub, schwer, Rollen, Flughafen, Hotel, voll
Kreuzfahrt: Meer, Schiff, Kabine, Rentner, Hafen, Deck
Motorrad: laut, Leder, schnell, zwei, Kurven, Sommer
Navi: Auto, Stimme, Karte, Stau, Umweg, Ziel
Rakete: Weltall, Start, Astronaut, schnell, Feuer, Mond
Reisepass: Foto, Grenze, Flughafen, rot, Ausweis, Urlaub
Schiff: Meer, Kapitän, Hafen, Wellen, groß, sinken
Seilbahn: Berg, hoch, Ski, Aussicht, hängen, Alpen
Skateboard: Brett, Tricks, Halfpipe, fallen, Jugend, vier
Stau: warten, Ferien, stehen, nervig, hupen, Baustelle
Taxi: gelb, teuer, Fahrer, nachts, winken, Rückbank
Traktor: Bauer, langsam, groß, Land, Reifen, grün
U-Bahn: Stadt, voll, unten, Türen, schnell, Station
Wohnmobil: Urlaub, Camping, groß, schlafen, Küche, Freiheit
Zug: Schienen, Ticket, Fenster, warten, schnell, Schaffner`,
};

/** Wort → Hinweise */
export const CLUES = new Map<string, string[]>();
/** Wort → Kategorie */
export const CATEGORY = new Map<string, string>();
for (const [category, list] of Object.entries(LISTS)) {
  for (const line of list.trim().split('\n')) {
    const at = line.indexOf(':');
    const word = line.slice(0, at);
    CLUES.set(
      word,
      line
        .slice(at + 1)
        .split(',')
        .map((clue) => clue.trim()),
    );
    CATEGORY.set(word, category);
  }
}

/** Passt irgendwie immer: für Imposter ohne Idee und unbekannte Wörter */
export const VAGUE: Record<string, string[]> = {
  '': [
    'kennt jeder',
    'praktisch',
    'manchmal',
    'beliebt',
    'schon gesehen',
    'interessant',
    'klassisch',
    'typisch',
  ],
  alltag: ['zu Hause', 'täglich', 'praktisch', 'benutzen', 'Wohnung'],
  berufe: ['Arbeit', 'Ausbildung', 'wichtig', 'Uniform', 'früh'],
  essen: ['lecker', 'Küche', 'Hunger', 'Teller', 'satt'],
  fantasie: ['Märchen', 'Kostüm', 'Film', 'erfunden', 'Kinder'],
  feiern: ['Freunde', 'Stimmung', 'Musik', 'Kalender', 'Spaß'],
  natur: ['draußen', 'schön', 'Wetter', 'Foto', 'spazieren'],
  orte: ['Besuch', 'Eingang', 'Leute', 'hingehen', 'Ausflug'],
  sport: ['Hobby', 'Übung', 'gewinnen', 'Verein', 'Training'],
  technik: ['Strom', 'modern', 'kaputt', 'Akku', 'teuer'],
  tiere: ['Natur', 'füttern', 'niedlich', 'Zoo', 'wild'],
  verkehr: ['unterwegs', 'fahren', 'schnell', 'Reise', 'Ticket'],
};
