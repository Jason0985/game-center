import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PwaService } from '../../services/pwa.service';
import { BackLink } from '../../ui/back-link';
import { GAMES } from '../multiplayer/lobby.model';

interface HelpTopic {
  icon: string;
  tile: string;
  title: string;
  sub: string;
  points: string[];
  link?: { label: string; path: string };
}

// „So funktioniert's“: je Thema eine Zeile zum Aufklappen, kurz halten
const HELP_TOPICS: HelpTopic[] = [
  {
    icon: 'groups',
    tile: 'var(--tile-pink)',
    title: 'Online zusammen spielen',
    sub: 'Lobby eröffnen, Freunde dazuholen, los',
    points: [
      'Mit Konto eröffnest du eine Lobby und lädst Freunde ein – oder teilst Code bzw. Link.',
      'Ohne Konto trittst du mit dem Code als Gast bei.',
      'Der Host wählt das Spiel und stellt es über „Einstellungen“ ein. Sobald alle bereit sind, kann er starten.',
      'Allein oder zu wenige? Tippe als Host in der Lobby auf „Hinzufügen“ → „Bots“ und wähle, wie stark sie spielen. Runden allein gegen Bots zählen nicht für deine Statistik.',
      'Jeder spielt am eigenen Handy, alles läuft live – mit Chat und Reaktionen.',
      'Blackjack und Roulette spielst du um Chips. Mit Konto stehst du damit in der Chip-Rangliste und kannst Freunden welche schenken.',
      'Bei Imposter und Werwölfe ist die App der Erzähler: Geheimes sieht nur, wer es sehen darf.',
    ],
    link: { label: 'Zu den Lobbys', path: '/multiplayer' },
  },
  {
    icon: 'table_restaurant',
    tile: 'var(--tile-blue)',
    title: 'Am Tisch spielen',
    sub: 'Ranking, Wizard, Imposter an einem Handy, Tischtennis',
    points: [
      'Ranking: Spieler anlegen, nach jeder Runde Punkte eintragen – am Ende gibt es den Endstand.',
      'Wizard: Ansagen und Stiche eintragen, die App rechnet die Punkte aus.',
      'Imposter lokal: Namen eintragen, das Handy reihum weitergeben, jeder deckt seine Karte auf.',
      'Tischtennis: Punkte und Sätze zählen oder ein K.-o.-Turnier ausspielen.',
    ],
    link: { label: 'Neues Ranking', path: '/ranking' },
  },
  {
    icon: 'apps',
    tile: 'var(--tile-green)',
    title: 'Sammlung & Werkzeuge',
    sub: 'Routen-Check, F1-Strategie, Paddle Tabelle und mehr',
    points: [
      'Alle Spiele und Helfer an einem Ort, nach Bereichen sortiert und durchsuchbar.',
      'Erinnerungen schickt dir eine Push-Nachricht zur Wunschzeit; der Ankunftsplaner meldet sich, wenn du losmusst.',
      'Routen-Check meldet Stau, Baustellen und Sperrungen auf deinen Strecken.',
      'Mit Konto liegen Paddle Tabelle, Tischtennis, Wizard, Imposter lokal und Ankunftsplaner in der Cloud – auf jedem Gerät gleich.',
    ],
    link: { label: 'Zur Sammlung', path: '/collection' },
  },
  {
    icon: 'person',
    tile: 'var(--tile-purple)',
    title: 'Konto, Freunde & Statistik',
    sub: 'Was du mit einem Konto zusätzlich hast',
    points: [
      'Freunde suchen und anfragen; Anfragen im Profil oder in den Mitteilungen beantworten.',
      'Freunde direkt in die Lobby einladen.',
      'Tippe auf einen Freund für den Direktvergleich: wer bei welchem Spiel öfter gewinnt.',
      'Abmelden und Konto löschen: Profil → Einstellungen.',
      'Deine Online-Spiele zählen in der Statistik: Siege, Serien, Spieleabende.',
    ],
    link: { label: 'Zum Profil', path: '/profile' },
  },
  {
    icon: 'notifications_active',
    tile: 'var(--tile-orange)',
    title: 'Als App & Mitteilungen',
    sub: 'Installieren und nichts verpassen',
    points: [
      'Zum Home-Bildschirm hinzufügen: eigenes Icon, Vollbild, startet auch offline.',
      'Die Glocke oben öffnet deine Mitteilungen über der Seite – nach oben wischen schließt sie.',
      'Push-Nachrichten bei Einladungen, Freundschaftsanfragen und wenn du dran bist – einstellbar.',
      'Gibt es eine neue Version, zeigt die App einen Hinweis zum Aktualisieren.',
    ],
    link: { label: 'Push-Nachrichten', path: '/settings/push' },
  },
];

@Component({
  selector: 'app-help',
  imports: [BackLink, MatIconModule, RouterLink],
  templateUrl: './help.html',
  styleUrl: './help.scss',
})
export class Help {
  readonly pwa = inject(PwaService);
  readonly helpTopics = HELP_TOPICS;
  readonly games = GAMES;
  // Ohne Monopoly (läuft extern auf richup.io)
  readonly onlineGames = GAMES.filter((game) => !game.url).length;
}
