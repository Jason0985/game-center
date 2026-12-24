import { Component, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { cardName, DurakCard, DurakSuit, isRed, suitPath } from './durak.model';

// Klassisches Blatt für Durak (eigene Zeichnung): Eckzeichen mit deutschen Kürzeln (B, D, K,
// A), Zahlenkarten mit den Farbsymbolen wie gedruckt (untere Hälfte gedreht), Ass mit großem
// verziertem Symbol, Bube/Dame/König als Doppelbild. card null = Rückseite mit rotem Gitter
// und Rosette. Größe kommt wie bei allen Karten über --card-w/--card-h vom Elternteil.

interface Pip {
  x: number;
  y: number;
  flip: boolean;
}

// Spalten und Zeilen im Bild (100 × 140)
const L = 33;
const M = 50;
const R = 67;
const ROWS4 = [30, 56.7, 83.3, 110];
const PIPS: Record<number, [number, number][]> = {
  6: [L, R].flatMap((x) => [30, 70, 110].map((y): [number, number] => [x, y])),
  7: [...[L, R].flatMap((x) => [30, 70, 110].map((y): [number, number] => [x, y])), [M, 50]],
  8: [
    ...[L, R].flatMap((x) => [30, 70, 110].map((y): [number, number] => [x, y])),
    [M, 50],
    [M, 90],
  ],
  9: [...[L, R].flatMap((x) => ROWS4.map((y): [number, number] => [x, y])), [M, 70]],
  10: [...[L, R].flatMap((x) => ROWS4.map((y): [number, number] => [x, y])), [M, 43.3], [M, 96.7]],
};
const PIP_SIZE = 17;

// Deutsche Kürzel wie auf dem Spieltisch
const INDEX: Record<string, string> = { J: 'B', Q: 'D', K: 'K', A: 'A' };

@Component({
  selector: 'app-durak-card',
  template: `
    @if (face(); as f) {
      <svg class="art" viewBox="0 0 100 140" aria-hidden="true">
        <!-- Eckzeichen oben links und gedreht unten rechts -->
        @for (turn of corners; track turn) {
          <g [attr.transform]="'rotate(' + turn + ' 50 70)'">
            <text
              class="ix"
              x="11.5"
              y="23"
              text-anchor="middle"
              [class.ix--ten]="f.index === '10'"
            >
              {{ f.index }}
            </text>
            <path [attr.d]="f.path" transform="translate(6 27) scale(0.46)" />
          </g>
        }

        @switch (f.kind) {
          @case ('pips') {
            @for (pip of f.pips; track $index) {
              <path
                [attr.d]="f.path"
                [attr.transform]="
                  'translate(' +
                  (pip.x - pipSize / 2) +
                  ' ' +
                  (pip.y - pipSize / 2) +
                  ') scale(' +
                  pipSize / 24 +
                  ')' +
                  (pip.flip ? ' rotate(180 12 12)' : '')
                "
              />
            }
          }
          @case ('ace') {
            <circle class="ace-ring" cx="50" cy="70" r="29" />
            <circle class="ace-ring ace-ring--thin" cx="50" cy="70" r="33" />
            @for (angle of aceDots; track angle) {
              <circle
                class="ace-dot"
                r="1.6"
                [attr.cx]="50 + 37 * cos(angle)"
                [attr.cy]="70 + 37 * sin(angle)"
              />
            }
            <path [attr.d]="f.path" transform="translate(28 48) scale(1.833)" />
          }
          @default {
            <rect class="court-frame" x="19" y="20" width="62" height="100" rx="3" />
            @for (turn of corners; track turn) {
              <g [attr.transform]="'rotate(' + turn + ' 50 70)'">
                <ng-container
                  [ngTemplateOutlet]="figure"
                  [ngTemplateOutletContext]="{ $implicit: f }"
                />
              </g>
            }
            <line class="court-mid" x1="19" y1="70" x2="81" y2="70" />
          }
        }

        <!-- Obere Hälfte einer Bildkarte; die untere ist dieselbe, um 180° gedreht -->
        <ng-template #figure let-f>
          <g class="figure" [attr.data-rank]="f.rank">
            <!-- Gewand mit Streifen und goldener Borte -->
            <path class="robe" d="M27 70 L31 55 Q50 49 69 55 L73 70 Z" [attr.fill]="f.main" />
            <path d="M44 52 L42 70 L58 70 L56 52 Q50 50.5 44 52 Z" [attr.fill]="f.second" />
            <path class="trim" d="M31 55 Q50 49 69 55" />
            <path class="trim trim--thin" d="M42.5 60 L57.5 60 M42 65 L58 65" />
            @for (x of [35, 39, 61, 65]; track x) {
              <circle class="gold-dot" [attr.cx]="x" cy="63" r="1.1" />
            }

            <!-- Haare bzw. Schleier hinter dem Kopf -->
            @if (f.rank === 'Q') {
              <path class="hair" d="M40 30 Q38 44 40 53 L44 51 Q43 40 45 31 Z" />
              <path class="hair" d="M60 30 Q62 44 60 53 L56 51 Q57 40 55 31 Z" />
            }

            <!-- Gesicht -->
            <ellipse class="skin" cx="50" cy="38" rx="7.6" ry="9" />
            <circle class="eye" cx="47.2" cy="37" r="0.9" />
            <circle class="eye" cx="52.8" cy="37" r="0.9" />
            <path class="mouth" d="M48 43 Q50 44.2 52 43" />

            @switch (f.rank) {
              @case ('K') {
                <!-- Bart, Krone, Schwert -->
                <path
                  class="beard"
                  d="M43 41 Q44 50 50 51.5 Q56 50 57 41 Q53.5 45.5 50 45.5 Q46.5 45.5 43 41 Z"
                />
                <path
                  class="gold"
                  d="M41.5 31 L41.5 22.5 L45 26.5 L50 21 L55 26.5 L58.5 22.5 L58.5 31 Z"
                />
                <circle class="jewel" cx="50" cy="27.5" r="1.4" [attr.fill]="f.second" />
                <path class="blade" d="M70 26 L70 58" />
                <path class="gold-stroke" d="M66.5 54 L73.5 54 M70 58 L70 63" />
              }
              @case ('Q') {
                <!-- Haar über der Stirn, Diadem, Blume -->
                <path
                  class="hair"
                  d="M42.4 35 Q43 28.5 50 28 Q57 28.5 57.6 35 Q54 31.5 50 31.5 Q46 31.5 42.4 35 Z"
                />
                <path
                  class="gold"
                  d="M43.5 29 L46 24.5 L50 27.5 L54 24.5 L56.5 29 Q50 26.8 43.5 29 Z"
                />
                <path class="stem" d="M30 64 Q31 52 29 42" />
                @for (angle of [0, 72, 144, 216, 288]; track angle) {
                  <ellipse
                    class="petal"
                    cx="29"
                    cy="37.5"
                    rx="1.9"
                    ry="3.4"
                    [attr.fill]="f.main"
                    [attr.transform]="'rotate(' + angle + ' 29 41)'"
                  />
                }
                <circle class="gold-dot" cx="29" cy="41" r="1.4" />
              }
              @default {
                <!-- Bube: Kappe mit Feder, Hellebarde -->
                <path
                  class="hair"
                  d="M42.6 37 Q42 30 50 29.5 Q58 30 57.4 37 Q55 33 50 33 Q45 33 42.6 37 Z"
                />
                <path d="M41 30.5 Q50 22 59 30.5 Q50 28 41 30.5 Z" [attr.fill]="f.second" />
                <path class="feather" d="M56 27 Q63 19 65 23 Q60 24 57.5 28.5 Z" />
                <path class="blade" d="M31 24 L31 66" />
                <path class="axe" d="M31 26 L26 30 L31 34 M31 26 L35 28 L31 30" />
              }
            }

            <!-- Farbe der Karte in der Ecke des Bildes -->
            <path [attr.d]="f.path" transform="translate(22.5 23.5) scale(0.42)" />
          </g>
        </ng-template>
      </svg>
    } @else {
      <span class="lattice"></span>
      <svg class="rosette" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="15" class="ro-bg" />
        @for (angle of petals; track angle) {
          <ellipse
            class="ro-petal"
            cx="20"
            cy="9.5"
            rx="3.2"
            ry="7"
            [attr.transform]="'rotate(' + angle + ' 20 20)'"
          />
        }
        <circle cx="20" cy="20" r="4.5" class="ro-core" />
        <circle cx="20" cy="20" r="1.8" class="ro-dot" />
      </svg>
    }
  `,
  styleUrl: './durak-card.scss',
  imports: [NgTemplateOutlet],
  host: {
    role: 'img',
    '[attr.aria-label]': "card() ? label() : 'Verdeckte Karte'",
    '[attr.data-kind]': "card() ? 'face' : 'back'",
    '[attr.data-red]': 'red() || null',
  },
})
export class DurakCardView {
  readonly card = input.required<DurakCard | null>();

  readonly corners = [0, 180];
  readonly pipSize = PIP_SIZE;
  readonly aceDots = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
  readonly petals = [0, 45, 90, 135, 180, 225, 270, 315];
  readonly cos = Math.cos;
  readonly sin = Math.sin;

  readonly red = computed(() => {
    const card = this.card();
    return !!card && isRed(card.slice(-1) as DurakSuit);
  });
  readonly label = computed(() => {
    const card = this.card();
    return card ? cardName(card) : '';
  });

  readonly face = computed(() => {
    const card = this.card();
    if (!card) return null;
    const suit = card.slice(-1) as DurakSuit;
    const rank = card.slice(0, -1);
    const red = isRed(suit);
    const value = Number(rank);
    const kind = Number.isNaN(value) ? (rank === 'A' ? 'ace' : 'court') : 'pips';
    return {
      rank,
      kind,
      index: INDEX[rank] ?? rank,
      path: suitPath(suit),
      pips:
        kind === 'pips' ? (PIPS[value] ?? []).map(([x, y]): Pip => ({ x, y, flip: y > 70 })) : [],
      // Bildkarten: rote Farben mit rotem Gewand und blauem Futter, schwarze umgekehrt
      main: red ? '#c3262e' : '#23469b',
      second: red ? '#23469b' : '#c3262e',
    };
  });
}
