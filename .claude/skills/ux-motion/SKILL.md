---
name: ux-motion
description: >
  UX- und Animationsregeln für Game Center (19 Prinzipien: Übertreibung, Ursprung, Staffelung,
  Squash & Stretch, Gummiband, Doherty-Schwelle, Vorausnahme, Fitts, Slow in/out, Hick,
  Nachschwingen, Bögen, Von Restorff, Timing, unterbrechbare Bewegung, Nebenaktion, Volumen,
  Nutzungshäufigkeit, Peak-End). Immer anwenden, wenn im Frontend etwas Neues entsteht oder
  sich bewegt: Komponenten, Seiten, Sheets, Dialoge, Listen, Buttons, Gesten, Übergänge,
  Spiele. Auch für „mach das smoother“, „Animation“, „fühlt sich hakelig an“, „UX“.
---

# UX & Bewegung in Game Center

Bewegung erklärt, was passiert – sie schmückt nicht. Jede Animation muss eine dieser Fragen
beantworten: Woher kommt das? Was hat mein Tippen bewirkt? Was ist jetzt wichtig? Was hat
geklappt? Sonst weglassen. Aussehen (Farben, Formen, Layout) ändert dieser Skill nicht.

## Werkzeuge der App (nichts Neues erfinden)

- Kurven: `--ease-ios` (weich bremsen, Standard), `--ease-spring` (federt leicht über, für
  Drücken, Auftauchen, Erfolg). Kein `linear` für UI (nur für Fortschritt und Dauerschleifen),
  kein `ease`/`ease-in` für Auftauchen.
- Dauern: Drücken 90 ms rein / 300–340 ms zurück · kleine Zustände 180–280 ms · Auftauchen
  280–420 ms · Seitenwechsel `--duration-page` (420 ms) · über 600 ms nur bei seltenen Momenten
  (Sieg, Spielende).
- Gemeinsame Bausteine in `src/styles.scss`: `.ui-btn`/`.ui-pill-btn`/Material-Buttons
  (federn beim Drücken), `.ui-row` (Hinterlegen + Pfeil rückt nach), `.ui-switch` (Knopf wird
  beim Drücken breiter), `details` (gleitet auf), `.ui-fade-in`, `.ui-pop-in`, `.ui-stagger`
  (Listen gestaffelt), `.ui-hit` (größere Tippfläche ohne Optik-Änderung), `.ui-nav-bar` (Kopfzeile: links
  `.ui-back-link`, rechts `.ui-nav-action`-Knöpfe für Einstellungen/Filter/⋮). Erst diese nutzen.
- Animiert werden nur `transform`/`translate`/`scale`, `opacity`, Farben, `filter`.
  Keine Layout-Eigenschaften (width, height, top, margin) – außer `block-size` bei `details`.
- Reduzierte Bewegung: `prefers-reduced-motion: reduce` schaltet global alles auf ~0 ms
  (styles.scss). Neue JS-Animationen (Web Animations, Timer) prüfen das selbst
  (`matchMedia('(prefers-reduced-motion: reduce)')`).

## Die 19 Prinzipien – wie sie hier gelten

1. **Übertreibung** – nur für Höhepunkte (Sieg, Kniffel, Treffer), dann ruhig deutlich. Im
   Alltag sparsam: Drücken 0,96, nicht 0,8.
2. **Ursprung** – Dinge kommen von dort, wo man getippt hat oder wo sie hingehören: Sheets
   von unten, Mitteilungen von oben (Glocke), Menüs aus ihrem Knopf (`transform-origin`),
   „tiefer“ schiebt von rechts, „zurück“ nach rechts hinaus.
3. **Staffelung** – mehrere neue Einträge nicht auf einmal: `.ui-stagger` am Listen-Container
   (25–35 ms Abstand, höchstens ~8 Einträge, danach ohne Verzögerung).
4. **Squash & Stretch** – Drücken staucht leicht (`scale` 0,9–0,96), Loslassen federt mit
   `--ease-spring` zurück; der Switch-Knopf wird beim Drücken breiter.
5. **Gummiband** – Ziehen über eine Grenze hinaus geht weiter, aber mit Widerstand
   (z. B. Rest × 0,2–0,35) und federt zurück. Nie hart anschlagen, nie ohne Grenze.
