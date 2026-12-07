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
  version: '6.4',
  highlights: [
    {
      icon: 'content_paste',
      tile: 'var(--tile-blue)',
      title: 'Eigene F1-Setups',
      text: 'Setup aus Discord einfügen – Quali und Rennen stehen nebeneinander, Unterschiede leuchten.',
      link: '/collection/f1-strategy',
    },
    {
      icon: 'vibration',
      tile: 'var(--tile-purple)',
      title: 'Spürbares Feedback',
      text: 'Jede Taste gibt einen kurzen Tick – jetzt auch auf dem iPhone. Abschaltbar in den Einstellungen.',
      link: '/settings',
    },
    {
      icon: 'style',
      tile: 'var(--tile-pink)',
      title: 'Neues Logo',
      text: 'Drei Karten im Fächer, auf dem iPhone nach erneutem Hinzufügen zum Home-Bildschirm.',
    },
    {
      icon: 'notifications',
      tile: 'var(--tile-pink)',
      title: 'Mitteilungen von oben',
      text: 'Die Glocke öffnet die Mitteilungen über der Seite – nach oben wischen schließt sie.',
      // Öffnet das Panel über dem Homescreen
      link: '/notifications',
    },
  ],
};
