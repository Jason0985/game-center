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
  version: '6.11',
  highlights: [
    {
      icon: 'style',
      tile: 'var(--tile-red)',
      title: 'Echte Karten bei Durak',
      text: 'Klassisches Blatt mit Bildkarten, verziertem Ass und roter Gitter-Rückseite.',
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
    {
      icon: 'smartphone',
      tile: 'var(--tile-orange)',
      title: 'Imposter an einem Handy',
      text: 'In der Imposter-Lobby „Ein Handy für alle“ wählen – deine Einstellungen gehen in die lokale Version mit.',
      link: '/multiplayer',
    },
  ],
};
