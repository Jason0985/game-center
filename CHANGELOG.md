# Releases

Übersicht über die Versionen von Game Center. Die Versionsnummer steht in den
Einstellungen der App ganz unten.

## Versionsschema

Ab 6.0 gilt **Major.Minor.Patch**:

| Art       | Wann                                              | Beispiel      | Befehl                  |
| --------- | ------------------------------------------------- | ------------- | ----------------------- |
| **Patch** | Bugfix, kleine Korrektur, Text, Feinschliff       | 6.0.0 → 6.0.1 | `npm run ship -- patch` |
| **Minor** | neue Funktion, neues Spiel, neues Werkzeug        | 6.0.1 → 6.1.0 | `npm run ship -- minor` |
| **Major** | großes Release mit vielen Umstellungen auf einmal | 6.1.0 → 7.0.0 | `npm run ship -- major` |

`npm run ship` ohne Angabe ist ein Minor-Release. Nur Dokumentation (README,
CHANGELOG, CLAUDE.md) braucht kein Release. Die App zeigt die Version als „6.0“ bzw. bei
Bugfixes als „6.0.1“.

„Was ist neu“ in der App fasst alle Patches einer Minor-Version zusammen. Dafür steht unter der
Minor-Version ein Block mit `> - …`: das Wichtigste aus allen ihren Patches auf dem letzten Stand.
Bei jedem Patch-Release dort anpassen; ab dem ersten Patch ist er Pflicht (ein Test prüft das).

Bis 5.78 hat jedes Deploy die Minor-Version erhöht, auch reine Bugfixes – deshalb die
hohen 5er-Nummern.

## 6.30.2 – 2. Januar 2027

- Lobby und Spieltisch: Ist die Verbindung kurz weg, zum Beispiel weil das Handy gesperrt war, lädt
  die App von selbst nach. Erst wenn es dann immer noch nicht geht, kommt einmal eine Meldung.
- Lobby: Ist deine Anmeldung abgelaufen, sagt dir die App das und bringt dich zur
  Multiplayer-Seite. Vorher stand dort nur, dass dir die Berechtigung fehlt.

## 6.30.1 – 1. Januar 2027

- Durak, Schieben: Die App erkennt jetzt selbst, ob deine Karte schlägt oder schiebt, egal ob du sie
  auf oder neben die Angriffskarte legst. Nur ein Trumpf mit gleichem Wert kann beides: darauf
  schlägt er, daneben schiebt er. Beim Ziehen steht „Schieben“ an der Karte.
- Durak, Legen: Es reicht, die Karte ein Stück über deine Hand zu ziehen. Auch kurz nach einem Zug
  geht keine Karte mehr verloren.
- Durak, Sortierung: Sie bleibt, wie du sie eingestellt hast, und gezogene Karten kommen gleich an
  die richtige Stelle. Selbst sortieren kannst du mit „Eigene Reihenfolge“ im Menü ⋮.
- Durak, viele Karten: Sie liegen jetzt in zwei oder drei Reihen. Du siehst alle auf einmal und
  musst nicht mehr wischen.

## 6.30 – 1. Januar 2027

> - Bots: In deiner Lobby über „Hinzufügen“ → „Bots“ spielst du alle 13 Online-Spiele auch allein
>   oder füllst eine Runde auf, in drei Stärken.
> - Bots sehen nur ihre eigenen Karten, und Runden allein gegen sie zählen nicht für die Statistik.
> - Durak: Schlagen und Schieben klappen zuverlässig, die Sortierung bleibt, und viele Handkarten
>   liegen übersichtlich in Reihen.
> - Ist die Verbindung kurz weg, laden Lobby und Spieltisch von selbst nach.

- Neu: Bots! Tippe in deiner Lobby auf „Hinzufügen“ und dann auf „Bots“. So kannst du alle 13
  Online-Spiele auch allein spielen oder eine Runde auffüllen.
- Drei Stärken: Leicht macht noch Fehler, Mittel spielt solide mit, Schwer plant und zählt mit. Du
  kannst mehrere Bots mischen und ihre Stärke in der Lobby jederzeit ändern.
- Am Tisch erkennst du sie am Robotergesicht, die Farbe zeigt die Stärke. Auf deine Reaktionen
  antworten sie manchmal.
- Fair: Bots sehen nur ihre eigenen Karten. Runden allein gegen Bots zählen nicht für die Statistik.
- Will ein Freund in eine volle Lobby, macht ein Bot für ihn Platz.
- Datenbank: Bots (`profiles.bot_level`, `add_lobby_bots`, `bot_view`, `bot_act`) und die Edge
  Function `bot-move`.

## 6.29.3 – 28. Dezember 2026

- Neue Vorschaubilder beim Installieren der App: Lobby, Uno, Roulette, Kniffel und mehr.
- Datenschutzerklärung ergänzt: Routen-Check, und das Auslesen der Rennergebnisse läuft über
  Google.
- „So funktioniert's“ erklärt jetzt auch Chips und Wizard.

## 6.29.2 – 27. Dezember 2026

- Vorbereitet: Eine kurze Sicherheitsprüfung hält bald automatische Anmeldungen und
  Massen-Mails ab. Sie läuft meist unsichtbar im Hintergrund.
- Datenschutzerklärung ergänzt (Sicherheitsprüfung von Cloudflare).

## 6.29.1 – 27. Dezember 2026

- Schneller am Tisch: Die Lobby lädt nur noch das Spiel, das ihr gerade spielt, statt alle 13.
- Klappt das Laden eines Spiels mal nicht, bekommst du einen Knopf „Neu laden“.
- Besserer Schutz vor Missbrauch: Niemand kann dich mehr mit Anfragen und Einladungen überhäufen.
- Unter der Haube: aktuelle Bausteine, aufgeräumter Code und strengere Sicherheitsregeln.
- Datenbank: Grenzen je Konto (`_rate_limit`), fehlende Indizes, tägliches Aufräumen; Edge
  Functions `route-traffic`, `train-connections` und `change-email` mit Tagesgrenzen.

## 6.29 – 27. Dezember 2026

> - Nach dem Registrieren bestätigst du deine E-Mail per Link; eine vertippte Adresse lässt sich
>   gleich korrigieren.
> - Deine E-Mail-Adresse und ob sie bestätigt ist, stehen in den Einstellungen unter „Konto“.
> - Die Lobby lädt schneller, und die App ist besser vor Missbrauch geschützt.

- E-Mail bestätigen: Nach dem Registrieren bist du sofort angemeldet und bekommst einen Link per
  E-Mail. Bis du ihn öffnest, erinnert dich dein Profil daran.
- Vertippt? Die Adresse lässt sich beim Bestätigen gleich korrigieren. So kommt auch der Link für
  ein neues Passwort sicher an.
- In den Einstellungen unter „Konto“ siehst du deine E-Mail-Adresse und ob sie bestätigt ist.
- Datenbank: `email_confirmations`, `my_email_status()` und die Edge Function `change-email`.

## 6.28.5 – 27. Dezember 2026

- Impressum und Datenschutz: Kontakt-E-Mail ergänzt, Platzhalter entfernt.

## 6.28.4 – 27. Dezember 2026

- „Passwort vergessen?“ geht jetzt: Du bekommst einen Link per E-Mail und setzt damit ein neues
  Passwort.

## 6.28.3 – 26. Dezember 2026

- Profil: schlichter, mit breiten Zeilen statt Kacheln. Statistik, Chip-Rangliste und Einstellungen
  stehen untereinander, deine Freunde und offene Anfragen gleich darunter.

