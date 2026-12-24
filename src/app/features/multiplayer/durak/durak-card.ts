import { Component, computed, input } from '@angular/core';
import { cardName, DurakCard, DurakSuit, isRed } from './durak.model';

// Klassisches französisches Blatt für Durak: Bilder aus „SVG-cards“ (David Bellot, Huub de
// Beer; LGPL-2.1, siehe assets/cards/LICENSE). Jede Karte ist ein Symbol in
// assets/cards/cards.svg; card null = Rückseite. Größe kommt wie bei allen Karten über
// --card-w/--card-h vom Elternteil. Rand und Rundung zeichnet die Hülle; das Bild sitzt mit
// etwas Luft darin, damit die Eckzeichen nicht von der Rundung abgeschnitten werden.
export const CARD_SPRITE = 'assets/cards/cards.svg';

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
  template: `
    <svg viewBox="-7 -7 183.075 258.64" preserveAspectRatio="none" aria-hidden="true">
      <use [attr.href]="href()" />
    </svg>
  `,
  styleUrl: './durak-card.scss',
  host: {
    role: 'img',
    '[attr.aria-label]': "card() ? label() : 'Verdeckte Karte'",
    '[attr.data-kind]': "card() ? 'face' : 'back'",
    '[attr.data-red]': 'red() || null',
  },
})
export class DurakCardView {
  readonly card = input.required<DurakCard | null>();

  readonly href = computed(() => `${CARD_SPRITE}#${cardSymbol(this.card())}`);
  readonly red = computed(() => {
    const card = this.card();
    return !!card && isRed(card.slice(-1) as DurakSuit);
  });
  readonly label = computed(() => {
    const card = this.card();
    return card ? cardName(card) : '';
  });
}