6. **Doherty-Schwelle** – Rückmeldung unter 400 ms, am besten sofort: Knopf reagiert beim
   Drücken, Zustand optimistisch umschalten, bei Laden > 300 ms Skelett (`.ui-skeleton`)
   statt Spinner, `busy` sperrt Doppeltipps.
7. **Vorausnahme** – kleine Bewegung vor der großen: Pfeil rückt beim Drücken nach, Karte
   hebt sich kurz, bevor sie fliegt.
8. **Fitts** – Tippflächen mindestens 44 × 44 px, häufige Ziele groß und nah am Daumen
   (unten). Kleine Chips über `.ui-hit` vergrößern, nicht über Padding (Optik bleibt).
9. **Slow in, slow out** – nichts startet oder stoppt abrupt: `--ease-ios` für Bewegungen,
   `--ease-spring` wenn etwas „ankommt“.
10. **Hick** – wenige Optionen auf einmal; Einstellungen hinter „⚙ Einstellungen“, seltenes
    ins ⋮-Menü. Bewegung lenkt nie zwischen vielen Dingen gleichzeitig.
11. **Nachschwingen** – Ankommen mit leichtem Überschwingen (Feder), Teile laufen leicht
    nach (Pille in der Tab-Leiste, Symbol hüpft nach).
12. **Bögen** – fliegende Dinge (Karten, Würfel, Figuren) auf Bögen, nicht auf Linien:
    `offset-path` oder getrennte x/y-Kurven.
13. **Von Restorff** – das Wichtige fällt auf, durch Kontrast oder eine einmalige kleine
    Bewegung (Badge poppt bei neuer Zahl, „Du bist dran“) – nie durch Dauerblinken.
14. **Timing** – kurz für Häufiges, länger für Großes; Dauer mit der Strecke wachsen lassen.
    Ausblenden schneller als Einblenden (~⅔).
15. **Unterbrechbar** – Zustandswechsel mit `transition`, nicht `@keyframes`, damit ein
    zweites Tippen mitten drin umkehrt (Panel, Pille, Switch). Gesten folgen dem Finger 1:1
    und übernehmen beim Loslassen die Geschwindigkeit (Flick).
16. **Nebenaktion** – kleine Begleitbewegung, die die Hauptaktion bestätigt: Badge poppt,
    Haken erscheint, Zahl zählt hoch. Haptik nur über `FeedbackService`: jede Taste gibt
    automatisch einen Tick (nichts tun; `data-haptic="off"` schaltet ab), `haptic('tick')`
    bei Schwellen in Gesten, `haptic('success'|'warning')` bei Ergebnis – nie
    `navigator.vibrate` direkt (iPhone braucht den Schalter-Trick, Einstellung „Vibration“).
17. **Volumen** – Dinge behalten Größe und Form beim Bewegen (keine verzerrten Skalierungen),
    Schatten und Ebenen bleiben stimmig; Glas/Unschärfe nur, wo sie abtasten kann (nicht in
    View-Transition-Bildern).
18. **Nutzungshäufigkeit** – was man ständig tut (Tabs, Zurück, Zeilen öffnen), ist schnell
    und dezent; Animationen, die man selten sieht, dürfen mehr. Nichts, was ständig passiert,
    darf warten lassen.
19. **Peak-End** – Höhepunkt und Ende prägen die Erinnerung: Erfolg sichtbar abschließen
    (Haken federt rein, Konfetti beim Spielsieg, Erfolgs-Toast), Fehler ruhig und hilfreich.

## Vorgehen bei neuer Frontend-Arbeit

1. Bausteine oben nutzen; nur Fehlendes neu bauen – dann gleich als `ui-…`-Baustein in
   `styles.scss`, wenn es mehr als eine Stelle braucht.
2. Für jede neue Interaktion klären: Ursprung? Rückmeldung beim Drücken? Was passiert beim
   zweiten Tippen mitten drin? Tippfläche ≥ 44 px? Reduzierte Bewegung?
3. Im Browser mit verlangsamten Animationen prüfen (Playwright + CDP
   `Animation.setPlaybackRate`), nicht nur im Code.
4. Kurz nennen, welche Prinzipien angewendet wurden und was bewusst weggelassen ist.
