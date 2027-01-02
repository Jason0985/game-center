import{t as f}from"./chunk-CpFYt0Ia.js";import{Cc as oD,Ec as pM,Eo as Dr,Gc as yr,Hc as wD,Is as ZM,Ko as J_,Lc as uM,Ls as Zf,Mc as rM,Ms as Y2,Qo as Li,Qs as eM,Ro as HN,Rs as Zv,Sc as nN,So as CD,Tc as pD,Us as aD,Vo as Ic,Vs as _b,Xo as K_,Yo as KR,_s as TW,cs as Qf,ec as ee$1,hc as lM,hs as Sc,lc as he$1,oc as h,os as PM,sc as hM,wc as oc,wo as Dg,xc as nM,xo as Bf,zc as vg}from"./main-LZHV54OT.js";var $=`# Releases

\xDCbersicht \xFCber die Versionen von Game Center. Die Versionsnummer steht in den
Einstellungen der App ganz unten.

## Versionsschema

Ab 6.0 gilt **Major.Minor.Patch**:

| Art       | Wann                                              | Beispiel      | Befehl                  |
| --------- | ------------------------------------------------- | ------------- | ----------------------- |
| **Patch** | Bugfix, kleine Korrektur, Text, Feinschliff       | 6.0.0 \u2192 6.0.1 | \`npm run ship -- patch\` |
| **Minor** | neue Funktion, neues Spiel, neues Werkzeug        | 6.0.1 \u2192 6.1.0 | \`npm run ship -- minor\` |
| **Major** | gro\xDFes Release mit vielen Umstellungen auf einmal | 6.1.0 \u2192 7.0.0 | \`npm run ship -- major\` |

\`npm run ship\` ohne Angabe ist ein Minor-Release. Nur Dokumentation (README,
CHANGELOG, CLAUDE.md) braucht kein Release. Die App zeigt die Version als \u201E6.0\u201C bzw. bei
Bugfixes als \u201E6.0.1\u201C.

\u201EWas ist neu\u201C in der App fasst alle Patches einer Minor-Version zusammen. Daf\xFCr steht unter der
Minor-Version ein Block mit \`> - \u2026\`: das Wichtigste aus allen ihren Patches auf dem letzten Stand.
Bei jedem Patch-Release dort anpassen; ab dem ersten Patch ist er Pflicht (ein Test pr\xFCft das).

Bis 5.78 hat jedes Deploy die Minor-Version erh\xF6ht, auch reine Bugfixes \u2013 deshalb die
hohen 5er-Nummern.

## 6.30.2 \u2013 2. Januar 2027

- Lobby und Spieltisch: Ist die Verbindung kurz weg, zum Beispiel weil das Handy gesperrt war, l\xE4dt
  die App von selbst nach. Erst wenn es dann immer noch nicht geht, kommt einmal eine Meldung.
- Lobby: Ist deine Anmeldung abgelaufen, sagt dir die App das und bringt dich zur
  Multiplayer-Seite. Vorher stand dort nur, dass dir die Berechtigung fehlt.

## 6.30.1 \u2013 1. Januar 2027

- Durak, Schieben: Die App erkennt jetzt selbst, ob deine Karte schl\xE4gt oder schiebt, egal ob du sie
  auf oder neben die Angriffskarte legst. Nur ein Trumpf mit gleichem Wert kann beides: darauf
  schl\xE4gt er, daneben schiebt er. Beim Ziehen steht \u201ESchieben\u201C an der Karte.
- Durak, Legen: Es reicht, die Karte ein St\xFCck \xFCber deine Hand zu ziehen. Auch kurz nach einem Zug
  geht keine Karte mehr verloren.
- Durak, Sortierung: Sie bleibt, wie du sie eingestellt hast, und gezogene Karten kommen gleich an
  die richtige Stelle. Selbst sortieren kannst du mit \u201EEigene Reihenfolge\u201C im Men\xFC \u22EE.
- Durak, viele Karten: Sie liegen jetzt in zwei oder drei Reihen. Du siehst alle auf einmal und
  musst nicht mehr wischen.

## 6.30 \u2013 1. Januar 2027

> - Bots: In deiner Lobby \xFCber \u201EHinzuf\xFCgen\u201C \u2192 \u201EBots\u201C spielst du alle 13 Online-Spiele auch allein
>   oder f\xFCllst eine Runde auf, in drei St\xE4rken.
> - Bots sehen nur ihre eigenen Karten, und Runden allein gegen sie z\xE4hlen nicht f\xFCr die Statistik.
> - Durak: Schlagen und Schieben klappen zuverl\xE4ssig, die Sortierung bleibt, und viele Handkarten
>   liegen \xFCbersichtlich in Reihen.
> - Ist die Verbindung kurz weg, laden Lobby und Spieltisch von selbst nach.

- Neu: Bots! Tippe in deiner Lobby auf \u201EHinzuf\xFCgen\u201C und dann auf \u201EBots\u201C. So kannst du alle 13
  Online-Spiele auch allein spielen oder eine Runde auff\xFCllen.
- Drei St\xE4rken: Leicht macht noch Fehler, Mittel spielt solide mit, Schwer plant und z\xE4hlt mit. Du
  kannst mehrere Bots mischen und ihre St\xE4rke in der Lobby jederzeit \xE4ndern.
- Am Tisch erkennst du sie am Robotergesicht, die Farbe zeigt die St\xE4rke. Auf deine Reaktionen
  antworten sie manchmal.
- Fair: Bots sehen nur ihre eigenen Karten. Runden allein gegen Bots z\xE4hlen nicht f\xFCr die Statistik.
- Will ein Freund in eine volle Lobby, macht ein Bot f\xFCr ihn Platz.
- Datenbank: Bots (\`profiles.bot_level\`, \`add_lobby_bots\`, \`bot_view\`, \`bot_act\`) und die Edge
  Function \`bot-move\`.

## 6.29.3 \u2013 28. Dezember 2026

- Neue Vorschaubilder beim Installieren der App: Lobby, Uno, Roulette, Kniffel und mehr.
- Datenschutzerkl\xE4rung erg\xE4nzt: Routen-Check, und das Auslesen der Rennergebnisse l\xE4uft \xFCber
  Google.
- \u201ESo funktioniert's\u201C erkl\xE4rt jetzt auch Chips und Wizard.

## 6.29.2 \u2013 27. Dezember 2026

- Vorbereitet: Eine kurze Sicherheitspr\xFCfung h\xE4lt bald automatische Anmeldungen und
  Massen-Mails ab. Sie l\xE4uft meist unsichtbar im Hintergrund.
- Datenschutzerkl\xE4rung erg\xE4nzt (Sicherheitspr\xFCfung von Cloudflare).

## 6.29.1 \u2013 27. Dezember 2026

- Schneller am Tisch: Die Lobby l\xE4dt nur noch das Spiel, das ihr gerade spielt, statt alle 13.
- Klappt das Laden eines Spiels mal nicht, bekommst du einen Knopf \u201ENeu laden\u201C.
- Besserer Schutz vor Missbrauch: Niemand kann dich mehr mit Anfragen und Einladungen \xFCberh\xE4ufen.
- Unter der Haube: aktuelle Bausteine, aufger\xE4umter Code und strengere Sicherheitsregeln.
- Datenbank: Grenzen je Konto (\`_rate_limit\`), fehlende Indizes, t\xE4gliches Aufr\xE4umen; Edge
  Functions \`route-traffic\`, \`train-connections\` und \`change-email\` mit Tagesgrenzen.

## 6.29 \u2013 27. Dezember 2026

> - Nach dem Registrieren best\xE4tigst du deine E-Mail per Link; eine vertippte Adresse l\xE4sst sich
>   gleich korrigieren.
> - Deine E-Mail-Adresse und ob sie best\xE4tigt ist, stehen in den Einstellungen unter \u201EKonto\u201C.
> - Die Lobby l\xE4dt schneller, und die App ist besser vor Missbrauch gesch\xFCtzt.

- E-Mail best\xE4tigen: Nach dem Registrieren bist du sofort angemeldet und bekommst einen Link per
  E-Mail. Bis du ihn \xF6ffnest, erinnert dich dein Profil daran.
- Vertippt? Die Adresse l\xE4sst sich beim Best\xE4tigen gleich korrigieren. So kommt auch der Link f\xFCr
  ein neues Passwort sicher an.
- In den Einstellungen unter \u201EKonto\u201C siehst du deine E-Mail-Adresse und ob sie best\xE4tigt ist.
- Datenbank: \`email_confirmations\`, \`my_email_status()\` und die Edge Function \`change-email\`.

## 6.28.5 \u2013 27. Dezember 2026

- Impressum und Datenschutz: Kontakt-E-Mail erg\xE4nzt, Platzhalter entfernt.

## 6.28.4 \u2013 27. Dezember 2026

- \u201EPasswort vergessen?\u201C geht jetzt: Du bekommst einen Link per E-Mail und setzt damit ein neues
  Passwort.

## 6.28.3 \u2013 26. Dezember 2026

- Profil: schlichter, mit breiten Zeilen statt Kacheln. Statistik, Chip-Rangliste und Einstellungen
  stehen untereinander, deine Freunde und offene Anfragen gleich darunter.

## 6.28.2 \u2013 26. Dezember 2026

- Durak: Nimmt jemand auf, steht bei allen, die noch dran sind, gro\xDF und gelb auf dem Tisch, was zu
  tun ist: noch eine Karte nachlegen oder den Angriff beenden. Der Knopf dazu wird auch gelb.

## 6.28.1 \u2013 26. Dezember 2026

- Kacheln und Kn\xF6pfe leuchten nicht mehr nach unten. Die Farben und Farbverl\xE4ufe bleiben.

## 6.28 \u2013 26. Dezember 2026

> - Profil aufger\xE4umt: deine wichtigsten Zahlen, darunter Statistik, Chip-Rangliste und
>   Einstellungen, dann deine Freunde mit offenen Anfragen.
> - \u201EFreund entfernen\u201C steht jetzt im Direktvergleich, wenn du einen Freund antippst.
> - Abmelden, Konto l\xF6schen und Rechtliches findest du in den Einstellungen.
> - \u201EPasswort vergessen?\u201C geht jetzt, mit einem Link per E-Mail.
> - Kacheln und Kn\xF6pfe wirken ruhiger, ohne farbiges Leuchten.
> - Durak sagt deutlich, wenn du beim Aufnehmen noch nachlegen oder den Angriff beenden musst.

- Profil neu: Oben steht deine Spielerkarte mit Spieleabenden, Siegen und Siegquote, darunter
  vier Kacheln f\xFCr Freunde, Rangliste, Statistik und Einstellungen.
- Freunde haben eine eigene Seite. Offene Anfragen siehst du schon auf der Kachel. \u201EFreund
  entfernen\u201C steht jetzt im Direktvergleich.
- Abmelden, Konto l\xF6schen und Rechtliches findest du in den Einstellungen.

## 6.27 \u2013 26. Dezember 2026

- Neues Spiel f\xFCr zwei: Schiffe versenken. Schiffe durch Ziehen aufstellen und durch Antippen
  drehen, dann abwechselnd schie\xDFen. Wer trifft, darf nochmal.
- Neues Werkzeug \u201EErinnerungen\u201C in der Sammlung: Schreib dir selbst eine Push-Nachricht und stell
  ein, wann sie auf dein Handy kommt.
- Ankunftsplaner: Ein Schalter unter dem Zeitplan schickt dir eine Push-Nachricht, wenn du
  losmusst \u2013 mit Auto, Zug und zur Uni.
- Datenbank: Tabellen und Funktionen f\xFCr Erinnerungen und Schiffe versenken, min\xFCtlicher Cron-Job.

## 6.26.1 \u2013 26. Dezember 2026

- Handy quer: Am Ende einer Runde stehen Ergebnis und Kn\xF6pfe links, die Rangliste rechts. \u201EN\xE4chste
  Runde\u201C ist sofort zu sehen, ohne Scrollen.
- Imposter: \u201ENeue Runde\u201C steht jetzt direkt unter dem Ergebnis.

## 6.26 \u2013 26. Dezember 2026

> - Handy quer: Uno, Skip-Bo, Durak, Flip 7, Nimm 6 und Skyjo haben ein eigenes Querformat, auch
>   am Ende einer Runde. Alles Wichtige ist ohne Scrollen zu sehen.
> - Roulette am PC und iPad: gr\xF6\xDFeres Tableau, der Kessel erscheint nur noch beim Drehen.
> - Uno, Skyjo, Skip-Bo, Nimm 6 und Kniffel: Karten, Schilder und Zahlen sind nicht mehr
>   abgeschnitten oder verdeckt.
> - Rennergebnisse: Fahrer lassen sich aufklappen, Zeitstrafen pr\xFCfen und \xE4ndern.

- Handy quer: Uno, Skip-Bo, Durak, Flip 7, Nimm 6 und Skyjo haben jetzt ein eigenes Querformat.
  Der Tisch nutzt den ganzen Bildschirm, und alle Karten sind ohne Scrollen zu sehen.
- In allen Spielen ist die Navigation unten im Querformat am Handy ausgeblendet. Zur\xFCck geht es
  \xFCber den Pfeil oben links.
- Roulette am PC und iPad: Der kleine Kessel ist weg, er erscheint nur noch gro\xDF beim Drehen. Das
  Tableau ist daf\xFCr gr\xF6\xDFer.
- Uno am Handy: Die erste Karte ist nicht mehr abgeschnitten.
- Skyjo am iPad und PC: Der Platz ganz oben verschwindet nicht mehr hinter der Kopfzeile.
- Skip-Bo am PC: Zu f\xFCnft und sechst liegen die Karten in der Mitte nicht mehr auf denen der
  Mitspieler. Bei Nimm 6 zu siebt und acht sind die Schilder oben schmaler.
- Kniffel: Die Zahlen zum Eintragen sind nicht mehr angeschnitten.
- Lange Spielnamen rutschen am Handy nicht mehr aus der Kopfzeile.
- Rennergebnisse: Jeder Fahrer ist eine kurze Zeile, ein Tipp klappt die Felder auf. Zeitstrafen
  lassen sich jetzt pr\xFCfen und \xE4ndern.

## 6.25.3 \u2013 26. Dezember 2026

- \u201EWas ist neu\u201C ist \xFCbersichtlicher: Oben steht jede gr\xF6\xDFere Version nur einmal, zum Beispiel 6.25,
  mit einer kurzen Zusammenfassung. Die kleinen Updates dazu klappst du darunter auf.

## 6.25.2 \u2013 26. Dezember 2026

- Alle Fenster schlie\xDFen sich jetzt mit dem X oben rechts, auch die zum Eingeben und Best\xE4tigen.
  \u201EAbbrechen\u201C und \u201EVerstanden\u201C sind weg, unten steht nur noch die Aktion.
- Alle Fenster haben denselben Kopf: Titel links, X rechts, beides auf einer Linie, und der Inhalt
  beginnt an derselben Kante.
- Lobby am PC neu geordnet: \u201EBereit\u201C und \u201ESpiel starten\u201C liegen fest unter dem Spiel und schweben
  nicht mehr \xFCber den Karten. Beide Seiten sind gleich hoch ausgerichtet.

## 6.25.1 \u2013 26. Dezember 2026

- Am PC ist die Navigation wieder unten, wie am Handy.
- Lobby am PC: \xDCber dem Spiel steht jetzt auch eine \xDCberschrift, damit beide Seiten auf gleicher
  H\xF6he beginnen.

## 6.25 \u2013 26. Dezember 2026

> - Am PC und auf dem Tablet quer nutzen die Seiten die ganze Breite, mit zwei oder drei
>   Spalten.
> - Lobby am PC neu geordnet: Spiel und Spieler nebeneinander, die Kn\xF6pfe fest unter dem Spiel.
> - Alle Fenster sehen oben gleich aus und schlie\xDFen sich mit dem X.
> - \u201EWas ist neu\u201C fasst kleine Updates zu einer Version zusammen.

- Neu am PC und auf dem Tablet im Querformat: Die Navigation sitzt oben, und die Seiten nutzen die
  Breite. Home zeigt vier Kacheln nebeneinander, Lobby, Multiplayer, Profil, Statistik und
  Einstellungen haben zwei Spalten, Sammlung und F1-Strecken drei.
- Auch Tischtennis, F1-Strecken im Detail und Rennergebnisse nutzen den breiten Bildschirm.
- Fenster schlie\xDFen sich \xFCberall gleich: mit dem X oben rechts. Nur wenn du etwas eingibst oder
  entscheidest, steht unten \u201EAbbrechen\u201C neben der Aktion.

## 6.24 \u2013 26. Dezember 2026

- Neuer Homescreen: vier gro\xDFe Kacheln f\xFChren zu \u201EOnline spielen\u201C, \u201EAm Tisch\u201C, \u201ERangliste\u201C und
  \u201EWerkzeuge\u201C. Hast du eine Lobby offen, steht sie ganz oben.
- Neue Seite \u201EWas ist neu\u201C: alle Versionen zum Durchwischen, bis zur allerersten. Du findest sie
  unten auf Home und in den Einstellungen unter \u201E\xDCber\u201C.
- \u201ESo funktioniert's\u201C und die Anleitung zum Installieren haben eine eigene Seite.

## 6.23.3 \u2013 26. Dezember 2026

- Uhrzeit einstellen auf Android: Die Uhr sieht jetzt aus wie die von Android, mittig im Bild,
  mit Eintippen und \u201EL\xF6schen\u201C.

## 6.23.2 \u2013 26. Dezember 2026

- Uhrzeit einstellen auf Android: eigene Uhr, die auf jeden Bildschirm passt. In der Uhr von
  Android war \u201EFestlegen\u201C rechts abgeschnitten (Ankunftsplaner, Routen-Check).
- Spielauswahl und \u201ESpiel vorschlagen\u201C: \u201EZuletzt gespielt\u201C steht nur noch im Reiter \u201EZuletzt\u201C,
  nicht mehr doppelt unter \u201EAlle\u201C.
- Ranking und Endstand im Stil der \xFCbrigen Seiten; ohne beendetes Spiel erkl\xE4rt der Endstand, was
  fehlt, statt leer zu sein.
- Statistik \u201ENach Spiel\u201C: nur gespielte Spiele, das meistgespielte zuerst, in den Farben der
  Spielauswahl.
- Sammlung: kurze Beschreibungen, nichts ist mehr abgeschnitten.
- \xDCberschriften stehen \xFCberall links, Schalter sind \xFCberall lila.
- Routen-Check: \u201ER\xFCckweg\u201C passt in den Schalter.
- \u201ENeu in 6.23\u201C nennt den richtigen Knopf (\u201EAnfragen\u201C). \u201ESpielst\xE4nde behalten \xB7 Bald\u201C ist weg.

## 6.23.1 \u2013 26. Dezember 2026

- \u201ESpiel vorschlagen\u201C zeigt Mitspielern jetzt dieselbe Spielauswahl wie dem Host, mit Suche,
  Reitern und \u201EZuletzt gespielt\u201C.

## 6.23 \u2013 26. Dezember 2026

> - Neue Spielauswahl mit Suche und Reitern, auch f\xFCr \u201ESpiel vorschlagen\u201C. Ein Tipp erkl\xE4rt das
>   Spiel, erst der Knopf unten w\xE4hlt es aus.
> - Multiplayer-Ansicht aufger\xE4umt, \u201EAnfragen\u201C fragt direkt beim Host an.
> - Uhrzeit einstellen auf Android mit einer Uhr, die auf jeden Bildschirm passt.
> - Statistik, Sammlung, Ranking und Endstand \xFCbersichtlicher und einheitlich.

- Neue Spielauswahl: Suche, Reiter nach Art und \u201EZuletzt gespielt\u201C, die Spiele als Symbole.
  Ein Tipp erkl\xE4rt das Spiel unten kurz, erst \u201E\u2026 spielen\u201C w\xE4hlt es aus.
- Spiele, f\xFCr die ihr zu wenige oder zu viele seid, sind blass.
- Multiplayer-Ansicht aufger\xE4umt: Code in einer Zeile, die eigene Lobby steht oben statt noch
  einmal in der Liste.
- Bei offenen Lobbys fragt ein Tipp auf \u201EAnfragen\u201C direkt beim Host an. Das Code-Feld je Lobby
  entf\xE4llt, das Feld oben gilt f\xFCr alle.

## 6.22 \u2013 26. Dezember 2026

- Lobby aufger\xE4umt: Oben steht gro\xDF das Spiel, darunter \u201ESpiel wechseln\u201C und \u201EEinstellungen\u201C
  getrennt nebeneinander. Regeln und eigene Chips haben je eine Zeile in derselben Karte.
- \u201EEinladen\u201C und der Lobby-Code stehen bei den Spielern, ein Tipp auf den Code kopiert ihn.
- \xDCber \u201ESpiel starten\u201C steht, wer noch nicht bereit ist.

## 6.21.1 \u2013 25. Dezember 2026

- Die Chip-Rangliste steht nicht mehr in der Lobby\xFCbersicht. Es gibt sie weiter auf Home, im
  Profil, in der Lobby und am Tisch im Men\xFC \u22EE.

## 6.21 \u2013 25. Dezember 2026

> - Host anfragen: Bei offenen Lobbys kannst du ohne Code um Einlass bitten.
> - Die Chip-Rangliste steht nicht mehr in der Lobby\xFCbersicht, aber weiter auf Home und im
>   Profil.

- Host anfragen: Bei offenen Lobbys kann man jetzt den Host um Einlass bitten, ohne Code. Er
  sieht die Anfrage in seiner Lobby und als Mitteilung. L\xE4sst er dich rein, bist du gleich drin.

## 6.20 \u2013 25. Dezember 2026

- Profilbild antippen: Eine kleine Karte zeigt, wer das ist, und f\xFCgt die Person als Freund hinzu.
  Geht in der Lobby, bei offenen Lobbys, in allen Spielen, im Chat und in der Chip-Rangliste.
- Pleite ist man erst mit 0 Chips. Eins\xE4tze gehen ab 1 Chip, daf\xFCr gibt es Chips mit 1 und 5.
- Gro\xDFe Betr\xE4ge stehen kurz da: 12,34k, 1,25 Mio, 2 Mrd.

## 6.19 \u2013 25. Dezember 2026

- Statistik: neuer Abschnitt \u201EChips\u201C mit Gewinnen, Verlusten und Bilanz, bester und schlechtester
  Runde, h\xF6chstem Einsatz und Kontostand, Blackjack und Roulette einzeln, Pleiten und Geschenken.
  Gez\xE4hlt wird ab dieser Version; sichtbar nur f\xFCr dich selbst.

## 6.18 \u2013 25. Dezember 2026

- Chip-Rangliste: alle Spieler mit Konto, die schon einmal Blackjack oder Roulette gespielt haben,
  nach Guthaben, umschaltbar auf \u201EFreunde\u201C. Dein Platz steht als Kachel auf Home, im Profil und
  unter Multiplayer. Am Tisch \xF6ffnest du sie ganz oben im Men\xFC \u22EE, in der Lobby neben \u201EChips
  schenken\u201C.
- In den Einstellungen kannst du dich aus der Rangliste ausblenden.
- Behoben: Im Profil ragte der Knopf \u201EFreunde hinzuf\xFCgen\u201C am Handy \xFCber den Rand.

## 6.17 \u2013 25. Dezember 2026

- Blackjack hat ein eigenes Querformat f\xFCrs Handy: Der Tisch liegt links \xFCber die volle H\xF6he, das
  Bedienfeld rechts am Daumen. Die Navigation unten ist dabei ausgeblendet, zur\xFCck geht es \xFCber den
  Pfeil oben links.
- Behoben: Auch die unteren Mitspieler lassen sich bei Blackjack am Handy wieder antippen.

## 6.16.1 \u2013 25. Dezember 2026

- Blackjack: \u201EL\xF6schen\u201C und \u201EAll-in\u201C liegen jetzt im Bedienfeld bei den Chips und sind nicht mehr
  verdeckt.
- Blackjack: Allein gespielt liegt der Einsatz auf Laptop, iPad quer und kleinen Handys neben den
  Karten statt hinter Namensschild oder Bedienfeld. \u201EVerdoppeln\u201C passt am Laptop in seinen Knopf.
- Behoben: Nach einem Update konnten neue Symbole als Text erscheinen, z. B. \u201EINFO\u201C bei der
  Rennbahn. Die Icon-Schriften bekommen jetzt mit jeder \xC4nderung einen neuen Dateinamen.

## 6.16 \u2013 25. Dezember 2026

> - Chips schenken und um Chips bitten, bei Freunden und Leuten in deiner Lobby.
> - Blackjack: Kn\xF6pfe und Einsatz sind nicht mehr verdeckt.

- Chips schenken und um Chips bitten: an Freunde und an Leute in deiner Lobby. Zu finden in der
  Lobby, im Men\xFC \u22EE am Tisch, im Direktvergleich mit Freunden und im Fenster beim Bankrott. Eine
  Bitte kommt als Mitteilung an und l\xE4sst sich dort mit \u201ESchenken\u201C erf\xFCllen.
- Mindestens 10 Chips bleiben immer bei dir, G\xE4ste k\xF6nnen nicht mitmachen. Geschenkte Chips z\xE4hlen
  am Tisch nicht als Gewinn.

## 6.15 \u2013 25. Dezember 2026

- Roulette: Neben dem Tableau liegt jetzt die Rennbahn. Eine Zahl mit ihren zwei Nachbarn links und
  rechts im Kessel, 0-Spiel, Serie 0/2/3, Orphelins und Serie 5/8 setzt du mit einem Tipp.
  Gedr\xFCckt halten zeigt vorher, was gesetzt wird; das Info-Symbol darunter erkl\xE4rt alles. Der
  Knopf \u201ERennbahn\u201C oben klappt sie ein und aus.
- Roulette: Neuer Einsatz auf drei Zahlen an der Null (0/1/2 und 0/2/3), zahlt 11:1.
- Beim Antippen von Chips und anderen Kn\xF6pfen blitzt am Handy kein blaues Rechteck mehr auf.

## 6.14.5 \u2013 25. Dezember 2026

- Lobby wechseln: Wer schon in einer Lobby ist und eine Einladung annimmt, einen Link \xF6ffnet oder
  per Code beitritt, wird gefragt und wechselt dann direkt. Bisher ging das gar nicht.

## 6.14.4 \u2013 25. Dezember 2026

- Blackjack und Roulette: Die Chips passen sich deinem Guthaben an. Mit 100.000 setzt du z. B. mit
  Chips von 1.000 bis 100.000 (Blackjack bis 50.000), mit wenig Guthaben wie bisher ab 10.
- Bankrott: Die 500 neuen Chips gibt es jetzt immer um 0 Uhr (deutsche Zeit) statt nach 30 Minuten.
- Chipwerte lassen sich selbst einstellen (Regler ganz rechts), je Spiel am Ger\xE4t gemerkt.
  \u201EAutomatisch\u201C stellt sie zur\xFCck.
- Roulette: Sehr hohe Gewinne (ab rund 60 Millionen Einsatz) f\xFChren nicht mehr zu einem Fehler.

## 6.14.3 \u2013 25. Dezember 2026

- Blackjack und Roulette: Wer pleite ist (unter 10 Chips), bekommt die 500 neuen Chips erst nach
  30 Minuten statt sofort. Bis dahin setzt man aus, die anderen spielen ohne Warten weiter.
- Neues Fenster beim Bankrott: erkl\xE4rt kurz, wann es neue Chips gibt, mit Countdown und dem Weg
  zur\xFCck in die Lobby. Von dort geht es jederzeit wieder ins laufende Spiel.

## 6.14.2 \u2013 25. Dezember 2026

- Spiel w\xE4hlen: Die Regeln klappen jetzt direkt beim jeweiligen Spiel auf (Pfeil rechts), auch
  ohne es auszuw\xE4hlen. Der Block \u201EKurzregeln\u201C ganz unten in der Liste ist weg.
- Alle Bottom-Sheets: Kein Scrollen nach rechts mehr, am PC ist der untere Scrollbalken weg.

## 6.14.1 \u2013 24. Dezember 2026

- Roulette: Der ganze Tisch passt ohne Scrollen auf den Bildschirm, das Tableau nutzt die freie
  H\xF6he. Der leere Platz unter den Chips ist weg.
- Roulette: \u201EUngerade\u201C ragt nicht mehr aus seinem Feld. Hinweise beim Setzen verschieben nichts
  mehr, und im Querformat stehen die Chips neben dem Tableau.
- Roulette am Handy: Der Kessel erscheint nur noch beim Drehen gro\xDF in der Mitte. Oben ist daf\xFCr
  Platz f\xFCr alle Mitspieler; wer bereit ist, bekommt einen gr\xFCnen Haken.

## 6.14.0 \u2013 24. Dezember 2026

> - Neues Spiel: Roulette f\xFCr 1 bis 8 Spieler.
> - Chips im Konto: Gewinne und Verluste aus Blackjack und Roulette bleiben erhalten.
> - Eins\xE4tze wachsen mit deinem Guthaben, die Chipwerte kannst du selbst einstellen.
> - Wer pleite ist, bekommt um 0 Uhr 500 neue Chips.
> - Lobby wechseln geht jetzt direkt, die App fragt vorher nach.

- **Roulette** im Multiplayer (1\u20138 Spieler, europ\xE4isch mit einer Null).
  - Alle setzen gleichzeitig auf dem Tableau: Plein, Cheval, Transversale, Carr\xE9,
    Sechserreihe, Dutzend, Kolonne und die einfachen Chancen. Linien und Kreuzungen tippt man
    direkt an.
  - Gedreht wird erst, wenn alle \u201EBereit\u201C getippt haben, ohne Zeitlimit. Mit \u201E\xC4ndern\u201C kommt
    man vorher zur\xFCck.
  - Animierter Kessel: Die Kugel l\xE4uft gegen den Kessel, verliert H\xF6he, prallt ab und f\xE4llt
    ins Fach. Danach erscheinen Zahl, Gewinn und hervorgehobene Gewinnfelder.
  - \u201ER\xFCckg\xE4ngig\u201C, \u201EAlles weg\u201C und \u201ENochmal\u201C f\xFCr die Eins\xE4tze der letzten Runde. Die
    Eins\xE4tze der anderen sieht man nach ihrem \u201EBereit\u201C als farbige Punkte.
- **Konto-Chips** f\xFCr Blackjack und Roulette: Jedes Konto startet mit 1.000 Chips.
  Gewinne und Verluste bleiben im Konto, nach oben offen. Wer bankrott ist (unter 10),
  bekommt 500 Chips. G\xE4ste spielen mit 1.000 Chips, die nicht gespeichert werden.
  - Die Lobby zeigt bei Gl\xFCcksspielen oben die eigenen Chips bzw. den Gast-Hinweis.
  - Blackjack: Die Startgeld-Einstellung entf\xE4llt. Bei Bankrott gibt es 500 Chips, statt
    dass das Spiel endet. Der Endstand z\xE4hlt den Gewinn seit dem Start.
- Durak: Das Zahnrad f\xFCr die Einstellungen fehlte, deshalb war \u201ESchieben\u201C aus 6.13.0 nicht
  erreichbar. Behoben.
- Datenbank: Migration \`chips_roulette\` (Tabelle \`user_chips\`, Funktion \`my_chips\`,
  Roulette-Tabellen und -Funktionen).

## 6.13.0 \u2013 24. Dezember 2026

- Durak: neue Regel **Schieben**, in der Lobby unter den Einstellungen ein- und ausschaltbar
  (Standard aus).
  - Solange der Verteidiger noch nichts geschlagen hat, darf er eine Karte vom gleichen Wert
    wie die Angriffskarten neben die Karten auf den Tisch ziehen. Dann verteidigt der N\xE4chste
    alle Karten, und der Schiebende greift mit an.
  - Geht nur, wenn der N\xE4chste genug Karten hat und h\xF6chstens 6 Karten auf dem Tisch liegen.
    Weiterschieben geht reihum, bis jemand schl\xE4gt oder aufnimmt.
  - Direkt auf eine Angriffskarte gezogen hei\xDFt weiter schlagen.
  - Verlauf (\u201EAnna schiebt mit Pik 9 weiter an Ben\u201C), Regeln und Hilfetexte zeigen das
    Schieben nur, wenn es an ist.
  - Datenbank: Migration \`durak_schieben\` (Spalte \`transfer\`, Funktion \`durak_transfer\`,
    Lobby-Einstellung \`{"transfer": true}\`).

## 6.12.0 \u2013 24. Dezember 2026

- Neu in der Sammlung unter \u201EPunkte & Tabellen\u201C: **Wizard**, ein Spielblock f\xFCr das
  Kartenspiel.
  - 3 bis 6 Spieler in Sitzreihenfolge, Geber der ersten Runde w\xE4hlbar. Es gibt 60 / Spieler
    Runden, in Runde r werden r Karten verteilt.
  - Je Runde erst die Ansagen in Ansagereihenfolge (der Geber zuletzt), dann die Stiche.
  - Geber-Regel: Die Ansagen d\xFCrfen zusammen nicht genau die Zahl der Stiche ergeben. Beim
    Geber steht, welche Zahl er nicht sagen darf, sonst geht es nicht weiter.
  - Die Stiche m\xFCssen zusammen genau die Kartenzahl ergeben.
  - Punkte: richtig angesagt 20 plus 10 je Stich, falsch \u221210 je Stich daneben.
  - Tabelle mit Stand, Ansage/Stichen und Punkten je Runde, am Ende der Endstand mit Siegern.
  - Letzte Runde korrigieren und neues Spiel mit denselben Spielern.
  - Gespeichert auf dem Ger\xE4t und mit Konto im Konto. Migration \`wizard_tabelle\` erlaubt daf\xFCr
    den Schl\xFCssel \`wizard\` in \`user_app_state\`.

## 6.11.3 \u2013 24. Dezember 2026

- Durak: Aufnehmen ruckelt nicht mehr.
  - Die Karten werden jetzt als fertige Bilder (WebP) gezeigt statt als eingebettete
    Vektorgrafik. Beim Aufnehmen vieler Bildkarten hing die Seite vorher f\xFCr einen Moment.
    Gemessen mit gedrosselter CPU: das l\xE4ngste Bild 0,3 statt 1,8 Sekunden.
  - Alle Kartenbilder werden beim \xD6ffnen des Spiels vorgeladen.
  - Nach dem Tippen auf \u201EAufnehmen\u201C zeigt der Tisch sofort \u201ENimmt auf\u201C, ohne auf den Server
    zu warten.

## 6.11.2 \u2013 24. Dezember 2026

- Durak: Karten mit deutlich runderen Ecken und eigenem hellem Rand. Das Kartenbild sitzt mit
  etwas Luft darin, sodass die Eckzeichen von Bube, Dame und K\xF6nig nicht mehr am Rand kleben
  oder abgeschnitten werden.

## 6.11.1 \u2013 24. Dezember 2026

- Durak: Die Karten sind jetzt ein echtes klassisches Blatt, mit gedruckten Zahlenkarten,
  Bildkarten mit Bube, Dame und K\xF6nig und roter R\xFCckseite mit wei\xDFem Rand. Die Bilder stammen
  aus SVG-cards (LGPL 2.1), Hinweis unter Lizenzen & Quellen.
- Die F\xE4cher der Mitspieler zeigen die gleiche rote R\xFCckseite.

## 6.11.0 \u2013 24. Dezember 2026

> - Durak mit echtem klassischem Kartenblatt und runderen Ecken.
> - Aufnehmen vieler Karten ruckelt nicht mehr.

- Durak: neues, detailliertes Kartenblatt im klassischen Stil.
  - Vorderseiten auf cremewei\xDFem Papier mit Eckzeichen B, D, K, A.
  - Zahlenkarten mit den Farbsymbolen wie gedruckt, Ass mit verziertem Ring.
  - Bube, Dame und K\xF6nig als gezeichnete Doppelbilder in Rot, Blau und Gold.
  - R\xFCckseite mit rotem Gitter, wei\xDFem Rand und Rosette, auch in den F\xE4chern der Mitspieler.
  - Auf kleinen Tischkarten sind die Eckzeichen gr\xF6\xDFer.
- Spielbildschirm: Der Tisch liegt in einer eigenen Ebene unter der Kopfzeile, sodass keine
  Schilder oder Karten mehr dar\xFCber gezeichnet werden.

## 6.10.3 \u2013 24. Dezember 2026

- Kartenspiele am Bogentisch (Durak, Uno, Skip-Bo, Flip 7, Nimm 6): Kein Mitspieler-Schild
  ragt mehr \xFCber die Kopfzeile, auch nicht der einzige Gegner bei 2 Spielern.
- Durak: Eine zweite Reihe Angriffskarten w\xE4chst nach oben. Die erste Reihe, der Stapel und
  die Ablage bleiben stehen, nichts springt mehr. Auf dem Handy sitzt die Mitte daf\xFCr etwas
  tiefer.

## 6.10.2 \u2013 24. Dezember 2026

- Durak, besserer Ablauf:
  - Gelegt wird nur noch durch Ziehen, und die ganze Spielfl\xE4che nimmt Karten an. Beim
    Verteidigen z\xE4hlt die n\xE4chste offene Angriffskarte. Antippen gibt nur einen Hinweis
    (mit der Tastatur geht Ausw\xE4hlen und Best\xE4tigen weiter).
  - Niemand wird mehr automatisch \u201Efertig\u201C, nur weil er nichts Passendes hat: Jeder Angreifer
    entscheidet selbst. Der Angreifer hat daf\xFCr den Knopf \u201EAngriff beenden\u201C und kann schon
    nach der ersten Karte aufh\xF6ren. Nimmt der Verteidiger auf, d\xFCrfen die anderen weiter
    zulegen, bis alle fertig sind.
  - Ende eines Angriffs: Der Tisch bleibt kurz mit \u201EAlles geschlagen!\u201C bzw. \u201EAnna nimmt 4
    Karten auf\u201C stehen, erst dann fliegen die Karten weg und alle ziehen nach.
  - Regeln und Hilfetexte angepasst.
- Datenbank: \`_durak_settle\` meldet nur noch fertig, wer keine Karte mehr hat oder wenn nichts
  mehr gelegt werden darf.

## 6.10.1 \u2013 24. Dezember 2026

- Lobby einladen: Die vier Kn\xF6pfe stehen jetzt wie im Teilen-Men\xFC als runde Symbole mit
  kurzer Beschriftung (Teilen, Link, Code, QR-Code) statt als ungleich hohe Kacheln; offener
  QR-Code bekommt einen Ring.

## 6.10.0 \u2013 24. Dezember 2026

> - Lobby einladen per QR-Code, Link und Code f\xFChren direkt in die Lobby.
> - Durak: Karten legst du durch Ziehen, jeder Angreifer entscheidet selbst, wann er fertig ist.
> - Mitspieler-Schilder ragen nicht mehr \xFCber die Kopfzeile.

- Lobby einladen: neuer vierter Knopf **QR-Code**. Er zeigt einen QR-Code mit dem
  Einladungslink und darunter den Lobby-Code; zum Scannen mit der Handykamera.
- Einladungslink und QR-Code f\xFChren jetzt direkt in die Lobby: Mit Konto (oder als Gast mit
  laufender Sitzung) tritt man sofort bei. G\xE4ste ohne Sitzung geben vorher ihren Namen ein;
  wer schon in einer Lobby ist, wechselt nicht ungefragt.

## 6.9.1 \u2013 24. Dezember 2026

- Alle Fenster, die von unten kommen (Spiel w\xE4hlen, Einladen, Chat, Verlauf, Infos usw.):
  Griff und Titelzeile mit \u201EFertig\u201C bzw. \u2715 bleiben beim Scrollen oben stehen, der Inhalt
  l\xE4uft darunter durch. Am Griff oder an der Titelzeile l\xE4sst sich jedes Fenster nach unten
  wegziehen; ein kurzer Zug federt zur\xFCck.

## 6.9.0 \u2013 24. Dezember 2026

> - Neues Spiel: Durak f\xFCr 2 bis 6 Spieler.
> - Fenster von unten lassen sich am Griff wegziehen, die Titelzeile bleibt beim Scrollen
>   stehen.

- Neues Multiplayer-Spiel **Durak** (2\u20136 Spieler, 36 Karten). Angreifen, verteidigen,
  zulegen und aufnehmen; Trumpf steht dauerhaft oben rechts, der Stapel mit der
  Trumpfkarte quer darunter in der Mitte.
- Eigene Hand im F\xE4cher: Karte antippen und noch einmal tippen bzw. auf den Tisch oder
  auf eine Angriffskarte ziehen. Ohne Hervorheben spielbarer Karten; ein falscher Zug
  bekommt nur eine kurze Meldung.
- Sortierung der Hand im \u22EE-Men\xFC: nach Farbe, nach Wert (Trumpf jeweils rechts) oder eigene
  Reihenfolge per Ziehen in der Hand.
- Hilfetexte beim ersten Spiel, danach von selbst aus (im \u22EE-Men\xFC wieder einschaltbar).
- Datenbank: Durak-Tabellen und -Funktionen, Wertung im Spieleabend und in der Statistik.

## 6.8.0 \u2013 23. Dezember 2026

- Imposter: In der Lobby gibt es \u201ENur ein Handy? Lokal spielen\u201C und in den Einstellungen die Spielweise \u201EJeder sein Handy\u201C / \u201EEin Handy f\xFCr alle\u201C. Der Wechsel schlie\xDFt die Lobby und \xFCbernimmt Kategorie, Hilfen und Imposter-Anzahl in die lokale Version (ohne Ranking-Punkte).

## 6.7.1 \u2013 9. Dezember 2026

- Admin-Aktivit\xE4t: Schalter \u201EMeine Admin-Konten ausblenden\u201C rechnet alle Admin-Konten aus den Zahlen heraus (standardm\xE4\xDFig an, merkt sich das Ger\xE4t).

## 6.7.0 \u2013 9. Dezember 2026

> - F\xFCr Admins: neue \xDCbersicht, wie die App genutzt wird, nur mit Zahlen und ohne Namen.

- Admin: neuer Bereich **Aktivit\xE4t** ganz oben \u2013 anonyme \xDCbersicht, wie die App genutzt wird.
  Kacheln f\xFCr Konten, gerade online, Anmeldungen, Spieler, Partien, Lobbys, Chat und
  Freundschaften; Partien je Tag (14 Tage), beliebteste Spiele (30 Tage) und wie viele Konten
  welches Werkzeug nutzen. Nur Zahlen, keine Namen; es werden keine zus\xE4tzlichen Daten erhoben.
- Datenbank: \`admin_activity_stats()\` (nur f\xFCr Admins).
- Datenschutzerkl\xE4rung: Absatz zur zusammengefassten Auswertung erg\xE4nzt.

## 6.6.0 \u2013 8. Dezember 2026

- Ankunftsplaner (Auto): neue Zeile \u201EIns Bett gehen\u201C ganz oben im Zeitplan \u2013 Weckzeit minus
  Schlafdauer, mit \u201EVortag\u201C, wenn es am Abend davor ist. In den Einstellungen (Regler oben
  rechts) l\xE4sst sie sich an- und ausschalten; die Schlafdauer ist einstellbar (Standard 8 Std.,
  halbe Stunden m\xF6glich) und wird im Konto gespeichert.

## 6.5.2 \u2013 7. Dezember 2026

- \u201EZur\xFCck\u201C beim Scrollen ohne Glas-Leiste: Der Zur\xFCck-Link schwebt als kleine Glas-Pille unter
  der Kopfzeile, die Kn\xF6pfe rechts als Glas-Kreise. Dazwischen bleibt der Inhalt sichtbar und
  antippbar; die Kopfzeile sieht wieder aus wie vorher.

## 6.5.1 \u2013 7. Dezember 2026

- \u201EZur\xFCck\u201C bleibt beim Scrollen stehen: Die Zeile mit dem Zur\xFCck-Link und den Kn\xF6pfen oben
  rechts dockt direkt unter der Kopfzeile an und bekommt dasselbe Glas, sodass man von jeder
  Stelle der Seite zur\xFCck kann. Gilt f\xFCr alle Unterseiten (Sammlung, Ranking, Profil,
  Einstellungen, Rechtliches, Lobby).

## 6.5.0 \u2013 7. Dezember 2026

> - F1-Strecken: Reifenmischungen mit Farben und optimaler Temperatur.
> - \u201EZur\xFCck\u201C bleibt beim Scrollen erreichbar.

- F1-Strecken: Im i oben rechts klappen die Reifenmischungen auf. Jede Mischung steht mit
  einem kleinen Reifen in ihrer Farbe da (Soft rot, Medium gelb, Hard wei\xDF), dazu die C-Nummer
  und die optimale Temperatur aus den F1-26-Spieldaten.
- Seitenk\xF6pfe: \u201EZur\xFCck\u201C und die runden Kn\xF6pfe oben rechts scrollen auf iPhone und iPad unter
  der Kopfzeile durch, statt beim Scrollen \xFCber ihr stehen zu bleiben.

## 6.4.2 \u2013 7. Dezember 2026

- Setup einf\xFCgen: Der Reifendruck wird auch erkannt, wenn er beim Kopieren mit Leerzeichen,
  \u201E/\u201C oder Komma ankommt (z. B. \u201E27.0 20.5\u201C, \u201E27.0 / 20.5\u201C, \u201E27,0-20,5\u201C).

## 6.4.1 \u2013 7. Dezember 2026

- F1-Streckendetail aufger\xE4umt: Die Setups (Qualifying und Rennen nebeneinander) stehen jetzt
  unter den m\xF6glichen Strategien und f\xFCr alle sichtbar. Ohne eigenes Renn-Setup steht dort das
  Basis-Setup der Strecke (\u201EBasis\u201C); eigene Setups einf\xFCgen geht weiterhin angemeldet.
- Die feste Fahrzeug-Setup-Karte ist weg. Allgemeine Infos (Reifenmischungen, Runden im
  50-%-Rennen, gute Q-Zeit) \xF6ffnen sich \xFCber das i oben rechts.
- Bremsen erscheinen \xFCberall als \u201EDruck/Balance\u201C (z. B. 100/57), wie bei den Streckenwerten.

## 6.4.0 \u2013 7. Dezember 2026

> - F1-Strecken: eigene Setups aus Discord einf\xFCgen und Qualifying und Rennen vergleichen.
> - Streckendetail aufger\xE4umt, allgemeine Infos stecken hinter dem i.

- F1-Strecken: **Meine Setups**. Im Streckendetail \xFCber das Einf\xFCgen-Symbol oben rechts ein
  Setup aus Discord reinkopieren und Qualifying oder Rennen w\xE4hlen. Die App liest Aero,
  Differential, Geometrie, Aufh\xE4ngung, Bremsen und Reifendruck (2 Werte vorne/hinten, 4 Werte je
  Reifen), auch aus der einzeiligen Vorschau samt Name davor; Text dahinter bleibt als Notiz.
- Quali und Rennen stehen nebeneinander, abweichende Werte sind hervorgehoben. Jeder
  Angemeldete hat eigene Setups, nur f\xFCr sich sichtbar (gespeichert mit den pers\xF6nlichen
  Streckenwerten).

## 6.3.2 \u2013 7. Dezember 2026

- Einheitliche Kopfzeile auf allen Unterseiten: \u201E\u2039 Sammlung\u201C (bzw. \u201E\u2039 Strecken\u201C) in Blau mit
  Chevron, wie schon in Routen-Check, Bauplaner und Profil. Umgestellt: Ankunftsplaner,
  F1-Strecken samt Streckendetail, Paddle Tabelle, Rennergebnisse und Brettspiel-Ranking.
- Einstellungen, Bearbeiten und Kartenaktionen sitzen jetzt rechts in derselben Zeile wie
  \u201EZur\xFCck\u201C, als runde, get\xF6nte Kn\xF6pfe (Tippfl\xE4che 44 px, federn beim Dr\xFCcken).

## 6.3.1 \u2013 7. Dezember 2026

- Tab-Leiste: beim Wechsel zwischen den Tabs gleitet die Pille nur noch einmal zum neuen Tab.
  Vorher lag ein Bild der alten Leiste dar\xFCber (auf dem iPad sprang die Pille hin, zur\xFCck und
  wieder hin). Zwischen Tabs blendet sich die neue Seite jetzt selbst ein.

## 6.3.0 \u2013 5. Dezember 2026

> - Vibration bei jedem Tippen, jetzt auch auf iPhone und iPad.
> - Einheitliche Kopfzeile auf allen Unterseiten.
> - Der Wechsel zwischen den Tabs l\xE4uft ruhiger.

- Haptisches Feedback \xFCberall, wie die System-Haptik am Handy: jede Taste, jeder Link, Tab,
  Schalter und \u201EZur\xFCck\u201C gibt einen kurzen Tick (12 ms). Erfolgsmeldungen enden mit einem
  Doppel-Tick, Fehler mit einem kr\xE4ftigeren Impuls.
- Auf dem iPhone und iPad (ab iOS 18) gibt es jetzt \xFCberhaupt Haptik \u2013 Safari kennt keine
  Web-Vibration, die App nutzt daf\xFCr die System-Haptik eines unsichtbaren Schalters.
- Spielz\xFCge vibrieren nicht mehr doppelt (Taste und Zug), der Zug-Tick ist k\xFCrzer.
- Einstellung \u201EVibration\u201C gilt f\xFCr alles und erscheint jetzt auch auf dem iPhone.

## 6.2.3 \u2013 4. Dezember 2026

- Neues Logo \u201EF\xE4cher\u201C: drei Karten, vorne der Stern, auf Magenta \u2013 im Header, auf der
  Anmeldeseite, als App-Icon (iPhone, Android, Desktop), im Browser-Tab und als wei\xDFe
  Silhouette bei Push-Nachrichten. Alle Dateien entstehen aus \`scripts/make-icons.mjs\`.
- Alte, nicht mehr genutzte Logo-Dateien entfernt.

## 6.2.2 \u2013 3. Dezember 2026

Bewegung nach den UX- und Animationsregeln des neuen Skills \`ux-motion\` (Aussehen unver\xE4ndert):

- Listen, die nachgeladen werden (Lobbys, Freunde, Anfragen, Statistik), erscheinen kurz
  gestaffelt statt auf einmal.
- Die Zahl an Glocke und Lobby-Chat poppt bei jeder neuen Mitteilung kurz auf.
- Erfolgs-Hinweise enden mit einem Haken, der hineinfedert.
- Mitteilung wegwischen: hinter der L\xF6schschwelle folgt die Zeile mit Widerstand
  (Gummiband).
- Kleine Kn\xF6pfe (Einstellungen in der Lobby, Annehmen/Zur\xFCckziehen, \u201EAlle\u201C) haben eine
  gr\xF6\xDFere Tippfl\xE4che, ohne anders auszusehen.

## 6.2.1 \u2013 3. Dezember 2026

- Tab-Leiste: beim Wechsel zwischen den Tabs (sichtbar bei Home und Profil) blitzt keine
  eckige Fl\xE4che mehr hinter den runden Enden auf. Der Glas-Filter der Leiste ist daf\xFCr nur
  w\xE4hrend des Seitenwechsels aus; davor und danach sieht sie genau gleich aus.
- Tippfehler im Offline-Hinweis korrigiert.

## 6.2.0 \u2013 3. Dezember 2026

> - Neues Logo mit drei Karten.
> - Listen, Hinweise und Mitteilungen bewegen sich weicher.
> - In der Tab-Leiste blitzt nichts mehr auf.

- Kleine Text\xE4nderung im Offline-Hinweis (\xFCber \`npm run ship\` ohne Angabe ver\xF6ffentlicht,
  daher Minor statt Patch).

## 6.1.1 \u2013 3. Dezember 2026

- Hinter den Mitteilungen wird die Seite wie bei den Sheets unscharf, nicht nur dunkler.
- Tab-Leiste: beim Antippen von Home und Profil blitzt kein eckiges Rechteck mehr \xFCber den
  runden Enden auf.

## 6.1.0 \u2013 3. Dezember 2026

> - Mitteilungen fahren als Fenster von oben herein, die Seite darunter bleibt stehen.

- Mitteilungen fahren als Panel von oben \xFCber die aktuelle Seite, statt eine eigene Seite zu
  \xF6ffnen. Schlie\xDFen mit \u201EZur\xFCck\u201C, durch Hochwischen am Griff, Tippen daneben oder die
  Zur\xFCck-Taste. Die Seite darunter bleibt, wo sie war \u2013 samt Scrollposition und Tab-Leiste.
- Links auf die Mitteilungen (Hinweise, Push-Nachrichten, \u201EAlle\u201C auf dem Homescreen) \xF6ffnen
  das Panel; direkt aufgerufen liegt der Homescreen darunter.

## 6.0.3 \u2013 3. Dezember 2026

- Der Banner \u201ENeue Version verf\xFCgbar\u201C oben ist weg; er hat die Seite nach unten geschoben und
  doppelt zur Mitteilung mit \u201ENeu laden\u201C angezeigt, die bleibt. In den Einstellungen steht
  unter \u201EStatus\u201C, wenn eine neue Version bereitliegt.

## 6.0.2 \u2013 3. Dezember 2026

- \u201EZur\xFCck\u201C in Mitteilungen, Einstellungen und Push-Einstellungen f\xFChrt zur Seite, von der
  man kam, statt immer zum Homescreen bzw. Profil. Direkt ge\xF6ffnet (Link, Push-Nachricht)
  geht es wie bisher zur Standard-Seite.

## 6.0.1 \u2013 3. Dezember 2026

- Homescreen aktualisiert: \u201ENeu in 6.0\u201C statt des veralteten Entwicklungsstands, Hilfetexte
  auf dem aktuellen Stand (Am Tisch spielen, Routen-Check, Freunde, Mitteilungen).

## 6.0.0 \u2013 3. Dezember 2026

> - Freunde: Anfragen direkt im Profil und ein Direktvergleich.
> - Tischtennis und Imposter lokal werden im Konto gespeichert.
> - \u201EZur\xFCck\u201C f\xFChrt zu der Seite, von der du kamst.

Das gro\xDFe Aufr\xE4um-Release: Freunde komplett, alle Werkzeuge im Konto und ein neues
Versionsschema.

**Freunde**

- Offene Anfragen direkt im Profil: eingehende annehmen oder ablehnen, gesendete
  zur\xFCckziehen (bisher nur \xFCber die Mitteilungen).
- Direktvergleich: Ein Tipp auf einen Freund zeigt, wie viele Online-Spiele ihr zusammen
  gespielt habt, wer wie oft gewonnen hat und wie es je Spiel steht.

**Alles im Konto**

- Tischtennis-Z\xE4hler, Tischtennis-Turnier und die Spielerliste von Imposter lokal werden
  mit Konto gespeichert, wie schon Paddle Tabelle und Ankunftsplaner \u2013 auf jedem Ger\xE4t
  gleich und nicht mehr weg, wenn die Browserdaten gel\xF6scht werden. Ohne Konto bleibt alles
  wie bisher auf dem Ger\xE4t.

**Release & Doku**

- Neues Versionsschema mit Patch-, Minor- und Major-Releases (siehe oben); diese \xDCbersicht.
- README auf den aktuellen Stand gebracht.

## Vor 6.0

Aus der Git-Geschichte nachgetragen. Es fehlen Versionen ohne sichtbare \xC4nderung.

## 5.78 \u2013 3. Dezember 2026

- Sammlung: auf- und zugeklappte Abschnitte bleiben nach dem Neuladen, wie sie waren.

## 5.77 \u2013 1. Dezember 2026

- Lobby: Einstellungen des Spiels in einem eigenen Fenster.

## 5.76 \u2013 1. Dezember 2026

- Neue Spiele: Imposter und Werw\xF6lfe.
- Imposter lokal: Ein Handy geht reihum, ganz ohne Lobby.

## 5.75 \u2013 1. Dezember 2026

- iPhone: Die Statusleiste ist durchsichtig, die App reicht bis ganz nach oben.

## 5.74 \u2013 1. Dezember 2026

- Kniffel: Bedienfeld als Karte neben dem Block.
- Hinweis auf eine neue Version auch im Spiel.

## 5.73 \u2013 1. Dezember 2026

- Spieltische: feste Kopfleiste, oben ist in Safari nichts mehr unscharf.

## 5.72 \u2013 1. Dezember 2026

- Spieltische: kein unscharfer Rand \xFCber dem Kopf auf dem iPad.

## 5.71 \u2013 1. Dezember 2026

- Kniffel auf dem iPad quer: Block oben, W\xFCrfel unten, dazu eine fl\xFCssigere W\xFCrfel-Animation.

## 5.70 \u2013 1. Dezember 2026

- Mitteilungen vom Routen-Check sind je nach Lage gr\xFCn, orange oder rot.

## 5.69 \u2013 30. November 2026

- Routen-Check richtet sich auf Wunsch nach dem Stundenplan aus Rapla.

## 5.68 \u2013 25. November 2026

- Routen-Check: Routen lassen sich pausieren, f\xFCr Tage, eine Woche, eine eigene Dauer oder
  dauerhaft.

## 5.67 \u2013 23. November 2026

- Der GT7-Tracker f\xFCr Admins ist wieder entfernt.

## 5.66 \u2013 19. November 2026

- Safari: Tab-Leiste und Kopfzeile bleiben nach dem Seitenwechsel an ihrem Platz.

## 5.64 \u2013 17. November 2026

- Routen-Check: Der ganze Status-Kasten \xF6ffnet die Karte.
- GT7-Tracker f\xFCr Admins meldet neue Autos beim H\xE4ndler.

## 5.63 \u2013 17. November 2026

- Routen-Check erkennt Staus zuverl\xE4ssiger und zeigt Meldungen an der richtigen Stelle.

## 5.62 \u2013 12. November 2026

- Routen-Check zeigt die Strecke auf der Karte, und du kannst sie anpassen.

## 5.61 \u2013 10. November 2026

- Neues Werkzeug: Routen-Check f\xFCr Stau, Baustellen und Sperrungen.

## 5.60 \u2013 10. November 2026

- Mitteilungen l\xF6schen: weich animiert und mit \u201ER\xFCckg\xE4ngig\u201C.

## 5.59 \u2013 10. November 2026

- GT7-Tracker f\xFCr Admins: H\xE4ndler, Merkliste und Mitteilungen.

## 5.58 \u2013 6. November 2026

- W\xFCrfel: Sp\xE4tere W\xFCrfe brechen nicht mehr mittendrin ab.

## 5.57 \u2013 6. November 2026

- Kniffel quer: Der Becher wirft seitlich auf den Block.

## 5.56 \u2013 6. November 2026

- Lobby-Chat mit Lesebest\xE4tigungen.

## 5.55 \u2013 6. November 2026

- Mensch \xE4rgere dich nicht: zur\xFCck zum urspr\xFCnglichen Holzbrett.

## 5.54 \u2013 6. November 2026

- Mensch \xE4rgere dich nicht: neues Brett und neue Figuren.

## 5.53 \u2013 6. November 2026

- Weniger Akkuverbrauch: Deko und Spielhinweise ruhen, wenn nichts passiert.

## 5.52 \u2013 6. November 2026

- Kniffel und Mensch \xE4rgere dich nicht: W\xFCrfeln geht schneller, Kniffel quer als Leiste.
- Chat-Nachrichten erscheinen im Spiel als Blase am Chat-Knopf.

## 5.51 \u2013 5. November 2026

- Fehler nach Updates behoben, wenn man in Safari ohne Konto spielte.

## 5.50 \u2013 5. November 2026

- Bauplaner: Schematic-Dateien importieren und reine Materiallisten.

## 5.49 \u2013 5. November 2026

- Ankunftsplaner: Uni-Ansicht mit Rapla-Stundenplan (nur Admins).

## 5.48 \u2013 5. November 2026

- Bauplaner: Der Import zeigt Fehlerstellen und repariert sie.

## 5.47 \u2013 5. November 2026

- Bauplaner: Steuerung im 3D-Fenster repariert.

## 5.46 \u2013 5. November 2026

- Bauplaner: Das Wiki \xF6ffnet sich mit einem Wisch.

## 5.45 \u2013 5. November 2026

- Bauplaner: Hinweise nur bei seltenen Bl\xF6cken, Links ins Minecraft Wiki.

## 5.44 \u2013 5. November 2026

- Bauplaner: Cottage als Beispiel, Zoom, Ma\xDFlinien und Steuerung im 3D-Fenster.

## 5.43 \u2013 4. November 2026

- Bauplaner aufger\xE4umt.

## 5.42 \u2013 4. November 2026

- Bauplaner: Minecraft-Schrift und XP-Leiste.

## 5.41 \u2013 4. November 2026

- Bauplaner: Videos als Vorlage und mehr Formen f\xFCr Details.

## 5.40 \u2013 4. November 2026

- Neues Werkzeug: Bauplaner, um Bauwerke Ebene f\xFCr Ebene nachzubauen.

## 5.39 \u2013 29. Oktober 2026

- Neues Spiel: Mensch \xE4rgere dich nicht.

## 5.38 \u2013 29. Oktober 2026

- Fenster haben die richtige Breite.

## 5.37 \u2013 29. Oktober 2026

- Lobby \xFCberarbeitet, der Chat filtert unpassende W\xF6rter.

## 5.36 \u2013 29. Oktober 2026

- Lobby-Chat neu gestaltet und \xFCber den Kopf der Seite erreichbar.

## 5.34 \u2013 29. Oktober 2026

- Lobby-Chat mit Spielvorschl\xE4gen und Reaktionen im Spiel.
- Kniffel: Joker-Regel f\xFCr einen weiteren Kniffel.
- Ein Spiel l\xE4sst sich abbrechen, ohne dass es z\xE4hlt.

## 5.33 \u2013 28. Oktober 2026

- Tab-Leiste unten ist kompakter.

## 5.32 \u2013 28. Oktober 2026

- Weihnachten und Halloween: Der ganze Tisch ist geschm\xFCckt.

## 5.31 \u2013 28. Oktober 2026

- Schnee auf der Tab-Leiste, eigene Deko f\xFCr den Kniffelblock.

## 5.30 \u2013 28. Oktober 2026

- Tisch-Deko in allen Spielen.

## 5.29 \u2013 28. Oktober 2026

- Deko f\xFCr alle: Weihnachten und neu Halloween, auch in den Spielen.

## 5.28 \u2013 28. Oktober 2026

- Kniffel: Am Ende wird Zeile f\xFCr Zeile abgerechnet.

## 5.27 \u2013 28. Oktober 2026

- Kniffel: Die Summen erscheinen erst am Spielende.

## 5.26 \u2013 28. Oktober 2026

- Kniffel: Punktevorschau, und Streichen muss man best\xE4tigen.

## 5.25 \u2013 28. Oktober 2026

- Weniger Hilfen bei Nimm 6, Kniffel und Skyjo.
- Kniffel mit Abrechnung am Ende.

## 5.24 \u2013 28. Oktober 2026

- Kleine Korrektur an den Spieltischen.

## 5.23 \u2013 27. Oktober 2026

- Neues Design \u201ESpieleabend\u201C f\xFCr die ganze App.

## 5.21 \u2013 27. Oktober 2026

- Erste Weihnachtsdeko, zun\xE4chst nur f\xFCr Admins.

## 5.20 \u2013 23. Oktober 2026

- Neues Spiel: Kniffel.

## 5.19 \u2013 19. Oktober 2026

- Skyjo: Animation, wenn eine Spalte verschwindet.

## 5.18 \u2013 19. Oktober 2026

- Blackjack ohne H\xF6chsteinsatz.
- Skyjo: Der Host kann abwesende Spieler \xFCberspringen.

## 5.17 \u2013 14. Oktober 2026

- Fehler bei Skyjo und Flip 7 behoben.

## 5.16 \u2013 14. Oktober 2026

- Neues Spiel: Skyjo.

## 5.15 \u2013 14. Oktober 2026

- Nimm 6: neue Regeln und Animationen.

## 5.13 \u2013 14. Oktober 2026

- Neues Spiel: Nimm 6.

## 5.12 \u2013 14. Oktober 2026

- Blackjack l\xE4uft langsamer, damit man mitkommt.
- Flip 7: Karten liegen besser sichtbar.

## 5.11 \u2013 10. Oktober 2026

- Neues Spiel: Blackjack.

## 5.10 \u2013 10. Oktober 2026

- Mitteilungen kommen auch nach einem Verbindungsabbruch wieder an.

## 5.9 \u2013 10. Oktober 2026

- Flip 7: neues Kartendesign, Aufdecken mit Animation und Ziel ausw\xE4hlen.

## 5.8 \u2013 10. Oktober 2026

- Men\xFC bei beigetretenen Spielern repariert.

## 5.7 \u2013 9. Oktober 2026

- Lobby neu aufgebaut: Spiel w\xE4hlen und einladen in eigenen Fenstern, Start erst, wenn alle bereit
  sind.
- Neues Werkzeug: Tischtennis mit Punktez\xE4hler und Turnier.

## 5.6 \u2013 9. Oktober 2026

- Sieger des Abends: Die Lobby z\xE4hlt Siege und ehrt am Ende die Besten.

## 5.5 \u2013 9. Oktober 2026

- Unpassende Namen werden abgelehnt.
- \u201ESo funktioniert's\u201C erkl\xE4rt die App auf dem Homescreen.

## 5.4 \u2013 9. Oktober 2026

- Uno wird ohne Punkte gespielt, es z\xE4hlen nur noch die Karten.
- Flip 7: \xFCberarbeiteter Tisch.

## 5.3 \u2013 8. Oktober 2026

- T\xF6ne und Vibration im Spiel, einstellbar.

## 5.2 \u2013 8. Oktober 2026

- Online spielen: Lobbys mit Flip 7, Skip-Bo und Uno, dazu Monopoly \xFCber richup.io.
- Ohne Konto als Gast mitspielen.
- Neue Werkzeuge: F1 Strategie, Rennergebnisse und Ankunftsplaner mit Zugverbindungen.
- Freunde, Statistik und Push-Nachrichten.
- Als App installierbar, mit hellem und dunklem Design.

## 3.0 \u2013 18. September 2026

- Konto: registrieren, anmelden und Ranking-Spiele speichern.
- Neues Werkzeug: Paddle Tabelle mit Schulden.
- Mitteilungen.

## 2.0 \u2013 11. September 2026

- Spieleliste mit Suche, daraus wurde die Sammlung.

## 1.2 \u2013 11. September 2026

- Die Anf\xE4nge: Brettspiel-Ranking mit Rundenz\xE4hler, Navigation unten und eine Profilseite.
`;var ee=/^## (\d+(?:\.\d+)+) – (.+)$/;function Q(i){let n=[],e=null,t=null,s=!1,c=(o,u)=>{t={kind:o,text:u},e?.blocks.push(t)};for(let o of i.split(/\r?\n/)){if(o.startsWith(`#`)){let m=ee.exec(o);e=m?{version:m[1],date:m[2],summary:[],blocks:[]}:null,e&&n.push(e),t=null,s=!1;continue}if(!e)continue;let u=o.replace(/[*`]/g,``).trim();if(o.startsWith(`>`)){let m=u.slice(1).trim();m.startsWith(`- `)?e.summary.push(m.slice(2)):e.summary.push(`${e.summary.pop()} ${m}`)}else if(!u)t=null;else if(o.startsWith(`- `))s=/^- Datenbank\b/.test(u),s||c(`item`,u.slice(2));else{if(s&&o.startsWith(` `))continue;/^\s+- /.test(o)?(s=!1,/^- Datenbank\b/.test(u)?t={kind:`sub`,text:u}:c(`sub`,u.slice(2))):t?t.text+=` `+u:c(o.startsWith(`**`)?`heading`:`text`,u)}}return n}function q(i){let n=[];for(let e of i){let t=e.version.split(`.`).slice(0,2).join(`.`),s=n.at(-1);s?.version!==t&&(s={version:t,date:e.date,summary:[],releases:[]},n.push(s)),s.releases.push(e),e.summary.length&&(s.summary=e.summary)}return n}var ne=[`strip`];var ie=i=>[i];var X=i=>({$implicit:i});var te=(i,n)=>n.label;var P=(i,n)=>n.version;function re(i,n){if(i&1){let e=uM();oc(0,`button`,20),Ic(`click`,function(){let s=vg(e).$implicit,c=lM();return Dg(c.select(s.from))}),PM(1),Bf()}if(i&2){let e=n.$implicit,t=n.$index,s=lM();Dr(`aria-pressed`,s.era()===t),_b(),Qf(` `,e.label,` `)}}function ae(i,n){if(i&1){let e=uM();oc(0,`button`,21),Ic(`click`,function(){let s=vg(e).$index,c=lM();return Dg(c.select(s))}),oc(1,`strong`),PM(2),Bf(),oc(3,`span`),PM(4),Bf()()}if(i&2){let e=n.$implicit,t=n.$index,s=lM();Dr(`aria-pressed`,s.index()===t),_b(2),wD(e.version),_b(2),wD(e.date.replace(` 2026`,``))}}function se(i,n){if(i&1&&(oc(0,`p`,24),PM(1),Bf()),i&2){let e=n.$implicit;_b(),wD(e)}}function le(i,n){if(i&1&&(oc(0,`details`)(1,`summary`)(2,`strong`),PM(3),Bf(),oc(4,`span`),PM(5),Bf(),oc(6,`mat-icon`,6),PM(7,`expand_more`),Bf()(),aD(8,22),Bf()),i&2){let e=n.$implicit;lM(3);let t=hM(36);_b(3),wD(e.version),_b(2),wD(e.date.replace(` 2026`,``)),_b(3),oD(`ngTemplateOutlet`,t)(`ngTemplateOutletContext`,ZM(4,X,e))}}function de(i,n){if(i&1&&(oc(0,`div`,23),nM(1,se,2,1,`p`,24,eM),Bf(),oc(3,`h3`),PM(4,`Einzelne Updates`),Bf(),oc(5,`div`,25),nM(6,le,9,6,`details`,null,P),Bf()),i&2){let e=lM().$implicit;_b(),rM(e.summary),_b(5),rM(e.releases)}}function ue(i,n){if(i&1&&aD(0,22),i&2){let e=lM().$implicit;lM();let t=hM(36);oD(`ngTemplateOutlet`,t)(`ngTemplateOutletContext`,ZM(2,X,e.releases[0]))}}function oe(i,n){if(i&1&&(oc(0,`div`,19),K_(1,de,8,0)(2,ue,1,4,`ng-container`,22),Bf()),i&2){let e=n.$implicit;_b(),J_(e.releases.length>1?1:2)}}function he(i,n){if(i&1&&(oc(0,`p`),PM(1),Bf()),i&2){let e=n.$implicit;Zf(e.kind),_b(),wD(e.text)}}function ce(i,n){if(i&1&&(oc(0,`div`,23),nM(1,he,2,3,`p`,26,eM),Bf()),i&2){let e=n.$implicit;_b(),rM(e.blocks)}}var J=class i{injector=h(he$1);strip=Y2.required(`strip`);groups=q(Q($));index=ee$1(0);group=Sc(()=>this.groups[this.index()]);eras=[{label:`Version 6`,from:0},{label:`Version 5`,from:this.firstOf(`5.`)},{label:`Anfänge`,from:this.firstOf(`3.`)}];era=Sc(()=>this.eras.filter(n=>this.index()>=n.from).length-1);select(n){this.groups[n]&&(this.index.set(n),Li(()=>this.center(n),{injector:this.injector}))}center(n){let e=this.strip().nativeElement,t=e.children[n];e.scrollTo?.({left:t.offsetLeft-(e.clientWidth-t.offsetWidth)/2,behavior:`smooth`})}firstOf(n){return this.groups.findIndex(e=>e.version.startsWith(n))}static ɵfac=function(e){return new(e||i)};static ɵcmp=yr({type:i,selectors:[[`app-changelog`]],viewQuery:function(e,t){e&1&&pD(t.strip,ne,5),e&2&&pM()},decls:37,vars:7,consts:[[`strip`,``],[`blocks`,``],[1,`ui-page-root`,`ui-page-root--wide`],[1,`ui-page`],[1,`ui-nav-bar`],[`appBackLink`,`/`,1,`ui-back-link`],[`aria-hidden`,`true`],[1,`ui-page-head`],[1,`ui-large-title`],[1,`ui-page-lead`],[1,`versions`],[`role`,`group`,`aria-label`,`Zeitraum`,1,`ui-segmented`],[`type`,`button`],[`role`,`group`,`aria-label`,`Versionen, neueste zuerst`,1,`strip`],[`type`,`button`,1,`card`],[`aria-live`,`polite`,1,`ui-group`,`detail`],[1,`detail-head`],[`type`,`button`,`aria-label`,`Neuere Version`,1,`step`,3,`click`,`disabled`],[`type`,`button`,`aria-label`,`Ältere Version`,1,`step`,3,`click`,`disabled`],[1,`ui-fade-in`],[`type`,`button`,3,`click`],[`type`,`button`,1,`card`,3,`click`],[3,`ngTemplateOutlet`,`ngTemplateOutletContext`],[1,`blocks`],[1,`item`],[1,`updates`],[3,`class`]],template:function(e,t){e&1&&(oc(0,`div`,2)(1,`div`,3)(2,`div`,4)(3,`a`,5)(4,`mat-icon`,6),PM(5,`chevron_left`),Bf(),PM(6,`Zurück `),Bf()(),oc(7,`header`,7)(8,`h1`,8),PM(9,`Was ist neu`),Bf(),oc(10,`p`,9),PM(11,`Wische durch die Versionen und tippe eine an`),Bf()(),oc(12,`div`,10)(13,`div`,11),nM(14,re,2,2,`button`,12,te),Bf(),oc(16,`div`,13,0),nM(18,ae,5,3,`button`,14,P),Bf()(),oc(20,`section`,15)(21,`div`,16)(22,`div`)(23,`h2`),PM(24),Bf(),oc(25,`p`),PM(26),Bf()(),oc(27,`button`,17),Ic(`click`,function(){return t.select(t.index()-1)}),oc(28,`mat-icon`,6),PM(29,`chevron_left`),Bf()(),oc(30,`button`,18),Ic(`click`,function(){return t.select(t.index()+1)}),oc(31,`mat-icon`,6),PM(32,`chevron_right`),Bf()()(),nM(33,oe,3,1,`div`,19,P),Bf()()(),Zv(35,ce,3,0,`ng-template`,null,1,nN)),e&2&&(_b(14),rM(t.eras),_b(4),rM(t.groups),_b(6),Qf(`Version `,t.group().version),_b(2),CD(``,t.group().date,``,t.index()===0?` · die neueste`:``),_b(),oD(`disabled`,t.index()===0),_b(3),oD(`disabled`,t.index()===t.groups.length-1),_b(3),rM(ZM(5,ie,t.group())))},dependencies:[f,TW,KR,HN],styles:[`.versions[_ngcontent-%COMP%]{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.strip[_ngcontent-%COMP%]{position:relative;display:flex;gap:10px;margin:0 calc(-1 * var(--%NS%page-padding-mobile));padding:4px var(--%NS%page-padding-mobile) 6px;overflow-x:auto;overscroll-behavior-x:contain;scroll-padding-inline:var(--%NS%page-padding-mobile);scroll-snap-type:x proximity;scrollbar-width:none}.strip[_ngcontent-%COMP%]::-webkit-scrollbar{display:none}.card[_ngcontent-%COMP%]{display:flex;flex:none;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:2px;min-width:112px;height:84px;padding:12px 14px;border:0;border-radius:18px;background:var(--%NS%color-surface);box-shadow:0 1px 0 var(--%NS%color-glass-edge) inset;color:var(--%NS%color-text);font:inherit;text-align:left;white-space:nowrap;cursor:pointer;scroll-snap-align:start;transition:background-color .24s var(--%NS%ease-ios),scale .3s var(--%NS%ease-spring)}.card[_ngcontent-%COMP%]:active{scale:.95;transition-duration:90ms}.card[_ngcontent-%COMP%]   strong[_ngcontent-%COMP%]{font-family:var(--%NS%font-rounded);font-size:22px;font-variant-numeric:tabular-nums}.card[_ngcontent-%COMP%]   span[_ngcontent-%COMP%]{color:var(--%NS%color-text-muted);font-size:13px}.card[aria-pressed=true][_ngcontent-%COMP%], .card[aria-pressed=true][_ngcontent-%COMP%]   span[_ngcontent-%COMP%]{background:var(--%NS%color-primary);color:var(--%NS%color-primary-text)}.card[_ngcontent-%COMP%]:focus-visible, .updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]:focus-visible, .step[_ngcontent-%COMP%]:focus-visible{outline:2px solid var(--%NS%color-primary-light);outline-offset:2px}.detail[_ngcontent-%COMP%]{padding:16px}.detail-head[_ngcontent-%COMP%]{display:flex;align-items:center;gap:8px}.detail-head[_ngcontent-%COMP%] > div[_ngcontent-%COMP%]{flex:1;min-width:0}.detail-head[_ngcontent-%COMP%]   h2[_ngcontent-%COMP%]{margin:0;font-family:var(--%NS%font-rounded);font-size:20px;font-weight:700}.detail-head[_ngcontent-%COMP%]   p[_ngcontent-%COMP%]{margin:2px 0 0;color:var(--%NS%color-text-muted);font-size:14px}.step[_ngcontent-%COMP%]{display:grid;flex:none;place-items:center;width:44px;height:44px;border:0;border-radius:50%;background:var(--%NS%color-fill);color:var(--%NS%color-text);cursor:pointer}.step[_ngcontent-%COMP%]:disabled{opacity:.35;cursor:default}.blocks[_ngcontent-%COMP%]{display:grid;gap:10px;margin-top:14px;font-size:15px;line-height:1.45}.blocks[_ngcontent-%COMP%]   p[_ngcontent-%COMP%]{margin:0;overflow-wrap:anywhere}.blocks[_ngcontent-%COMP%]   .heading[_ngcontent-%COMP%]{margin-top:6px;font-weight:700}.blocks[_ngcontent-%COMP%]   .text[_ngcontent-%COMP%], .blocks[_ngcontent-%COMP%]   .sub[_ngcontent-%COMP%]{color:var(--%NS%color-text-muted)}.blocks[_ngcontent-%COMP%]   .item[_ngcontent-%COMP%], .blocks[_ngcontent-%COMP%]   .sub[_ngcontent-%COMP%]{position:relative;padding-left:18px}.blocks[_ngcontent-%COMP%]   .sub[_ngcontent-%COMP%]{margin-left:18px;font-size:14px}.blocks[_ngcontent-%COMP%]   .item[_ngcontent-%COMP%]:before, .blocks[_ngcontent-%COMP%]   .sub[_ngcontent-%COMP%]:before{position:absolute;top:.55em;left:2px;width:6px;height:6px;border-radius:50%;background:var(--%NS%color-primary-light);content:""}.blocks[_ngcontent-%COMP%]   .sub[_ngcontent-%COMP%]:before{background:var(--%NS%color-text-subtle)}.detail[_ngcontent-%COMP%]   h3[_ngcontent-%COMP%]{margin:22px 0 4px;color:var(--%NS%color-text-muted);font-size:14px;font-weight:600}.updates[_ngcontent-%COMP%]   details[_ngcontent-%COMP%] + details[_ngcontent-%COMP%]{border-top:1px solid var(--%NS%color-border-subtle)}.updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]{display:flex;align-items:center;gap:10px;min-height:48px;list-style:none;cursor:pointer}.updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]::-webkit-details-marker{display:none}.updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]   strong[_ngcontent-%COMP%]{min-width:56px;font-variant-numeric:tabular-nums}.updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]   span[_ngcontent-%COMP%]{flex:1;color:var(--%NS%color-text-muted);font-size:14px}.updates[_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]   mat-icon[_ngcontent-%COMP%]{color:var(--%NS%color-text-muted);transition:rotate .28s var(--%NS%ease-ios)}.updates[_ngcontent-%COMP%]   details[open][_ngcontent-%COMP%]   summary[_ngcontent-%COMP%]   mat-icon[_ngcontent-%COMP%]{rotate:180deg}.updates[_ngcontent-%COMP%]   .blocks[_ngcontent-%COMP%]{margin:2px 0 16px}@media(min-width:1000px){.strip[_ngcontent-%COMP%]{margin:0 -20px;padding-inline:20px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 20px,#000 calc(100% - 20px),transparent);mask-image:linear-gradient(90deg,transparent,#000 20px,#000 calc(100% - 20px),transparent)}.detail[_ngcontent-%COMP%]{padding:22px 24px 26px}.blocks[_ngcontent-%COMP%]{max-width:760px;font-size:16px}}`]})};export{J as Changelog};