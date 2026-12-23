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
  version: '6.8',
  highlights: [
    {
      icon: 'smartphone',
      tile: 'var(--tile-orange)',
      title: 'Imposter an einem Handy',
      text: 'In der Imposter-Lobby „Ein Handy für alle“ wählen – deine Einstellungen gehen in die lokale Version mit.',
      link: '/multiplayer',
    },
    {
      icon: 'bedtime',
      tile: 'var(--tile-purple)',
      title: 'Ins Bett gehen',
      text: 'Der Ankunftsplaner sagt dir, wann du schlafen gehst – Standard 8 Stunden, abschaltbar.',
      link: '/collection/arrival-planner',
    },
    {
      icon: 'tire_repair',
      tile: 'var(--tile-pink)',
      title: 'Reifen je Strecke',
      text: 'Im i bei jeder F1-Strecke: welche C-Mischung Soft, Medium und Hard ist – mit optimaler Temperatur.',
      link: '/collection/f1-strategy',
    },
    {
      icon: 'content_paste',
      tile: 'var(--tile-blue)',
      title: 'Eigene F1-Setups',
      text: 'Setup aus Discord einfügen – Quali und Rennen stehen nebeneinander, Unterschiede leuchten.',
      link: '/collection/f1-strategy',
    },
  ],
};