## 6.28.2 – 26. Dezember 2026

- Durak: Nimmt jemand auf, steht bei allen, die noch dran sind, groß und gelb auf dem Tisch, was zu
  tun ist: noch eine Karte nachlegen oder den Angriff beenden. Der Knopf dazu wird auch gelb.

## 6.28.1 – 26. Dezember 2026

- Kacheln und Knöpfe leuchten nicht mehr nach unten. Die Farben und Farbverläufe bleiben.

## 6.28 – 26. Dezember 2026

> - Profil aufgeräumt: deine wichtigsten Zahlen, darunter Statistik, Chip-Rangliste und
>   Einstellungen, dann deine Freunde mit offenen Anfragen.
> - „Freund entfernen“ steht jetzt im Direktvergleich, wenn du einen Freund antippst.
> - Abmelden, Konto löschen und Rechtliches findest du in den Einstellungen.
> - „Passwort vergessen?“ geht jetzt, mit einem Link per E-Mail.
> - Kacheln und Knöpfe wirken ruhiger, ohne farbiges Leuchten.
> - Durak sagt deutlich, wenn du beim Aufnehmen noch nachlegen oder den Angriff beenden musst.

- Profil neu: Oben steht deine Spielerkarte mit Spieleabenden, Siegen und Siegquote, darunter
  vier Kacheln für Freunde, Rangliste, Statistik und Einstellungen.
- Freunde haben eine eigene Seite. Offene Anfragen siehst du schon auf der Kachel. „Freund
  entfernen“ steht jetzt im Direktvergleich.
- Abmelden, Konto löschen und Rechtliches findest du in den Einstellungen.

## 6.27 – 26. Dezember 2026

- Neues Spiel für zwei: Schiffe versenken. Schiffe durch Ziehen aufstellen und durch Antippen
  drehen, dann abwechselnd schießen. Wer trifft, darf nochmal.
- Neues Werkzeug „Erinnerungen“ in der Sammlung: Schreib dir selbst eine Push-Nachricht und stell
  ein, wann sie auf dein Handy kommt.
- Ankunftsplaner: Ein Schalter unter dem Zeitplan schickt dir eine Push-Nachricht, wenn du
  losmusst – mit Auto, Zug und zur Uni.
- Datenbank: Tabellen und Funktionen für Erinnerungen und Schiffe versenken, minütlicher Cron-Job.

## 6.26.1 – 26. Dezember 2026

- Handy quer: Am Ende einer Runde stehen Ergebnis und Knöpfe links, die Rangliste rechts. „Nächste
  Runde“ ist sofort zu sehen, ohne Scrollen.
- Imposter: „Neue Runde“ steht jetzt direkt unter dem Ergebnis.

## 6.26 – 26. Dezember 2026

> - Handy quer: Uno, Skip-Bo, Durak, Flip 7, Nimm 6 und Skyjo haben ein eigenes Querformat, auch
>   am Ende einer Runde. Alles Wichtige ist ohne Scrollen zu sehen.
> - Roulette am PC und iPad: größeres Tableau, der Kessel erscheint nur noch beim Drehen.
> - Uno, Skyjo, Skip-Bo, Nimm 6 und Kniffel: Karten, Schilder und Zahlen sind nicht mehr
>   abgeschnitten oder verdeckt.
> - Rennergebnisse: Fahrer lassen sich aufklappen, Zeitstrafen prüfen und ändern.

- Handy quer: Uno, Skip-Bo, Durak, Flip 7, Nimm 6 und Skyjo haben jetzt ein eigenes Querformat.
  Der Tisch nutzt den ganzen Bildschirm, und alle Karten sind ohne Scrollen zu sehen.
- In allen Spielen ist die Navigation unten im Querformat am Handy ausgeblendet. Zurück geht es
  über den Pfeil oben links.
- Roulette am PC und iPad: Der kleine Kessel ist weg, er erscheint nur noch groß beim Drehen. Das
  Tableau ist dafür größer.
- Uno am Handy: Die erste Karte ist nicht mehr abgeschnitten.
- Skyjo am iPad und PC: Der Platz ganz oben verschwindet nicht mehr hinter der Kopfzeile.
- Skip-Bo am PC: Zu fünft und sechst liegen die Karten in der Mitte nicht mehr auf denen der
  Mitspieler. Bei Nimm 6 zu siebt und acht sind die Schilder oben schmaler.
- Kniffel: Die Zahlen zum Eintragen sind nicht mehr angeschnitten.
- Lange Spielnamen rutschen am Handy nicht mehr aus der Kopfzeile.
- Rennergebnisse: Jeder Fahrer ist eine kurze Zeile, ein Tipp klappt die Felder auf. Zeitstrafen
  lassen sich jetzt prüfen und ändern.

## 6.25.3 – 26. Dezember 2026

- „Was ist neu“ ist übersichtlicher: Oben steht jede größere Version nur einmal, zum Beispiel 6.25,
  mit einer kurzen Zusammenfassung. Die kleinen Updates dazu klappst du darunter auf.

## 6.25.2 – 26. Dezember 2026

- Alle Fenster schließen sich jetzt mit dem X oben rechts, auch die zum Eingeben und Bestätigen.
  „Abbrechen“ und „Verstanden“ sind weg, unten steht nur noch die Aktion.
- Alle Fenster haben denselben Kopf: Titel links, X rechts, beides auf einer Linie, und der Inhalt
  beginnt an derselben Kante.
- Lobby am PC neu geordnet: „Bereit“ und „Spiel starten“ liegen fest unter dem Spiel und schweben
  nicht mehr über den Karten. Beide Seiten sind gleich hoch ausgerichtet.

## 6.25.1 – 26. Dezember 2026

- Am PC ist die Navigation wieder unten, wie am Handy.
- Lobby am PC: Über dem Spiel steht jetzt auch eine Überschrift, damit beide Seiten auf gleicher
  Höhe beginnen.

## 6.25 – 26. Dezember 2026

> - Am PC und auf dem Tablet quer nutzen die Seiten die ganze Breite, mit zwei oder drei
>   Spalten.
> - Lobby am PC neu geordnet: Spiel und Spieler nebeneinander, die Knöpfe fest unter dem Spiel.
> - Alle Fenster sehen oben gleich aus und schließen sich mit dem X.
> - „Was ist neu“ fasst kleine Updates zu einer Version zusammen.

- Neu am PC und auf dem Tablet im Querformat: Die Navigation sitzt oben, und die Seiten nutzen die
  Breite. Home zeigt vier Kacheln nebeneinander, Lobby, Multiplayer, Profil, Statistik und
  Einstellungen haben zwei Spalten, Sammlung und F1-Strecken drei.
- Auch Tischtennis, F1-Strecken im Detail und Rennergebnisse nutzen den breiten Bildschirm.
- Fenster schließen sich überall gleich: mit dem X oben rechts. Nur wenn du etwas eingibst oder
  entscheidest, steht unten „Abbrechen“ neben der Aktion.

## 6.24 – 26. Dezember 2026

- Neuer Homescreen: vier große Kacheln führen zu „Online spielen“, „Am Tisch“, „Rangliste“ und
  „Werkzeuge“. Hast du eine Lobby offen, steht sie ganz oben.
- Neue Seite „Was ist neu“: alle Versionen zum Durchwischen, bis zur allerersten. Du findest sie
  unten auf Home und in den Einstellungen unter „Über“.
- „So funktioniert's“ und die Anleitung zum Installieren haben eine eigene Seite.

## 6.23.3 – 26. Dezember 2026

