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
  version: '6.12',
  highlights: [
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
    {
      icon: 'shield',
      tile: 'var(--tile-red)',
      title: 'Neu: Durak',
      text: 'Das russische Kartenspiel für 2–6 Spieler – angreifen, schlagen, zulegen. Wer zuletzt Karten hält, ist der Durak.',
      link: '/multiplayer',
    },
  ],
};
