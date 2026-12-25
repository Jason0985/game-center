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
  version: '6.20',
  highlights: [
    {
      icon: 'person_add',
      tile: 'var(--tile-blue)',
      title: 'Freunde schneller hinzufügen',
      text: 'Tippe in der Lobby, im Spiel oder in der Rangliste auf ein Profilbild.',
      link: '/multiplayer',
    },
    {
      icon: 'query_stats',
      tile: 'var(--tile-purple)',
      title: 'Chip-Statistik',
      text: 'Gewinne, Verluste, beste Runde und höchster Kontostand stehen jetzt in deiner Statistik.',
      link: '/profile/stats',
    },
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
  ],
};
