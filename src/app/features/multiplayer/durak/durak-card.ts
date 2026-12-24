import { Component, computed, input } from '@angular/core';
import { cardName, DurakCard, DurakSuit, isRed } from './durak.model';

// Klassisches französisches Blatt für Durak: Bilder aus „SVG-cards“ (David Bellot, Huub de
// Beer; LGPL-2.1, siehe assets/cards/LICENSE). Jede Karte ist eine eigene Datei in
// assets/cards und wird als Bild gezeigt: Der Browser zeichnet sie einmal und nutzt das Bild
// danach wieder (als eingebettete Vektorgrafik hing das Aufnehmen vieler Karten spürbar).
// card null = Rückseite. Größe kommt wie bei allen Karten über
// --card-w/--card-h vom Elternteil. Rand und Rundung zeichnet die Hülle; das Bild sitzt mit
// etwas Luft darin, damit die Eckzeichen nicht von der Rundung abgeschnitten werden.
export const CARD_DIR = 'assets/cards';

const SUIT: Record<DurakSuit, string> = { C: 'club', D: 'diamond', H: 'heart', S: 'spade' };
const RANK: Record<string, string> = { J: 'jack', Q: 'queen', K: 'king', A: '1' };

/** Name des Symbols in der Kartendatei, z. B. 'QH' → 'heart_queen', null → 'back'. */
export function cardSymbol(card: DurakCard | null): string {
  if (!card) return 'back';
  const rank = card.slice(0, -1);
  return `${SUIT[card.slice(-1) as DurakSuit]}_${RANK[rank] ?? rank}`;
}

@Component({
  selector: 'app-durak-card',
  template: ` <img [src]="src()" alt="" draggable="false" /> `,
  styleUrl: './durak-card.scss',
  host: {
    role: 'img',
    '[attr.aria-label]': "card() ? label() : 'Verdeckte Karte'",
    '[attr.data-kind]': "card() ? 'face' : 'back'",
    '[attr.data-red]': 'red() || null',
  },
})
export class DurakCardView {
  constructor() {
    preloadCards();
  }

  readonly card = input.required<DurakCard | null>();

  readonly src = computed(() => `${CARD_DIR}/${cardSymbol(this.card())}.webp`);
  readonly red = computed(() => {
    const card = this.card();
    return !!card && isRed(card.slice(-1) as DurakSuit);
  });
  readonly label = computed(() => {
    const card = this.card();
    return card ? cardName(card) : '';
  });
}

// Alle Kartenbilder einmal vorab laden, damit gezogene oder aufgenommene Karten nicht erst
// leer erscheinen
let preloaded = false;
export function preloadCards(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  const ranks = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const cards: (DurakCard | null)[] = [null];
  for (const suit of Object.keys(SUIT)) for (const rank of ranks) cards.push(rank + suit);
  for (const card of cards) {
    const image = new Image();
    image.decoding = 'async';
    image.src = `${CARD_DIR}/${cardSymbol(card)}.webp`;
  }
}