- Uhrzeit einstellen auf Android: Die Uhr sieht jetzt aus wie die von Android, mittig im Bild,
  mit Eintippen und „Löschen“.

## 6.23.2 – 26. Dezember 2026

- Uhrzeit einstellen auf Android: eigene Uhr, die auf jeden Bildschirm passt. In der Uhr von
  Android war „Festlegen“ rechts abgeschnitten (Ankunftsplaner, Routen-Check).
- Spielauswahl und „Spiel vorschlagen“: „Zuletzt gespielt“ steht nur noch im Reiter „Zuletzt“,
  nicht mehr doppelt unter „Alle“.
- Ranking und Endstand im Stil der übrigen Seiten; ohne beendetes Spiel erklärt der Endstand, was
  fehlt, statt leer zu sein.
- Statistik „Nach Spiel“: nur gespielte Spiele, das meistgespielte zuerst, in den Farben der
  Spielauswahl.
- Sammlung: kurze Beschreibungen, nichts ist mehr abgeschnitten.
- Überschriften stehen überall links, Schalter sind überall lila.
- Routen-Check: „Rückweg“ passt in den Schalter.
- „Neu in 6.23“ nennt den richtigen Knopf („Anfragen“). „Spielstände behalten · Bald“ ist weg.

## 6.23.1 – 26. Dezember 2026

- „Spiel vorschlagen“ zeigt Mitspielern jetzt dieselbe Spielauswahl wie dem Host, mit Suche,
  Reitern und „Zuletzt gespielt“.

## 6.23 – 26. Dezember 2026

> - Neue Spielauswahl mit Suche und Reitern, auch für „Spiel vorschlagen“. Ein Tipp erklärt das
>   Spiel, erst der Knopf unten wählt es aus.
> - Multiplayer-Ansicht aufgeräumt, „Anfragen“ fragt direkt beim Host an.
> - Uhrzeit einstellen auf Android mit einer Uhr, die auf jeden Bildschirm passt.
> - Statistik, Sammlung, Ranking und Endstand übersichtlicher und einheitlich.

- Neue Spielauswahl: Suche, Reiter nach Art und „Zuletzt gespielt“, die Spiele als Symbole.
  Ein Tipp erklärt das Spiel unten kurz, erst „… spielen“ wählt es aus.
- Spiele, für die ihr zu wenige oder zu viele seid, sind blass.
- Multiplayer-Ansicht aufgeräumt: Code in einer Zeile, die eigene Lobby steht oben statt noch
  einmal in der Liste.
- Bei offenen Lobbys fragt ein Tipp auf „Anfragen“ direkt beim Host an. Das Code-Feld je Lobby
  entfällt, das Feld oben gilt für alle.

## 6.22 – 26. Dezember 2026

- Lobby aufgeräumt: Oben steht groß das Spiel, darunter „Spiel wechseln“ und „Einstellungen“
  getrennt nebeneinander. Regeln und eigene Chips haben je eine Zeile in derselben Karte.
- „Einladen“ und der Lobby-Code stehen bei den Spielern, ein Tipp auf den Code kopiert ihn.
- Über „Spiel starten“ steht, wer noch nicht bereit ist.

## 6.21.1 – 25. Dezember 2026

- Die Chip-Rangliste steht nicht mehr in der Lobbyübersicht. Es gibt sie weiter auf Home, im
  Profil, in der Lobby und am Tisch im Menü ⋮.

## 6.21 – 25. Dezember 2026

> - Host anfragen: Bei offenen Lobbys kannst du ohne Code um Einlass bitten.
> - Die Chip-Rangliste steht nicht mehr in der Lobbyübersicht, aber weiter auf Home und im
>   Profil.

- Host anfragen: Bei offenen Lobbys kann man jetzt den Host um Einlass bitten, ohne Code. Er
  sieht die Anfrage in seiner Lobby und als Mitteilung. Lässt er dich rein, bist du gleich drin.

## 6.20 – 25. Dezember 2026

- Profilbild antippen: Eine kleine Karte zeigt, wer das ist, und fügt die Person als Freund hinzu.
  Geht in der Lobby, bei offenen Lobbys, in allen Spielen, im Chat und in der Chip-Rangliste.
- Pleite ist man erst mit 0 Chips. Einsätze gehen ab 1 Chip, dafür gibt es Chips mit 1 und 5.
- Große Beträge stehen kurz da: 12,34k, 1,25 Mio, 2 Mrd.

## 6.19 – 25. Dezember 2026

- Statistik: neuer Abschnitt „Chips“ mit Gewinnen, Verlusten und Bilanz, bester und schlechtester
  Runde, höchstem Einsatz und Kontostand, Blackjack und Roulette einzeln, Pleiten und Geschenken.
  Gezählt wird ab dieser Version; sichtbar nur für dich selbst.

## 6.18 – 25. Dezember 2026

- Chip-Rangliste: alle Spieler mit Konto, die schon einmal Blackjack oder Roulette gespielt haben,
  nach Guthaben, umschaltbar auf „Freunde“. Dein Platz steht als Kachel auf Home, im Profil und
  unter Multiplayer. Am Tisch öffnest du sie ganz oben im Menü ⋮, in der Lobby neben „Chips
  schenken“.
- In den Einstellungen kannst du dich aus der Rangliste ausblenden.
- Behoben: Im Profil ragte der Knopf „Freunde hinzufügen“ am Handy über den Rand.

## 6.17 – 25. Dezember 2026

- Blackjack hat ein eigenes Querformat fürs Handy: Der Tisch liegt links über die volle Höhe, das
  Bedienfeld rechts am Daumen. Die Navigation unten ist dabei ausgeblendet, zurück geht es über den
  Pfeil oben links.
- Behoben: Auch die unteren Mitspieler lassen sich bei Blackjack am Handy wieder antippen.

## 6.16.1 – 25. Dezember 2026

- Blackjack: „Löschen“ und „All-in“ liegen jetzt im Bedienfeld bei den Chips und sind nicht mehr
  verdeckt.
- Blackjack: Allein gespielt liegt der Einsatz auf Laptop, iPad quer und kleinen Handys neben den
  Karten statt hinter Namensschild oder Bedienfeld. „Verdoppeln“ passt am Laptop in seinen Knopf.
- Behoben: Nach einem Update konnten neue Symbole als Text erscheinen, z. B. „INFO“ bei der
  Rennbahn. Die Icon-Schriften bekommen jetzt mit jeder Änderung einen neuen Dateinamen.

## 6.16 – 25. Dezember 2026

> - Chips schenken und um Chips bitten, bei Freunden und Leuten in deiner Lobby.
> - Blackjack: Knöpfe und Einsatz sind nicht mehr verdeckt.

- Chips schenken und um Chips bitten: an Freunde und an Leute in deiner Lobby. Zu finden in der
  Lobby, im Menü ⋮ am Tisch, im Direktvergleich mit Freunden und im Fenster beim Bankrott. Eine
  Bitte kommt als Mitteilung an und lässt sich dort mit „Schenken“ erfüllen.
- Mindestens 10 Chips bleiben immer bei dir, Gäste können nicht mitmachen. Geschenkte Chips zählen
  am Tisch nicht als Gewinn.

## 6.15 – 25. Dezember 2026

- Roulette: Neben dem Tableau liegt jetzt die Rennbahn. Eine Zahl mit ihren zwei Nachbarn links und
  rechts im Kessel, 0-Spiel, Serie 0/2/3, Orphelins und Serie 5/8 setzt du mit einem Tipp.
  Gedrückt halten zeigt vorher, was gesetzt wird; das Info-Symbol darunter erklärt alles. Der
  Knopf „Rennbahn“ oben klappt sie ein und aus.
