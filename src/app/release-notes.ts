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
  version: '6.13',
  highlights: [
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
    {
      icon: 'style',
      tile: 'var(--tile-red)',
      title: 'Echte Karten bei Durak',
      text: 'Klassisches Blatt mit echten Bildkarten und roter Rückseite.',
      link: '/multiplayer',
    },
    {
      icon: 'qr_code_2',
      tile: 'var(--tile-green)',
      title: 'Einladen per QR-Code',
      text: 'In der Lobby unter „Einladen“: QR-Code scannen und man ist direkt drin.',
      link: '/multiplayer',
    },
  ],
};
