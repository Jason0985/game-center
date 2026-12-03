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
  version: '6.1',
  highlights: [
    {
      icon: 'notifications',
      tile: 'var(--tile-pink)',
      title: 'Mitteilungen von oben',
      text: 'Die Glocke öffnet die Mitteilungen über der Seite – nach oben wischen schließt sie.',
      // Öffnet das Panel über dem Homescreen
      link: '/notifications',
    },
    {
      icon: 'group_add',
      tile: 'var(--tile-purple)',
      title: 'Anfragen im Profil',
      text: 'Freundschaftsanfragen direkt im Profil annehmen, ablehnen oder zurückziehen.',
      link: '/profile',
    },
    {
      icon: 'compare_arrows',
      tile: 'var(--tile-blue)',
      title: 'Direktvergleich',
      text: 'Tippe auf einen Freund und sieh, wer bei welchem Spiel öfter gewinnt.',
      link: '/profile',
    },
    {
      icon: 'cloud_done',
      tile: 'var(--tile-teal)',
      title: 'Mehr im Konto',
      text: 'Tischtennis und Imposter lokal speichern mit Konto – auf jedem Gerät gleich.',
      link: '/collection',
    },
  ],
};