- Roulette: Neuer Einsatz auf drei Zahlen an der Null (0/1/2 und 0/2/3), zahlt 11:1.
- Beim Antippen von Chips und anderen Knöpfen blitzt am Handy kein blaues Rechteck mehr auf.

## 6.14.5 – 25. Dezember 2026

- Lobby wechseln: Wer schon in einer Lobby ist und eine Einladung annimmt, einen Link öffnet oder
  per Code beitritt, wird gefragt und wechselt dann direkt. Bisher ging das gar nicht.

## 6.14.4 – 25. Dezember 2026

- Blackjack und Roulette: Die Chips passen sich deinem Guthaben an. Mit 100.000 setzt du z. B. mit
  Chips von 1.000 bis 100.000 (Blackjack bis 50.000), mit wenig Guthaben wie bisher ab 10.
- Bankrott: Die 500 neuen Chips gibt es jetzt immer um 0 Uhr (deutsche Zeit) statt nach 30 Minuten.
- Chipwerte lassen sich selbst einstellen (Regler ganz rechts), je Spiel am Gerät gemerkt.
  „Automatisch“ stellt sie zurück.
- Roulette: Sehr hohe Gewinne (ab rund 60 Millionen Einsatz) führen nicht mehr zu einem Fehler.

## 6.14.3 – 25. Dezember 2026

- Blackjack und Roulette: Wer pleite ist (unter 10 Chips), bekommt die 500 neuen Chips erst nach
  30 Minuten statt sofort. Bis dahin setzt man aus, die anderen spielen ohne Warten weiter.
- Neues Fenster beim Bankrott: erklärt kurz, wann es neue Chips gibt, mit Countdown und dem Weg
  zurück in die Lobby. Von dort geht es jederzeit wieder ins laufende Spiel.

## 6.14.2 – 25. Dezember 2026

- Spiel wählen: Die Regeln klappen jetzt direkt beim jeweiligen Spiel auf (Pfeil rechts), auch
  ohne es auszuwählen. Der Block „Kurzregeln“ ganz unten in der Liste ist weg.
- Alle Bottom-Sheets: Kein Scrollen nach rechts mehr, am PC ist der untere Scrollbalken weg.

## 6.14.1 – 24. Dezember 2026

- Roulette: Der ganze Tisch passt ohne Scrollen auf den Bildschirm, das Tableau nutzt die freie
  Höhe. Der leere Platz unter den Chips ist weg.
- Roulette: „Ungerade“ ragt nicht mehr aus seinem Feld. Hinweise beim Setzen verschieben nichts
  mehr, und im Querformat stehen die Chips neben dem Tableau.
- Roulette am Handy: Der Kessel erscheint nur noch beim Drehen groß in der Mitte. Oben ist dafür
  Platz für alle Mitspieler; wer bereit ist, bekommt einen grünen Haken.

## 6.14.0 – 24. Dezember 2026

> - Neues Spiel: Roulette für 1 bis 8 Spieler.
> - Chips im Konto: Gewinne und Verluste aus Blackjack und Roulette bleiben erhalten.
> - Einsätze wachsen mit deinem Guthaben, die Chipwerte kannst du selbst einstellen.
> - Wer pleite ist, bekommt um 0 Uhr 500 neue Chips.
> - Lobby wechseln geht jetzt direkt, die App fragt vorher nach.

- **Roulette** im Multiplayer (1–8 Spieler, europäisch mit einer Null).
  - Alle setzen gleichzeitig auf dem Tableau: Plein, Cheval, Transversale, Carré,
    Sechserreihe, Dutzend, Kolonne und die einfachen Chancen. Linien und Kreuzungen tippt man
    direkt an.
  - Gedreht wird erst, wenn alle „Bereit“ getippt haben, ohne Zeitlimit. Mit „Ändern“ kommt
    man vorher zurück.
  - Animierter Kessel: Die Kugel läuft gegen den Kessel, verliert Höhe, prallt ab und fällt
    ins Fach. Danach erscheinen Zahl, Gewinn und hervorgehobene Gewinnfelder.
  - „Rückgängig“, „Alles weg“ und „Nochmal“ für die Einsätze der letzten Runde. Die
    Einsätze der anderen sieht man nach ihrem „Bereit“ als farbige Punkte.
- **Konto-Chips** für Blackjack und Roulette: Jedes Konto startet mit 1.000 Chips.
  Gewinne und Verluste bleiben im Konto, nach oben offen. Wer bankrott ist (unter 10),
  bekommt 500 Chips. Gäste spielen mit 1.000 Chips, die nicht gespeichert werden.
  - Die Lobby zeigt bei Glücksspielen oben die eigenen Chips bzw. den Gast-Hinweis.
  - Blackjack: Die Startgeld-Einstellung entfällt. Bei Bankrott gibt es 500 Chips, statt
    dass das Spiel endet. Der Endstand zählt den Gewinn seit dem Start.
- Durak: Das Zahnrad für die Einstellungen fehlte, deshalb war „Schieben“ aus 6.13.0 nicht
  erreichbar. Behoben.
- Datenbank: Migration `chips_roulette` (Tabelle `user_chips`, Funktion `my_chips`,
  Roulette-Tabellen und -Funktionen).

## 6.13.0 – 24. Dezember 2026

- Durak: neue Regel **Schieben**, in der Lobby unter den Einstellungen ein- und ausschaltbar
  (Standard aus).
  - Solange der Verteidiger noch nichts geschlagen hat, darf er eine Karte vom gleichen Wert
    wie die Angriffskarten neben die Karten auf den Tisch ziehen. Dann verteidigt der Nächste
    alle Karten, und der Schiebende greift mit an.
  - Geht nur, wenn der Nächste genug Karten hat und höchstens 6 Karten auf dem Tisch liegen.
    Weiterschieben geht reihum, bis jemand schlägt oder aufnimmt.
  - Direkt auf eine Angriffskarte gezogen heißt weiter schlagen.
  - Verlauf („Anna schiebt mit Pik 9 weiter an Ben“), Regeln und Hilfetexte zeigen das
    Schieben nur, wenn es an ist.
  - Datenbank: Migration `durak_schieben` (Spalte `transfer`, Funktion `durak_transfer`,
    Lobby-Einstellung `{"transfer": true}`).

## 6.12.0 – 24. Dezember 2026

- Neu in der Sammlung unter „Punkte & Tabellen“: **Wizard**, ein Spielblock für das
  Kartenspiel.
  - 3 bis 6 Spieler in Sitzreihenfolge, Geber der ersten Runde wählbar. Es gibt 60 / Spieler
    Runden, in Runde r werden r Karten verteilt.
  - Je Runde erst die Ansagen in Ansagereihenfolge (der Geber zuletzt), dann die Stiche.
  - Geber-Regel: Die Ansagen dürfen zusammen nicht genau die Zahl der Stiche ergeben. Beim
    Geber steht, welche Zahl er nicht sagen darf, sonst geht es nicht weiter.
  - Die Stiche müssen zusammen genau die Kartenzahl ergeben.
  - Punkte: richtig angesagt 20 plus 10 je Stich, falsch −10 je Stich daneben.
  - Tabelle mit Stand, Ansage/Stichen und Punkten je Runde, am Ende der Endstand mit Siegern.
  - Letzte Runde korrigieren und neues Spiel mit denselben Spielern.
  - Gespeichert auf dem Gerät und mit Konto im Konto. Migration `wizard_tabelle` erlaubt dafür
    den Schlüssel `wizard` in `user_app_state`.

