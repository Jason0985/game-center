// Was der Homescreen unter „Neu in …“ zeigt. Bei jedem Minor- oder Major-Release mit
// CHANGELOG.md zusammen pflegen (Bugfix-Releases brauchen hier nichts).
export interface ReleaseHighlight {
  icon: string;
  tile: string;
  title: string;
  text: string;
  link?: string;
}

export const RELEASE_NOTES: { version: string; highlights: ReleaseHighlight[] } = {
  version: '6.15',
  highlights: [
    {
      icon: 'track_changes',
      tile: 'var(--tile-green)',
      title: 'Rennbahn beim Roulette',
      text: 'Nachbarn und Serien setzt du mit einem Tipp. Gedrückt halten zeigt vorher, was gesetzt wird.',
      link: '/multiplayer',
    },
    {
      icon: 'toll',
      tile: 'var(--tile-orange)',
      title: 'Chips nach Guthaben',
      text: 'Die Chips in Blackjack und Roulette wachsen mit deinem Guthaben. Eigene Werte stellst du ganz rechts ein.',
      link: '/multiplayer',
    },
    {
      icon: 'hourglass_empty',
      tile: 'var(--tile-red)',
      title: 'Pleite?',
      text: 'Um 0 Uhr gibt es 500 neue Chips. Bis dahin schaust du zu oder gehst zurück in die Lobby.',
      link: '/multiplayer',
    },
    {
      icon: 'swap_horiz',
      tile: 'var(--tile-purple)',
      title: 'Lobby wechseln',
      text: 'Einladung annehmen, obwohl du schon in einer Lobby bist: Die App fragt kurz und wechselt dann.',
      link: '/multiplayer',
    },
  ],
};
