# Game Center

Spieleabende mit Freunden: Jeder spielt am eigenen Handy, dazu Punkte zählen am Tisch, eine
Chip-Rangliste und praktische Werkzeuge. Läuft im Browser und lässt sich als App installieren.

**[App öffnen](https://jason0985.github.io/game-center/)** · [Was ist neu](CHANGELOG.md)

<p>
  <img src="public/screenshots/phone-home.png" width="24%" alt="Startseite mit vier Kacheln" />
  <img src="public/screenshots/phone-lobby.png" width="24%" alt="Lobby mit drei Spielern" />
  <img src="public/screenshots/phone-uno.png" width="24%" alt="Uno-Tisch am Handy" />
  <img src="public/screenshots/phone-roulette.png" width="24%" alt="Roulette mit Rennbahn und Chips" />
</p>
<p>
  <img src="public/screenshots/phone-kniffel.png" width="24%" alt="Kniffel mit Punkteblatt" />
  <img src="public/screenshots/phone-schiffe.png" width="24%" alt="Schiffe versenken" />
  <img src="public/screenshots/phone-collection.png" width="24%" alt="Sammlung mit Werkzeugen" />
  <img src="public/screenshots/phone-arrival.png" width="24%" alt="Ankunftsplaner mit Weckzeit" />
</p>
<p>
  <img src="public/screenshots/wide-uno.png" width="49%" alt="Uno am Laptop" />
  <img src="public/screenshots/wide-lobby.png" width="49%" alt="Lobby am Laptop" />
</p>

Technik: Angular-PWA, das Projekt liegt direkt im Repository-Root. Backend ist Supabase (Auth,
Postgres mit RLS, Realtime, Edge Functions), ausgeliefert wird über GitHub Pages.

## Funktionsumfang

### Online spielen (Lobby)

| Spiel     | Spieler | Spiel                        | Spieler |
| --------- | ------- | ---------------------------- | ------- |
| Flip 7    | 2–8     | Skyjo                        | 2–8     |
| Skip-Bo   | 2–6     | Kniffel                      | 2–8     |
| Uno       | 2–8     | Mensch ärgere dich nicht     | 2–4     |
| Durak     | 2–6     | Schiffe versenken            | 2       |
| Blackjack | 1–5     | Imposter                     | 3–8     |
| Roulette  | 1–8     | Werwölfe                     | 4–8     |
| Nimm 6    | 2–8     | Monopoly (Link zu richup.io) | 2–8     |

- Lobby eröffnen, Freunde direkt einladen oder Code bzw. Link teilen; ohne Konto als Gast
  beitreten. Bei offenen Lobbys kann man den Host anfragen, der lässt einen dann rein.
- Der Host wählt das Spiel und stellt es über „Einstellungen“ ein, die anderen können Spiele
  vorschlagen. Lobby-Chat mit Lesebestätigungen, Reaktionen im Spiel.
- **Bots:** Der Host setzt über „Hinzufügen“ → „Bots“ Computergegner in drei Stärken dazu, auch
  mehrere und für alle 13 Spiele. Sie sehen nur, was ein Mensch an ihrem Platz auch sähe, und
  machen Platz, wenn jemand einer vollen Lobby beitritt. Gerechnet wird in der Edge Function
  `bot-move`, angestoßen vom Handy des Hosts (`multiplayer/bots/bot-driver.ts`). Runden mit
  weniger als zwei Menschen zählen nicht für die Statistik (`game_results.vs_bots`).
- **Chips:** Blackjack und Roulette laufen über ein gemeinsames Guthaben im Konto, mit
  Chip-Rangliste, Verschenken und Bitten um Chips. Wer bei 0 ist, bekommt um 0 Uhr 500 neue.
- Die Spieltische passen sich an Handy, iPad und PC an; die Kartenspiele haben am Handy ein eigenes
  Querformat.
- Alle Regeln laufen in der Datenbank (security-definer-Funktionen), Clients sehen nur, was sie
  sehen dürfen – bei Imposter und Werwölfe liefert das `imposter_load` bzw. `werwolf_load`.
- Siege zählen in der Statistik und für den Abend-Sieger der Lobby.

### Am Tisch

- **Ranking:** Spieler anlegen, Punkte je Runde, Endstand; mit Konto in `ranking_games`.
- **Wizard:** Ansagen und Stiche eintragen, die App rechnet die Punkte.
- **Imposter lokal:** ein Handy wird herumgereicht, ohne Lobby und ohne Anmeldung.
- **Tischtennis:** Punktezähler mit Aufschlaganzeige und K.-o.-Turnier.
- **Paddle Tabelle:** Siege und Schulden einer Paddle-Runde.

### Konto, Freunde, Statistik

- Registrierung und Anmeldung über Supabase Auth. Nach dem Registrieren ist man sofort
  angemeldet; ein Hinweis im Profil erinnert daran, die E-Mail-Adresse zu bestätigen. Passwort
  zurücksetzen per E-Mail, Konto löschen in den Einstellungen.
- Freunde suchen und anfragen, auch über das Profilbild in Lobby, Spiel und Rangliste.
  Direktvergleich mit jedem Freund (`friend_head_to_head`).
- Statistik: Siege, Serien, Spieleabende, Platzierungen je Spiel und Chip-Bilanz.
- Mitteilungen als Panel von oben über der aktuellen Seite und als Push-Nachricht
  (Einladungen, Anfragen, Chips, du bist dran), je Art abschaltbar.

### Werkzeuge in der Sammlung

- **Ankunftsplaner:** wann aufstehen und losfahren, mit Auto oder Zug (zur Uni nur für Admins);
  „Jetzt losfahren“ als Push.
- **Erinnerungen:** eigene Push-Nachricht zur Wunschzeit.
- **Routen-Check:** Stau, Baustellen und Sperrungen auf eigenen Strecken, auf Wunsch nach
  Rapla-Stundenplan, pausierbar.
- **Bauplaner:** Bauwerke Ebene für Ebene nachbauen.
- **F1-Strategie:** Strecken, Reifen, Boxenstopps, eigene Quali- und Renn-Setups.
- **Rennergebnisse:** Screenshots auslesen (nur mit Rolle; Rollen vergibt der Admin-Bereich).

### Gespeichert im Konto

Paddle Tabelle, Ankunftsplaner, Tischtennis (Zähler und Turnier), Wizard und die Spielerliste von
Imposter lokal liegen mit Konto in `user_app_state` und sind auf allen Geräten gleich.
`localStorage` bleibt Zwischenspeicher für Gäste und offline; beim Anmelden gewinnt der
Stand im Konto. Gerätebezogene Kleinigkeiten (z. B. auf- und zugeklappte Abschnitte der
Sammlung) bleiben nur im Browser.

### App

- PWA mit Service Worker: installierbar, startet offline, Update-Hinweis bei neuer Version.
- „Was ist neu“ zeigt alle Versionen aus `CHANGELOG.md`, nach Minor-Versionen zusammengefasst.
- Helles und dunkles Schema, saisonale Deko (Weihnachten, Halloween).

## Entwicklung

```bash
npm install
npm start
```

Die App ist danach unter `http://localhost:4200/` erreichbar.

Für Supabase wird die von Git ignorierte Datei `src/environments/environment.ts`
benötigt; Vorlage ist `src/environments/environment.example.ts`. Der Key muss ein
Supabase-Publishable-Key sein, niemals ein `service_role`-Key.

## Tests, Build und Release

```bash
npm test
npm run build
```

Releases folgen **Major.Minor.Patch** (Details in [CHANGELOG.md](CHANGELOG.md)):

| Befehl                  | Wann                     | Beispiel      |
| ----------------------- | ------------------------ | ------------- |
| `npm run ship -- patch` | Bugfix, kleine Korrektur | 6.0.0 → 6.0.1 |
| `npm run ship -- minor` | neue Funktion (Standard) | 6.0.1 → 6.1.0 |
| `npm run ship -- major` | großes Release           | 6.1.0 → 7.0.0 |

`npm run ship` mergt den aktuellen Branch per PR in `main`, wechselt auf `main` und führt
`npm run release:<art>` aus: Version hochzählen (Commit und Tag), mit dem
GitHub-Pages-Unterpfad `/game-center/` bauen, `dist/frontend/browser` auf `gh-pages`
veröffentlichen und `main` samt Tag pushen. Danach geht es zurück auf den Branch.

Vor einem Release muss `environment.ts` auf das Live-Projekt zeigen. GitHub Pages:
**Settings > Pages**, Source „Deploy from a branch“, Branch `gh-pages`, Ordner `/ (root)`.
Für direkte Aufrufe tieferer Seiten legt der Deploy eine `404.html` an, die die App lädt.

## Supabase

- Projekte: `game-center-live` (Produktion) und `game-center-beta` (Staging, derzeit nicht
  auf dem aktuellen Stand).
- `supabase/migrations/20260918220000_core_schema.sql` baut alles auf einem leeren Projekt
  auf und lässt sich gefahrlos erneut ausführen. Jede Änderung kommt als eigene Datei
  `<JJJJMMTTHHMMSS>_<was>.sql` daneben und wird in dieser Reihenfolge ausgeführt.
- Datenbankänderungen zuerst im Live-Projekt einspielen, dann das Frontend veröffentlichen,
  das sie braucht.
- Edge Functions in `supabase/functions`: `send-push`, `delete-account`, `change-email`, `route-traffic`,
  `train-connections`, `rapla-lectures`, `race-result-ocr`, `bot-move`. Gemeinsames liegt in `_shared`
  und muss beim Deploy mitgeschickt werden. Der Quelltext von `race-result-ocr` ist absichtlich
  nicht im Repository (siehe `.gitignore`), nur seine Beispiele.
- Grenzen je Konto (Mitteilungen, Lobbys, Routen-Check, Zugsuche …) zählt
  `public._rate_limit()` in der Datenbank; neue teure Aufrufe dort anmelden.
- `src/index.html` legt per Content-Security-Policy fest, welche Server die App ansprechen
  darf. Neue fremde Adressen dort eintragen; `index.spec.ts` prüft den Skript-Hash.
- „Bist du ein Mensch?“ (Cloudflare Turnstile): Der öffentliche Websiteschlüssel steht in
  `src/app/services/captcha.service.ts`, der geheime nur in Supabase. Reihenfolge: Schlüssel
  veröffentlichen, dann in Supabase einschalten. Zum Abschalten andersherum.
- Secrets der Edge Functions für fremde Dienste: `TOMTOM_API_KEY` (Routen-Check) und
  `GEMINI_API_KEY` (Rennergebnisse).
- E-Mails (Adresse bestätigen, Passwort) verschickt ein eigener SMTP-Zugang; eingetragen in Supabase
  unter Authentication. „Confirm email“ bleibt dort aus, die App bestätigt selbst.
- Push braucht die Vault-Secrets `project_url` und `push_webhook_secret` sowie die
  Edge-Function-Secrets `PUSH_WEBHOOK_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` und
  `VAPID_SUBJECT`
  (siehe Abschnitt Push im Core-Schema).

Die GitHub-Pages-URL ist kein Zugriffsschutz: Alles, was im Browser läuft, ist einsehbar.
Berechtigungen setzen RLS und die Datenbankfunktionen durch.

## Noch offen

- Staging-Projekt `game-center-beta` auf den Stand der Migrationen bringen und Änderungen
  dort testen, bevor sie live gehen.
- Kein vollständiger Offline-Modus: Online-Spiele und Speichern im Konto brauchen eine
  Verbindung (es gibt keine Warteschlange für Änderungen ohne Netz).
- Datenbank-Backups prüfen (Supabase-Tarif bzw. eigene Sicherung).

## Bilder

Die Screenshots in `public/screenshots` zeigen Testdaten. Sie stehen hier im README und in
`src/manifest.webmanifest` (Vorschau beim Installieren): am Handy 1080 × 1920, am Laptop
1920 × 1200. Nach größeren Änderungen am Aussehen neu aufnehmen.

## Logo

Das Logo „Fächer“ (drei Karten, vorne der Stern, auf Magenta) entsteht komplett aus
`scripts/make-icons.mjs`: SVGs für Header und Tab, `favicon.ico`, alle App-Icons und die
weiße Push-Silhouette. Farben oder Form dort ändern und `node scripts/make-icons.mjs`
ausführen (braucht Playwright mit Chromium).

## Rechtliches

Die Icon-Schriften liegen in `src/fonts`, damit keine Verbindung zu Google entsteht. Ein
neues Symbol in `scripts/update-icon-fonts.mjs` alphabetisch ergänzen und
`node scripts/update-icon-fonts.mjs` ausführen, sonst erscheint sein Name als Text.

## Lizenz

MIT, siehe [LICENSE](LICENSE). Fahrplandaten: [Transitous](https://transitous.org/sources/),
Ortsdaten © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright) (ODbL).