## 6.11.3 – 24. Dezember 2026

- Durak: Aufnehmen ruckelt nicht mehr.
  - Die Karten werden jetzt als fertige Bilder (WebP) gezeigt statt als eingebettete
    Vektorgrafik. Beim Aufnehmen vieler Bildkarten hing die Seite vorher für einen Moment.
    Gemessen mit gedrosselter CPU: das längste Bild 0,3 statt 1,8 Sekunden.
  - Alle Kartenbilder werden beim Öffnen des Spiels vorgeladen.
  - Nach dem Tippen auf „Aufnehmen“ zeigt der Tisch sofort „Nimmt auf“, ohne auf den Server
    zu warten.

## 6.11.2 – 24. Dezember 2026

- Durak: Karten mit deutlich runderen Ecken und eigenem hellem Rand. Das Kartenbild sitzt mit
  etwas Luft darin, sodass die Eckzeichen von Bube, Dame und König nicht mehr am Rand kleben
  oder abgeschnitten werden.

## 6.11.1 – 24. Dezember 2026

- Durak: Die Karten sind jetzt ein echtes klassisches Blatt, mit gedruckten Zahlenkarten,
  Bildkarten mit Bube, Dame und König und roter Rückseite mit weißem Rand. Die Bilder stammen
  aus SVG-cards (LGPL 2.1), Hinweis unter Lizenzen & Quellen.
- Die Fächer der Mitspieler zeigen die gleiche rote Rückseite.

## 6.11.0 – 24. Dezember 2026

> - Durak mit echtem klassischem Kartenblatt und runderen Ecken.
> - Aufnehmen vieler Karten ruckelt nicht mehr.

- Durak: neues, detailliertes Kartenblatt im klassischen Stil.
  - Vorderseiten auf cremeweißem Papier mit Eckzeichen B, D, K, A.
  - Zahlenkarten mit den Farbsymbolen wie gedruckt, Ass mit verziertem Ring.
  - Bube, Dame und König als gezeichnete Doppelbilder in Rot, Blau und Gold.
  - Rückseite mit rotem Gitter, weißem Rand und Rosette, auch in den Fächern der Mitspieler.
  - Auf kleinen Tischkarten sind die Eckzeichen größer.
- Spielbildschirm: Der Tisch liegt in einer eigenen Ebene unter der Kopfzeile, sodass keine
  Schilder oder Karten mehr darüber gezeichnet werden.

## 6.10.3 – 24. Dezember 2026

- Kartenspiele am Bogentisch (Durak, Uno, Skip-Bo, Flip 7, Nimm 6): Kein Mitspieler-Schild
  ragt mehr über die Kopfzeile, auch nicht der einzige Gegner bei 2 Spielern.
- Durak: Eine zweite Reihe Angriffskarten wächst nach oben. Die erste Reihe, der Stapel und
  die Ablage bleiben stehen, nichts springt mehr. Auf dem Handy sitzt die Mitte dafür etwas
  tiefer.

## 6.10.2 – 24. Dezember 2026

- Durak, besserer Ablauf:
  - Gelegt wird nur noch durch Ziehen, und die ganze Spielfläche nimmt Karten an. Beim
    Verteidigen zählt die nächste offene Angriffskarte. Antippen gibt nur einen Hinweis
    (mit der Tastatur geht Auswählen und Bestätigen weiter).
  - Niemand wird mehr automatisch „fertig“, nur weil er nichts Passendes hat: Jeder Angreifer
    entscheidet selbst. Der Angreifer hat dafür den Knopf „Angriff beenden“ und kann schon
    nach der ersten Karte aufhören. Nimmt der Verteidiger auf, dürfen die anderen weiter
    zulegen, bis alle fertig sind.
  - Ende eines Angriffs: Der Tisch bleibt kurz mit „Alles geschlagen!“ bzw. „Anna nimmt 4
    Karten auf“ stehen, erst dann fliegen die Karten weg und alle ziehen nach.
  - Regeln und Hilfetexte angepasst.
- Datenbank: `_durak_settle` meldet nur noch fertig, wer keine Karte mehr hat oder wenn nichts
  mehr gelegt werden darf.

## 6.10.1 – 24. Dezember 2026

- Lobby einladen: Die vier Knöpfe stehen jetzt wie im Teilen-Menü als runde Symbole mit
  kurzer Beschriftung (Teilen, Link, Code, QR-Code) statt als ungleich hohe Kacheln; offener
  QR-Code bekommt einen Ring.

## 6.10.0 – 24. Dezember 2026

> - Lobby einladen per QR-Code, Link und Code führen direkt in die Lobby.
> - Durak: Karten legst du durch Ziehen, jeder Angreifer entscheidet selbst, wann er fertig ist.
> - Mitspieler-Schilder ragen nicht mehr über die Kopfzeile.

- Lobby einladen: neuer vierter Knopf **QR-Code**. Er zeigt einen QR-Code mit dem
  Einladungslink und darunter den Lobby-Code; zum Scannen mit der Handykamera.
- Einladungslink und QR-Code führen jetzt direkt in die Lobby: Mit Konto (oder als Gast mit
  laufender Sitzung) tritt man sofort bei. Gäste ohne Sitzung geben vorher ihren Namen ein;
  wer schon in einer Lobby ist, wechselt nicht ungefragt.

## 6.9.1 – 24. Dezember 2026

- Alle Fenster, die von unten kommen (Spiel wählen, Einladen, Chat, Verlauf, Infos usw.):
  Griff und Titelzeile mit „Fertig“ bzw. ✕ bleiben beim Scrollen oben stehen, der Inhalt
  läuft darunter durch. Am Griff oder an der Titelzeile lässt sich jedes Fenster nach unten
  wegziehen; ein kurzer Zug federt zurück.

## 6.9.0 – 24. Dezember 2026

> - Neues Spiel: Durak für 2 bis 6 Spieler.
> - Fenster von unten lassen sich am Griff wegziehen, die Titelzeile bleibt beim Scrollen
>   stehen.

- Neues Multiplayer-Spiel **Durak** (2–6 Spieler, 36 Karten). Angreifen, verteidigen,
  zulegen und aufnehmen; Trumpf steht dauerhaft oben rechts, der Stapel mit der
  Trumpfkarte quer darunter in der Mitte.
- Eigene Hand im Fächer: Karte antippen und noch einmal tippen bzw. auf den Tisch oder
  auf eine Angriffskarte ziehen. Ohne Hervorheben spielbarer Karten; ein falscher Zug
  bekommt nur eine kurze Meldung.
- Sortierung der Hand im ⋮-Menü: nach Farbe, nach Wert (Trumpf jeweils rechts) oder eigene
  Reihenfolge per Ziehen in der Hand.
- Hilfetexte beim ersten Spiel, danach von selbst aus (im ⋮-Menü wieder einschaltbar).
- Datenbank: Durak-Tabellen und -Funktionen, Wertung im Spieleabend und in der Statistik.

## 6.8.0 – 23. Dezember 2026

- Imposter: In der Lobby gibt es „Nur ein Handy? Lokal spielen“ und in den Einstellungen die Spielweise „Jeder sein Handy“ / „Ein Handy für alle“. Der Wechsel schließt die Lobby und übernimmt Kategorie, Hilfen und Imposter-Anzahl in die lokale Version (ohne Ranking-Punkte).

## 6.7.1 – 9. Dezember 2026

