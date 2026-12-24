import { Component, computed, inject, signal } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../services/session.service';
import { ProfileRole } from '../profile/profile.model';
import { profileRoleConfig } from '../profile/profile-roles';
import { GAMES } from '../multiplayer/lobby.model';

interface CollectionItem {
  title: string;
  category: string;
  description: string;
  icon: string;
  // Kachelfarbe (Token aus _tokens.scss) und Abschnitt in der Liste
  tile: string;
  group: CollectionGroup;
  path: string;
  // Externer Link (neuer Tab) statt einer Seite der App, z. B. Monopoly auf richup.io
  href?: string;
  // Nur für diese Rollen (und Admins) sichtbar, die Route ist zusätzlich per roleGuard geschützt
  roles?: ProfileRole[];
}

type CollectionGroup = 'Punkte & Tabellen' | 'Racing' | 'Werkzeuge' | 'Multiplayer';

const GROUP_ORDER: CollectionGroup[] = ['Werkzeuge', 'Racing', 'Punkte & Tabellen', 'Multiplayer'];
// Abschnitte zum Auf- und Zuklappen; anfangs ist nur Multiplayer zu. Was man danach auf- oder
// zuklappt, bleibt auf dem Gerät gespeichert (auch nach dem Neuladen)
const INITIALLY_CLOSED: CollectionGroup[] = ['Multiplayer'];
export const CLOSED_GROUPS_KEY = 'collection-closed-groups';

// Gespeicherte zugeklappte Abschnitte; ohne (gültigen) Eintrag der Anfangszustand
function loadClosedGroups(): Set<CollectionGroup> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(CLOSED_GROUPS_KEY) ?? 'null');
    if (Array.isArray(stored)) {
      return new Set(GROUP_ORDER.filter((group) => stored.includes(group)));
    }
  } catch {
    // Kaputter Eintrag oder kein Speicher (privater Modus): Anfangszustand
  }
  return new Set(INITIALLY_CLOSED);
}

function saveClosedGroups(closed: Set<CollectionGroup>): void {
  try {
    localStorage.setItem(CLOSED_GROUPS_KEY, JSON.stringify([...closed]));
  } catch {
    // Ohne Speicher gilt der Zustand nur bis zum Neuladen
  }
}
// Alle Online-Spiele aus der Lobby-Liste: führen in die Lobbys, externe direkt zum Anbieter
// Imposter gibt es zusätzlich lokal an einem Handy (ohne Lobby), direkt nach dem Online-Spiel
const MULTIPLAYER_ITEMS: CollectionItem[] = GAMES.flatMap((game): CollectionItem[] => {
  const online: CollectionItem = {
    title: game.name,
    tile: game.tile,
    group: 'Multiplayer',
    category: 'Multiplayer',
    description: game.blurb,
    icon: game.icon,
    path: '/multiplayer',
    href: game.url ?? undefined,
  };
  if (game.key !== 'imposter') return [online];
  return [
    online,
    {
      title: 'Imposter lokal',
      tile: game.tile,
      group: 'Multiplayer',
      category: 'Ein Handy',
      description: 'Ein Handy für alle: Namen eintragen, reihum aufdecken und weitergeben.',
      icon: 'smartphone',
      path: '/collection/imposter',
    },
  ];
});

@Component({
  selector: 'app-collection',
  imports: [MatIcon, NgTemplateOutlet, RouterLink],
  templateUrl: './collection.html',
  styleUrl: './collection.scss',
})
export class Collection {
  private readonly session = inject(SessionService);
  readonly searchTerm = signal('');

