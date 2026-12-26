## graphify

This project has a graphify knowledge graph at .graphify/.

Rules:
- For codebase or architecture questions, when `.graphify/graph.json` exists, first run `npx graphify query "<question>"` (or `npx graphify path "<A>" "<B>"` / `npx graphify explain "<concept>"`); these return a scoped subgraph, usually much smaller than `GRAPH_REPORT.md` or raw grep output
- If .graphify/wiki/index.md exists, navigate it instead of reading raw files
- If .graphify/graph.json is missing but graphify-out/graph.json exists, run `npx graphify migrate-state --dry-run` first; if tracked legacy artifacts are reported, ask before using the recommended `git mv -f graphify-out .graphify` and commit message
- If .graphify/needs_update exists or .graphify/branch.json has stale=true, warn before relying on semantic results and run `npx graphify update .` when appropriate
- Before proposing or committing .graphify artifacts, run `npx graphify portable-check .graphify`; commit-safe graph artifacts must use repo-relative paths, and never commit .graphify/branch.json, .graphify/worktree.json, .graphify/needs_update, or .graphify/cache/. If a repo already tracks any of them, first add them to .gitignore, then propose `git rm --cached .graphify/branch.json .graphify/worktree.json .graphify/needs_update` and `git rm -r --cached .graphify/cache`; never mutate git state without asking
- Before deep graph traversal, prefer `npx graphify summary --graph .graphify/graph.json` for compact first-hop orientation
- For review impact on changed files, use `npx graphify review-delta --graph .graphify/graph.json` instead of generic traversal
- Read `.graphify/GRAPH_REPORT.md` only for broad architecture review or when `query` / `path` / `explain` do not surface enough context
- After modifying code files in this session, run `npx graphify hook-rebuild` to keep the graph current

## Deployment und Pushes

Vom Owner dauerhaft freigegeben: Pushen und Deployen ohne Rückfrage, immer vom Branch
`new-games` aus. Ablauf für jedes Update:

1. Auf `new-games` committen und pushen.
2. PR `new-games` → `main` öffnen und mergen (über `gh api`, falls `gh pr` / `npm run ship`
   nicht gehen).
3. Auf `main` (aktueller Stand von `origin/main`) das passende Release ausführen – es zählt
   die Version hoch, baut und veröffentlicht auf GitHub Pages (`gh-pages`):
   - `npm run release:patch` für Bugfixes und kleine Korrekturen,
   - `npm run release:minor` für neue Funktionen (`npm run deploy` ist dasselbe),
   - `npm run release:major` nur für große Releases, die der Owner so haben will.
   Nur Doku (README, CHANGELOG, CLAUDE.md) braucht kein Release.
4. Ist der direkte Push von `main` blockiert, den Versions-Commit nach `new-games`
   vorspulen, pushen und per zweitem PR nach `main` mergen.
5. Zurück auf `new-games`.

Voraussetzungen:
- `src/environments/environment.ts` ist nicht versioniert. Vor dem Deploy prüfen, dass sie
  auf das Live-Projekt `game-center-live` zeigt (gleiche Supabase-URL und Publishable-Key wie
  im aktuellen `gh-pages`-Build). Mit der Vorlage aus `environment.example.ts` geht die
  Live-Seite kaputt. Nie committen.
- Vor dem Deploy: `npm test` und `npm run build` müssen fehlerfrei laufen.
- Datenbankänderungen als Migration in `supabase/migrations/` ablegen und im Live-Projekt
  einspielen, bevor das Frontend, das sie braucht, live geht.
- Jedes Release in `CHANGELOG.md` eintragen (Versionsschema steht dort). Die App zeigt die Datei
  unter „Was ist neu“, also für Spieler verständlich schreiben; Punkte, die mit „Datenbank“
  anfangen, blendet sie aus.
- Können Versions-Tags (`v6.x.y`) nicht gepusht werden, dem Owner den Befehl zum
  Nachziehen nennen.

## Frontend: Bewegung und UX

Bei jeder Arbeit im Frontend (neue Komponenten, Seiten, Sheets, Gesten, Animationen) den Skill
`ux-motion` anwenden (`.claude/skills/ux-motion/SKILL.md`): 19 UX- und Animationsprinzipien
mit den Kurven, Dauern und Bausteinen dieser App. Aussehen bleibt, wie es ist.