- Admin-Aktivität: Schalter „Meine Admin-Konten ausblenden“ rechnet alle Admin-Konten aus den Zahlen heraus (standardmäßig an, merkt sich das Gerät).

## 6.7.0 – 9. Dezember 2026

> - Für Admins: neue Übersicht, wie die App genutzt wird, nur mit Zahlen und ohne Namen.

- Admin: neuer Bereich **Aktivität** ganz oben – anonyme Übersicht, wie die App genutzt wird.
  Kacheln für Konten, gerade online, Anmeldungen, Spieler, Partien, Lobbys, Chat und
  Freundschaften; Partien je Tag (14 Tage), beliebteste Spiele (30 Tage) und wie viele Konten
  welches Werkzeug nutzen. Nur Zahlen, keine Namen; es werden keine zusätzlichen Daten erhoben.
- Datenbank: `admin_activity_stats()` (nur für Admins).
- Datenschutzerklärung: Absatz zur zusammengefassten Auswertung ergänzt.

## 6.6.0 – 8. Dezember 2026

- Ankunftsplaner (Auto): neue Zeile „Ins Bett gehen“ ganz oben im Zeitplan – Weckzeit minus
  Schlafdauer, mit „Vortag“, wenn es am Abend davor ist. In den Einstellungen (Regler oben
  rechts) lässt sie sich an- und ausschalten; die Schlafdauer ist einstellbar (Standard 8 Std.,
  halbe Stunden möglich) und wird im Konto gespeichert.

## 6.5.2 – 7. Dezember 2026

- „Zurück“ beim Scrollen ohne Glas-Leiste: Der Zurück-Link schwebt als kleine Glas-Pille unter
  der Kopfzeile, die Knöpfe rechts als Glas-Kreise. Dazwischen bleibt der Inhalt sichtbar und
  antippbar; die Kopfzeile sieht wieder aus wie vorher.

## 6.5.1 – 7. Dezember 2026

- „Zurück“ bleibt beim Scrollen stehen: Die Zeile mit dem Zurück-Link und den Knöpfen oben
  rechts dockt direkt unter der Kopfzeile an und bekommt dasselbe Glas, sodass man von jeder
  Stelle der Seite zurück kann. Gilt für alle Unterseiten (Sammlung, Ranking, Profil,
  Einstellungen, Rechtliches, Lobby).

## 6.5.0 – 7. Dezember 2026

> - F1-Strecken: Reifenmischungen mit Farben und optimaler Temperatur.
> - „Zurück“ bleibt beim Scrollen erreichbar.

- F1-Strecken: Im i oben rechts klappen die Reifenmischungen auf. Jede Mischung steht mit
  einem kleinen Reifen in ihrer Farbe da (Soft rot, Medium gelb, Hard weiß), dazu die C-Nummer
  und die optimale Temperatur aus den F1-26-Spieldaten.
- Seitenköpfe: „Zurück“ und die runden Knöpfe oben rechts scrollen auf iPhone und iPad unter
  der Kopfzeile durch, statt beim Scrollen über ihr stehen zu bleiben.

## 6.4.2 – 7. Dezember 2026

- Setup einfügen: Der Reifendruck wird auch erkannt, wenn er beim Kopieren mit Leerzeichen,
  „/“ oder Komma ankommt (z. B. „27.0 20.5“, „27.0 / 20.5“, „27,0-20,5“).

## 6.4.1 – 7. Dezember 2026

- F1-Streckendetail aufgeräumt: Die Setups (Qualifying und Rennen nebeneinander) stehen jetzt
  unter den möglichen Strategien und für alle sichtbar. Ohne eigenes Renn-Setup steht dort das
  Basis-Setup der Strecke („Basis“); eigene Setups einfügen geht weiterhin angemeldet.
- Die feste Fahrzeug-Setup-Karte ist weg. Allgemeine Infos (Reifenmischungen, Runden im
  50-%-Rennen, gute Q-Zeit) öffnen sich über das i oben rechts.
- Bremsen erscheinen überall als „Druck/Balance“ (z. B. 100/57), wie bei den Streckenwerten.

## 6.4.0 – 7. Dezember 2026

> - F1-Strecken: eigene Setups aus Discord einfügen und Qualifying und Rennen vergleichen.
> - Streckendetail aufgeräumt, allgemeine Infos stecken hinter dem i.

- F1-Strecken: **Meine Setups**. Im Streckendetail über das Einfügen-Symbol oben rechts ein
  Setup aus Discord reinkopieren und Qualifying oder Rennen wählen. Die App liest Aero,
  Differential, Geometrie, Aufhängung, Bremsen und Reifendruck (2 Werte vorne/hinten, 4 Werte je
  Reifen), auch aus der einzeiligen Vorschau samt Name davor; Text dahinter bleibt als Notiz.
- Quali und Rennen stehen nebeneinander, abweichende Werte sind hervorgehoben. Jeder
  Angemeldete hat eigene Setups, nur für sich sichtbar (gespeichert mit den persönlichen
  Streckenwerten).

## 6.3.2 – 7. Dezember 2026

- Einheitliche Kopfzeile auf allen Unterseiten: „‹ Sammlung“ (bzw. „‹ Strecken“) in Blau mit
  Chevron, wie schon in Routen-Check, Bauplaner und Profil. Umgestellt: Ankunftsplaner,
  F1-Strecken samt Streckendetail, Paddle Tabelle, Rennergebnisse und Brettspiel-Ranking.
- Einstellungen, Bearbeiten und Kartenaktionen sitzen jetzt rechts in derselben Zeile wie
  „Zurück“, als runde, getönte Knöpfe (Tippfläche 44 px, federn beim Drücken).

## 6.3.1 – 7. Dezember 2026

- Tab-Leiste: beim Wechsel zwischen den Tabs gleitet die Pille nur noch einmal zum neuen Tab.
  Vorher lag ein Bild der alten Leiste darüber (auf dem iPad sprang die Pille hin, zurück und
  wieder hin). Zwischen Tabs blendet sich die neue Seite jetzt selbst ein.

## 6.3.0 – 5. Dezember 2026

> - Vibration bei jedem Tippen, jetzt auch auf iPhone und iPad.
> - Einheitliche Kopfzeile auf allen Unterseiten.
> - Der Wechsel zwischen den Tabs läuft ruhiger.

- Haptisches Feedback überall, wie die System-Haptik am Handy: jede Taste, jeder Link, Tab,
  Schalter und „Zurück“ gibt einen kurzen Tick (12 ms). Erfolgsmeldungen enden mit einem
  Doppel-Tick, Fehler mit einem kräftigeren Impuls.
- Auf dem iPhone und iPad (ab iOS 18) gibt es jetzt überhaupt Haptik – Safari kennt keine
  Web-Vibration, die App nutzt dafür die System-Haptik eines unsichtbaren Schalters.
- Spielzüge vibrieren nicht mehr doppelt (Taste und Zug), der Zug-Tick ist kürzer.
- Einstellung „Vibration“ gilt für alles und erscheint jetzt auch auf dem iPhone.

## 6.2.3 – 4. Dezember 2026

- Neues Logo „Fächer“: drei Karten, vorne der Stern, auf Magenta – im Header, auf der
  Anmeldeseite, als App-Icon (iPhone, Android, Desktop), im Browser-Tab und als weiße
  Silhouette bei Push-Nachrichten. Alle Dateien entstehen aus `scripts/make-icons.mjs`.
- Alte, nicht mehr genutzte Logo-Dateien entfernt.

## 6.2.2 – 3. Dezember 2026

Bewegung nach den UX- und Animationsregeln des neuen Skills `ux-motion` (Aussehen unverändert):

