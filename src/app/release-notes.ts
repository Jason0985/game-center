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
  version: '6.14',
  highlights: [
    {
      icon: 'track_changes',
      tile: 'var(--tile-green)',
      title: 'Roulette',
      text: 'Neu im Multiplayer: Alle setzen, und wenn alle bereit sind, dreht sich der Kessel.',
      link: '/multiplayer',
    },
    {
      icon: 'toll',
      tile: 'var(--tile-orange)',
      title: 'Eigene Chips',
      text: 'Blackjack und Roulette spielst du mit deinen Konto-Chips. Bei Bankrott gibt es nach 30 Minuten 500 neue.',
      link: '/multiplayer',
    },
    {
      icon: 'swap_horiz',
      tile: 'var(--tile-red)',
      title: 'Durak mit Schieben',
      text: 'In der Lobby einschalten: Mit gleichem Wert schiebst du den Angriff an den Nächsten weiter.',
      link: '/multiplayer',
    },
    {
      icon: 'auto_awesome',
      tile: 'var(--tile-purple)',
      title: 'Wizard-Spielblock',
      text: 'Ansagen und Stiche eintragen, die Punkte rechnet die App – mit der Geber-Regel.',
      link: '/collection/wizard',
    },
  ],
};
