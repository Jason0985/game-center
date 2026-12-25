import { Component, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../services/session.service';
import { PwaService } from '../../services/pwa.service';
import { GameResult, GameResultsService, resultGameName } from '../profile/stats/game-stats';
import { ChipRankingTile } from '../multiplayer/table/chip-ranking';
import { GAMES } from '../multiplayer/lobby.model';
import { RELEASE_NOTES } from '../../release-notes';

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
      'Jeder spielt am eigenen Handy, alles läuft live – mit Chat und Reaktionen.',
      'Bei Imposter und Werwölfe ist die App der Erzähler: Geheimes sieht nur, wer es sehen darf.',
    ],
    link: { label: 'Zu den Lobbys', path: '/multiplayer' },
  },
  {
    icon: 'table_restaurant',
    tile: 'var(--tile-blue)',
    title: 'Am Tisch spielen',
    sub: 'Ranking, Imposter an einem Handy, Tischtennis',
    points: [
      'Ranking: Spieler anlegen, nach jeder Runde Punkte eintragen – am Ende gibt es den Endstand.',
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
      'Routen-Check meldet Stau, Baustellen und Sperrungen auf deinen Strecken.',
      'Mit Konto liegen Paddle Tabelle, Tischtennis, Imposter lokal und Ankunftsplaner in der Cloud – auf jedem Gerät gleich.',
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
  selector: 'app-home',
  standalone: true,
  imports: [ChipRankingTile, MatIconModule, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  readonly session = inject(SessionService);
  readonly pwa = inject(PwaService);
  readonly greeting = greetingFor(new Date().getHours());
  // undefined = lädt noch
  readonly lastResult = signal<GameResult | null | undefined>(undefined);
  readonly gameName = resultGameName;
  readonly helpTopics = HELP_TOPICS;
  readonly games = GAMES;
  // Ohne Monopoly (läuft extern auf richup.io)
  readonly onlineGames = GAMES.filter((game) => !game.url).length;
  readonly releaseNotes = RELEASE_NOTES;
  private readonly resultsService = inject(GameResultsService);

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      this.lastResult.set(userId ? undefined : null);
      if (!userId) return;
      void this.resultsService.getResults(userId, 1).then((results) => {
        if (this.session.user()?.id === userId) this.lastResult.set(results?.[0] ?? null);
      });
    });
  }
}

function greetingFor(hour: number): string {
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Guten Tag';
  return 'Guten Abend';
}
