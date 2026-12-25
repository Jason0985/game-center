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
  version: '6.18',
  highlights: [
    {
      icon: 'emoji_events',
      tile: 'var(--tile-orange)',
      title: 'Chip-Rangliste',
      text: 'Wer hat die meisten Chips? Deinen Platz siehst du auf Home, im Profil und am Tisch im Menü ⋮.',
      link: '/multiplayer',
    },
    {
      icon: 'screen_rotation',
      tile: 'var(--tile-blue)',
      title: 'Blackjack im Querformat',
      text: 'Dreh dein Handy: Der Tisch liegt links, Chips und Züge rechts am Daumen.',
      link: '/multiplayer',
    },
    {
      icon: 'redeem',
      tile: 'var(--tile-pink)',
      title: 'Chips schenken',
      text: 'Schenke Freunden und Mitspielern Chips oder bitte sie darum, zum Beispiel wenn du pleite bist.',
      link: '/multiplayer',
    },
    {
      icon: 'track_changes',
      tile: 'var(--tile-green)',
      title: 'Rennbahn beim Roulette',
      text: 'Nachbarn und Serien setzt du mit einem Tipp. Gedrückt halten zeigt vorher, was gesetzt wird.',
      link: '/multiplayer',
    },
  ],
};
