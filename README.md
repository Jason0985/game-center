# Game Center

Game Center ist eine Angular-PWA für Spieleabende: Online-Spiele in Lobbys, Punkte und
Ranglisten für Spiele am Tisch, Freunde und Statistik sowie eine Sammlung von Werkzeugen.
Das Backend ist Supabase (Auth, Postgres mit RLS, Realtime, Edge Functions). Das
Angular-Projekt liegt direkt im Repository-Root.

Welche Version was gebracht hat, steht in [CHANGELOG.md](CHANGELOG.md).

## Funktionsumfang

### Online spielen (Lobby)

- Lobby eröffnen, Freunde direkt einladen oder Code bzw. Link teilen; ohne Konto als Gast
  beitreten. Lobby-Chat mit Lesebestätigungen und Spielvorschlägen, Reaktionen im Spiel.
- Spiele: Flip 7, Skip-Bo, Uno, Blackjack, Nimm 6, Skyjo, Kniffel, Schiffe versenken, Mensch ärgere dich
  nicht, Imposter, Werwölfe; Monopoly als Link zu richup.io.
- Der Host wählt das Spiel, Einstellungen öffnen sich über „⚙ Einstellungen“ an der
  Spielkarte. Alle Regeln laufen in der Datenbank (security-definer-Funktionen), Clients
  sehen nur, was sie sehen dürfen – bei Imposter und Werwölfe liefert das `imposter_load`
  bzw. `werwolf_load`.
- Siege zählen in der Statistik und für den Abend-Sieger der Lobby.

### Am Tisch

- **Ranking:** Spieler anlegen, Punkte je Runde, Endstand; mit Konto in `ranking_games`.
- **Imposter lokal:** ein Handy wird herumgereicht, ohne Lobby und ohne Anmeldung.
- **Tischtennis:** Punktezähler mit Aufschlaganzeige und K.-o.-Turnier.
- **Paddle Tabelle:** Siege und Schulden einer Paddle-Runde.

### Konto, Freunde, Statistik

- Registrierung und Anmeldung über Supabase Auth, Profil mit Anzeigename, Konto löschen.
- Freunde suchen und anfragen; Anfragen im Profil oder in den Mitteilungen annehmen bzw.
  ablehnen, eigene zurückziehen. Direktvergleich mit jedem Freund
  (`friend_head_to_head`: gemeinsame Online-Spiele, Siege je Spiel).
- Statistik: Siege, Serien, Spieleabende, Platzierungen, Lieblingsspiel.
- Mitteilungen als Panel von oben über der aktuellen Seite und als Push-Nachricht
  (Einladungen, Anfragen, du bist dran).

### Werkzeuge in der Sammlung

- Routen-Check (Stau, Baustellen, Sperrungen; nach Rapla-Stundenplan, pausierbar),
  Ankunftsplaner, F1-Strategie (mit eigenen Quali- und Renn-Setups aus Discord), Rennergebnisse (OCR-Import), Bauplaner.
- Einige Werkzeuge sind nur für bestimmte Rollen sichtbar (Rollenverwaltung im Admin-Bereich).

### Gespeichert im Konto

Paddle Tabelle, Ankunftsplaner, Tischtennis (Zähler und Turnier) und die Spielerliste von
Imposter lokal liegen mit Konto in `user_app_state` und sind auf allen Geräten gleich.
`localStorage` bleibt Zwischenspeicher für Gäste und offline; beim Anmelden gewinnt der
Stand im Konto. Gerätebezogene Kleinigkeiten (z. B. auf- und zugeklappte Abschnitte der
Sammlung) bleiben nur im Browser.

### App

- PWA mit Service Worker: installierbar, startet offline, Update-Hinweis bei neuer Version.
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
  `train-connections`, `rapla-lectures`, `race-result-ocr`. Gemeinsames liegt in `_shared`
  und muss beim Deploy mitgeschickt werden.
- Grenzen je Konto (Mitteilungen, Lobbys, Routen-Check, Zugsuche …) zählt
  `public._rate_limit()` in der Datenbank; neue teure Aufrufe dort anmelden.
- `src/index.html` legt per Content-Security-Policy fest, welche Server die App ansprechen
  darf. Neue fremde Adressen dort eintragen; `index.spec.ts` prüft den Skript-Hash.
- „Bist du ein Mensch?“ (Cloudflare Turnstile): Der öffentliche Websiteschlüssel steht in
  `src/app/services/captcha.service.ts`, der geheime nur in Supabase. Reihenfolge: Schlüssel
  veröffentlichen, dann in Supabase einschalten. Zum Abschalten andersherum.
- Push braucht die Vault-Secrets `project_url` und `push_webhook_secret` sowie die
  Edge-Function-Secrets `PUSH_WEBHOOK_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`
  (siehe Abschnitt Push im Core-Schema).

Die GitHub-Pages-URL ist kein Zugriffsschutz: Alles, was im Browser läuft, ist einsehbar.
Berechtigungen setzen RLS und die Datenbankfunktionen durch.

## Noch offen

- Staging-Projekt `game-center-beta` auf den Stand der Migrationen bringen und Änderungen
  dort testen, bevor sie live gehen.
- Kein vollständiger Offline-Modus: Online-Spiele und Speichern im Konto brauchen eine
  Verbindung (es gibt keine Warteschlange für Änderungen ohne Netz).
- Datenbank-Backups prüfen (Supabase-Tarif bzw. eigene Sicherung).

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