- Listen, die nachgeladen werden (Lobbys, Freunde, Anfragen, Statistik), erscheinen kurz
  gestaffelt statt auf einmal.
- Die Zahl an Glocke und Lobby-Chat poppt bei jeder neuen Mitteilung kurz auf.
- Erfolgs-Hinweise enden mit einem Haken, der hineinfedert.
- Mitteilung wegwischen: hinter der Löschschwelle folgt die Zeile mit Widerstand
  (Gummiband).
- Kleine Knöpfe (Einstellungen in der Lobby, Annehmen/Zurückziehen, „Alle“) haben eine
  größere Tippfläche, ohne anders auszusehen.

## 6.2.1 – 3. Dezember 2026

- Tab-Leiste: beim Wechsel zwischen den Tabs (sichtbar bei Home und Profil) blitzt keine
  eckige Fläche mehr hinter den runden Enden auf. Der Glas-Filter der Leiste ist dafür nur
  während des Seitenwechsels aus; davor und danach sieht sie genau gleich aus.
- Tippfehler im Offline-Hinweis korrigiert.

## 6.2.0 – 3. Dezember 2026

> - Neues Logo mit drei Karten.
> - Listen, Hinweise und Mitteilungen bewegen sich weicher.
> - In der Tab-Leiste blitzt nichts mehr auf.

- Kleine Textänderung im Offline-Hinweis (über `npm run ship` ohne Angabe veröffentlicht,
  daher Minor statt Patch).

## 6.1.1 – 3. Dezember 2026

- Hinter den Mitteilungen wird die Seite wie bei den Sheets unscharf, nicht nur dunkler.
- Tab-Leiste: beim Antippen von Home und Profil blitzt kein eckiges Rechteck mehr über den
  runden Enden auf.

## 6.1.0 – 3. Dezember 2026

> - Mitteilungen fahren als Fenster von oben herein, die Seite darunter bleibt stehen.

- Mitteilungen fahren als Panel von oben über die aktuelle Seite, statt eine eigene Seite zu
  öffnen. Schließen mit „Zurück“, durch Hochwischen am Griff, Tippen daneben oder die
  Zurück-Taste. Die Seite darunter bleibt, wo sie war – samt Scrollposition und Tab-Leiste.
- Links auf die Mitteilungen (Hinweise, Push-Nachrichten, „Alle“ auf dem Homescreen) öffnen
  das Panel; direkt aufgerufen liegt der Homescreen darunter.

## 6.0.3 – 3. Dezember 2026

- Der Banner „Neue Version verfügbar“ oben ist weg; er hat die Seite nach unten geschoben und
  doppelt zur Mitteilung mit „Neu laden“ angezeigt, die bleibt. In den Einstellungen steht
  unter „Status“, wenn eine neue Version bereitliegt.

## 6.0.2 – 3. Dezember 2026

- „Zurück“ in Mitteilungen, Einstellungen und Push-Einstellungen führt zur Seite, von der
  man kam, statt immer zum Homescreen bzw. Profil. Direkt geöffnet (Link, Push-Nachricht)
  geht es wie bisher zur Standard-Seite.

## 6.0.1 – 3. Dezember 2026

- Homescreen aktualisiert: „Neu in 6.0“ statt des veralteten Entwicklungsstands, Hilfetexte
  auf dem aktuellen Stand (Am Tisch spielen, Routen-Check, Freunde, Mitteilungen).

## 6.0.0 – 3. Dezember 2026

> - Freunde: Anfragen direkt im Profil und ein Direktvergleich.
> - Tischtennis und Imposter lokal werden im Konto gespeichert.
> - „Zurück“ führt zu der Seite, von der du kamst.

Das große Aufräum-Release: Freunde komplett, alle Werkzeuge im Konto und ein neues
Versionsschema.

**Freunde**

- Offene Anfragen direkt im Profil: eingehende annehmen oder ablehnen, gesendete
  zurückziehen (bisher nur über die Mitteilungen).
- Direktvergleich: Ein Tipp auf einen Freund zeigt, wie viele Online-Spiele ihr zusammen
  gespielt habt, wer wie oft gewonnen hat und wie es je Spiel steht.

**Alles im Konto**

- Tischtennis-Zähler, Tischtennis-Turnier und die Spielerliste von Imposter lokal werden
  mit Konto gespeichert, wie schon Paddle Tabelle und Ankunftsplaner – auf jedem Gerät
  gleich und nicht mehr weg, wenn die Browserdaten gelöscht werden. Ohne Konto bleibt alles
  wie bisher auf dem Gerät.

**Release & Doku**

- Neues Versionsschema mit Patch-, Minor- und Major-Releases (siehe oben); diese Übersicht.
- README auf den aktuellen Stand gebracht.

## Vor 6.0

Aus der Git-Geschichte nachgetragen. Es fehlen Versionen ohne sichtbare Änderung.

## 5.78 – 3. Dezember 2026

- Sammlung: auf- und zugeklappte Abschnitte bleiben nach dem Neuladen, wie sie waren.

## 5.77 – 1. Dezember 2026

- Lobby: Einstellungen des Spiels in einem eigenen Fenster.

## 5.76 – 1. Dezember 2026

- Neue Spiele: Imposter und Werwölfe.
- Imposter lokal: Ein Handy geht reihum, ganz ohne Lobby.

## 5.75 – 1. Dezember 2026

- iPhone: Die Statusleiste ist durchsichtig, die App reicht bis ganz nach oben.

## 5.74 – 1. Dezember 2026

- Kniffel: Bedienfeld als Karte neben dem Block.
- Hinweis auf eine neue Version auch im Spiel.

## 5.73 – 1. Dezember 2026

- Spieltische: feste Kopfleiste, oben ist in Safari nichts mehr unscharf.

## 5.72 – 1. Dezember 2026

- Spieltische: kein unscharfer Rand über dem Kopf auf dem iPad.

## 5.71 – 1. Dezember 2026

- Kniffel auf dem iPad quer: Block oben, Würfel unten, dazu eine flüssigere Würfel-Animation.

## 5.70 – 1. Dezember 2026

- Mitteilungen vom Routen-Check sind je nach Lage grün, orange oder rot.

## 5.69 – 30. November 2026

- Routen-Check richtet sich auf Wunsch nach dem Stundenplan aus Rapla.

## 5.68 – 25. November 2026

- Routen-Check: Routen lassen sich pausieren, für Tage, eine Woche, eine eigene Dauer oder
  dauerhaft.

## 5.67 – 23. November 2026

- Der GT7-Tracker für Admins ist wieder entfernt.

## 5.66 – 19. November 2026

- Safari: Tab-Leiste und Kopfzeile bleiben nach dem Seitenwechsel an ihrem Platz.

## 5.64 – 17. November 2026

- Routen-Check: Der ganze Status-Kasten öffnet die Karte.
- GT7-Tracker für Admins meldet neue Autos beim Händler.

## 5.63 – 17. November 2026

- Routen-Check erkennt Staus zuverlässiger und zeigt Meldungen an der richtigen Stelle.

## 5.62 – 12. November 2026

- Routen-Check zeigt die Strecke auf der Karte, und du kannst sie anpassen.

## 5.61 – 10. November 2026

- Neues Werkzeug: Routen-Check für Stau, Baustellen und Sperrungen.

## 5.60 – 10. November 2026

- Mitteilungen löschen: weich animiert und mit „Rückgängig“.

## 5.59 – 10. November 2026

- GT7-Tracker für Admins: Händler, Merkliste und Mitteilungen.