  readonly items: CollectionItem[] = [
    {
      title: 'Ranking',
      tile: 'var(--tile-blue)',
      group: 'Punkte & Tabellen',
      category: 'Punktespiel',
      description: 'Spieler hinzufügen und eine neue Ranglistenrunde starten.',
      icon: 'leaderboard',
      path: '/ranking',
    },
    {
      title: 'Paddle Tabelle',
      tile: 'var(--tile-green)',
      group: 'Punkte & Tabellen',
      category: 'Paddle Übersicht',
      description: 'Übersicht über Gewinne und Verluste',
      icon: 'sports_tennis',
      path: '/collection/paddle-table',
    },
    {
      title: 'Tischtennis',
      tile: 'var(--tile-orange)',
      group: 'Punkte & Tabellen',
      category: 'Punktezähler',
      description: 'Punkte und Sätze zählen, mit Aufschlaganzeige.',
      icon: 'sports_tennis',
      path: '/collection/table-tennis',
    },
    {
      title: 'Tischtennis-Turnier',
      tile: 'var(--tile-purple)',
      group: 'Punkte & Tabellen',
      category: 'Turnierbaum',
      description: 'K.-o.-Turnier auslosen, Ergebnisse eintragen, Sieger feiern.',
      icon: 'account_tree',
      path: '/collection/table-tennis-tournament',
    },
    {
      title: 'Wizard',
      tile: 'var(--tile-purple)',
      group: 'Punkte & Tabellen',
      category: 'Spielblock',
      description: 'Ansagen und Stiche je Runde eintragen, die Punkte rechnet die App.',
      icon: 'auto_awesome',
      path: '/collection/wizard',
    },
    {
      title: 'Ankunftsplaner',
      tile: 'var(--tile-orange)',
      group: 'Werkzeuge',
      category: 'Tagesplanung',
      description: 'Berechne Aufsteh- und Abfahrtszeit für deinen Termin.',
      icon: 'alarm',
      path: '/collection/arrival-planner',
    },
    {
      title: 'Bauplaner',
      tile: 'var(--tile-green)',
      group: 'Werkzeuge',
      category: 'Bauanleitungen',
      description: 'Bauwerke Ebene für Ebene nachbauen, neue Ideen per KI-Prompt planen.',
      icon: 'view_in_ar',
      path: '/collection/bauplaner',
    },
    {
      title: 'Routen-Check',
      tile: 'var(--tile-teal)',
      group: 'Werkzeuge',
      category: 'Verkehr',
      description: 'Stau, Baustellen und Sperrungen auf deinen Strecken, mit Push vor der Abfahrt.',
      icon: 'traffic',
      path: '/collection/routen-check',
    },
    {
      title: 'F1 Strategie',
      tile: 'var(--tile-pink)',
      group: 'Racing',
      category: 'Rennstrategie',
      description: 'Strecken und Strategien für deine F1-Rennen.',
      icon: 'sports_motorsports',
      path: '/collection/f1-strategy',
    },
    {
      title: 'Rennergebnisse',
      tile: 'var(--tile-purple)',
      group: 'Racing',
      category: 'Liga-Import',
      description:
        'Ergebnis-Screenshots auslesen und als JSON für Racing League Tools exportieren.',
      icon: 'emoji_events',
      path: '/collection/race-results',
      roles: ['race_results'],
    },
    ...MULTIPLAYER_ITEMS,
  ];
  private readonly closed = signal(loadClosedGroups());

  readonly filteredItems = computed(() => {
    const searchTerm = this.searchTerm().trim().toLowerCase();
    const items = this.items
      .filter((item) => !item.roles || this.session.hasAnyRole(item.roles))
      // Tags zeigen, wegen welcher Rolle die Karte sichtbar ist
      .map((item) => ({ ...item, roleTags: (item.roles ?? []).map(profileRoleConfig) }));

    if (!searchTerm) {
      return items;
    }

    return items.filter((item) =>
      `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(searchTerm),
    );
  });

  /** Gefilterte Einträge nach Abschnitt, leere Abschnitte entfallen. Beim Suchen ist alles offen. */
  readonly groups = computed(() => {
    const searching = !!this.searchTerm().trim();
    return GROUP_ORDER.map((title) => ({
      title,
      open: searching || !this.closed().has(title),
      items: this.filteredItems().filter((item) => item.group === title),
    })).filter((group) => group.items.length);
  });

  updateSearch(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  // Auf- und Zuklappen merken; beim Suchen erzwungene Zustände nicht übernehmen
  toggleGroup(title: CollectionGroup, event: Event): void {
    if (this.searchTerm().trim()) return;
    const open = (event.target as HTMLDetailsElement).open;
    this.closed.update((closed) => {
      const next = new Set(closed);
      if (open) next.delete(title);
      else next.add(title);
      saveClosedGroups(next);
      return next;
    });
  }
}
