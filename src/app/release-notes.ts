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
  version: '6.23',
  highlights: [
    {
      icon: 'casino',
      tile: 'var(--tile-orange)',
      title: 'Neue Spielauswahl',
      text: 'Suchen, nach Art filtern und kurz erklärt bekommen, bevor du wählst.',
      link: '/multiplayer',
    },
    {
      icon: 'meeting_room',
      tile: 'var(--tile-purple)',
      title: 'Aufgeräumte Lobby',
      text: 'Das Spiel steht jetzt groß oben, Wechseln und Einstellungen sind getrennt.',
      link: '/multiplayer',
    },
    {
      icon: 'meeting_room',
      tile: 'var(--tile-pink)',
      title: 'Beim Host anfragen',
      text: 'Kein Code? Tippe bei einer offenen Lobby auf „Anfragen“, der Host lässt dich rein.',
      link: '/multiplayer',
    },
    {
      icon: 'person_add',
      tile: 'var(--tile-blue)',
      title: 'Freunde schneller hinzufügen',
      text: 'Tippe in der Lobby, im Spiel oder in der Rangliste auf ein Profilbild.',
      link: '/multiplayer',
    },
  ],
};