## 5.58 – 6. November 2026

- Würfel: Spätere Würfe brechen nicht mehr mittendrin ab.

## 5.57 – 6. November 2026

- Kniffel quer: Der Becher wirft seitlich auf den Block.

## 5.56 – 6. November 2026

- Lobby-Chat mit Lesebestätigungen.

## 5.55 – 6. November 2026

- Mensch ärgere dich nicht: zurück zum ursprünglichen Holzbrett.

## 5.54 – 6. November 2026

- Mensch ärgere dich nicht: neues Brett und neue Figuren.

## 5.53 – 6. November 2026

- Weniger Akkuverbrauch: Deko und Spielhinweise ruhen, wenn nichts passiert.

## 5.52 – 6. November 2026

- Kniffel und Mensch ärgere dich nicht: Würfeln geht schneller, Kniffel quer als Leiste.
- Chat-Nachrichten erscheinen im Spiel als Blase am Chat-Knopf.

## 5.51 – 5. November 2026

- Fehler nach Updates behoben, wenn man in Safari ohne Konto spielte.

## 5.50 – 5. November 2026

- Bauplaner: Schematic-Dateien importieren und reine Materiallisten.

## 5.49 – 5. November 2026

- Ankunftsplaner: Uni-Ansicht mit Rapla-Stundenplan (nur Admins).

## 5.48 – 5. November 2026

- Bauplaner: Der Import zeigt Fehlerstellen und repariert sie.

## 5.47 – 5. November 2026

- Bauplaner: Steuerung im 3D-Fenster repariert.

## 5.46 – 5. November 2026

- Bauplaner: Das Wiki öffnet sich mit einem Wisch.

## 5.45 – 5. November 2026

- Bauplaner: Hinweise nur bei seltenen Blöcken, Links ins Minecraft Wiki.

## 5.44 – 5. November 2026

- Bauplaner: Cottage als Beispiel, Zoom, Maßlinien und Steuerung im 3D-Fenster.

## 5.43 – 4. November 2026

- Bauplaner aufgeräumt.

## 5.42 – 4. November 2026

- Bauplaner: Minecraft-Schrift und XP-Leiste.

## 5.41 – 4. November 2026

- Bauplaner: Videos als Vorlage und mehr Formen für Details.

## 5.40 – 4. November 2026

- Neues Werkzeug: Bauplaner, um Bauwerke Ebene für Ebene nachzubauen.

## 5.39 – 29. Oktober 2026

- Neues Spiel: Mensch ärgere dich nicht.

## 5.38 – 29. Oktober 2026

- Fenster haben die richtige Breite.

## 5.37 – 29. Oktober 2026

- Lobby überarbeitet, der Chat filtert unpassende Wörter.

## 5.36 – 29. Oktober 2026

- Lobby-Chat neu gestaltet und über den Kopf der Seite erreichbar.

## 5.34 – 29. Oktober 2026

- Lobby-Chat mit Spielvorschlägen und Reaktionen im Spiel.
- Kniffel: Joker-Regel für einen weiteren Kniffel.
- Ein Spiel lässt sich abbrechen, ohne dass es zählt.

## 5.33 – 28. Oktober 2026

- Tab-Leiste unten ist kompakter.

## 5.32 – 28. Oktober 2026

- Weihnachten und Halloween: Der ganze Tisch ist geschmückt.

## 5.31 – 28. Oktober 2026

- Schnee auf der Tab-Leiste, eigene Deko für den Kniffelblock.

## 5.30 – 28. Oktober 2026

- Tisch-Deko in allen Spielen.

## 5.29 – 28. Oktober 2026

- Deko für alle: Weihnachten und neu Halloween, auch in den Spielen.

## 5.28 – 28. Oktober 2026

- Kniffel: Am Ende wird Zeile für Zeile abgerechnet.

## 5.27 – 28. Oktober 2026

- Kniffel: Die Summen erscheinen erst am Spielende.

## 5.26 – 28. Oktober 2026

- Kniffel: Punktevorschau, und Streichen muss man bestätigen.

## 5.25 – 28. Oktober 2026

- Weniger Hilfen bei Nimm 6, Kniffel und Skyjo.
- Kniffel mit Abrechnung am Ende.

## 5.24 – 28. Oktober 2026

- Kleine Korrektur an den Spieltischen.

## 5.23 – 27. Oktober 2026

- Neues Design „Spieleabend“ für die ganze App.

## 5.21 – 27. Oktober 2026

- Erste Weihnachtsdeko, zunächst nur für Admins.

## 5.20 – 23. Oktober 2026

- Neues Spiel: Kniffel.

## 5.19 – 19. Oktober 2026

- Skyjo: Animation, wenn eine Spalte verschwindet.

## 5.18 – 19. Oktober 2026

- Blackjack ohne Höchsteinsatz.
- Skyjo: Der Host kann abwesende Spieler überspringen.

## 5.17 – 14. Oktober 2026

- Fehler bei Skyjo und Flip 7 behoben.

## 5.16 – 14. Oktober 2026

- Neues Spiel: Skyjo.

## 5.15 – 14. Oktober 2026

- Nimm 6: neue Regeln und Animationen.

## 5.13 – 14. Oktober 2026

- Neues Spiel: Nimm 6.

## 5.12 – 14. Oktober 2026

- Blackjack läuft langsamer, damit man mitkommt.
- Flip 7: Karten liegen besser sichtbar.

## 5.11 – 10. Oktober 2026

- Neues Spiel: Blackjack.

## 5.10 – 10. Oktober 2026

- Mitteilungen kommen auch nach einem Verbindungsabbruch wieder an.

## 5.9 – 10. Oktober 2026

- Flip 7: neues Kartendesign, Aufdecken mit Animation und Ziel auswählen.

## 5.8 – 10. Oktober 2026

- Menü bei beigetretenen Spielern repariert.

## 5.7 – 9. Oktober 2026

- Lobby neu aufgebaut: Spiel wählen und einladen in eigenen Fenstern, Start erst, wenn alle bereit
  sind.
- Neues Werkzeug: Tischtennis mit Punktezähler und Turnier.

## 5.6 – 9. Oktober 2026

- Sieger des Abends: Die Lobby zählt Siege und ehrt am Ende die Besten.

## 5.5 – 9. Oktober 2026

- Unpassende Namen werden abgelehnt.
- „So funktioniert's“ erklärt die App auf dem Homescreen.

## 5.4 – 9. Oktober 2026

- Uno wird ohne Punkte gespielt, es zählen nur noch die Karten.
- Flip 7: überarbeiteter Tisch.

## 5.3 – 8. Oktober 2026

- Töne und Vibration im Spiel, einstellbar.

## 5.2 – 8. Oktober 2026

- Online spielen: Lobbys mit Flip 7, Skip-Bo und Uno, dazu Monopoly über richup.io.
- Ohne Konto als Gast mitspielen.
- Neue Werkzeuge: F1 Strategie, Rennergebnisse und Ankunftsplaner mit Zugverbindungen.
- Freunde, Statistik und Push-Nachrichten.
- Als App installierbar, mit hellem und dunklem Design.

## 3.0 – 18. September 2026

- Konto: registrieren, anmelden und Ranking-Spiele speichern.
- Neues Werkzeug: Paddle Tabelle mit Schulden.
- Mitteilungen.

## 2.0 – 11. September 2026

- Spieleliste mit Suche, daraus wurde die Sammlung.

## 1.2 – 11. September 2026

- Die Anfänge: Brettspiel-Ranking mit Rundenzähler, Navigation unten und eine Profilseite.
