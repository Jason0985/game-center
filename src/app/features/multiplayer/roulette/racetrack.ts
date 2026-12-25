import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import {
  BOTTOM,
  LEFT,
  ORPH_END_LEFT,
  ORPH_END_RIGHT,
  RIGHT,
  SeriesKey,
  TOP,
  TrackSpot,
  trackBet,
  trackSize,
  trackSpotAt,
  VOISINS_END,
} from './racetrack.model';
import { betNumbers, colorOf } from './roulette.model';

interface Cell {
  n: number;
  path: string;
  x: number;
  y: number;
  color: string;
}

// Rennbahn neben dem Tableau. Drücken zeigt, was gesetzt wird (auch beim Schieben des Fingers,
// die Felder sind klein); erst Loslassen setzt, daneben loslassen bricht ab.
@Component({
  selector: 'app-racetrack',
  template: `
    @let s = size();
    @if (s.straight > 0) {
      <svg [attr.viewBox]="'0 0 ' + s.width + ' ' + s.height" aria-hidden="true">
        @for (cell of cells(); track cell.n) {
          <path
            class="cell"
            [attr.d]="cell.path"
            [attr.data-color]="cell.color"
            [class.on]="active().has(cell.n)"
            [class.win]="winning() === cell.n"
          />
        }
        @for (zone of zones(); track zone.key) {
          <path class="zone" [attr.d]="zone.path" [class.on]="activeSeries() === zone.key" />
          <text
            class="zone-label"
            [attr.transform]="'translate(' + s.outer + ' ' + zone.y + ') rotate(-90)'"
            [attr.font-size]="labelSize()"
          >
            {{ zone.label }}
          </text>
        }
        @for (cell of cells(); track cell.n) {
          <text class="number" [attr.x]="cell.x" [attr.y]="cell.y" [attr.font-size]="numberSize()">
            {{ cell.n }}
          </text>
        }
      </svg>
    }
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      min-height: 0;
      cursor: pointer;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    path {
      stroke: var(--line);
      stroke-width: 1;
      transition: fill 180ms var(--ease-ios);
    }

    .cell[data-color='red'] {
      fill: var(--red);
    }

    .cell[data-color='black'] {
      fill: var(--black);
    }

    .cell[data-color='green'] {
      fill: var(--green);
    }

    .zone {
      fill: var(--felt-dark);
    }

    .cell.on,
    .cell.win {
      fill: #b98a1d;
    }

    .zone.on {
      fill: #7a5c14;
    }

    text {
      fill: #ffffff;
      font-weight: 800;
      dominant-baseline: central;
      text-anchor: middle;
      pointer-events: none;
    }

    .zone-label {
      letter-spacing: 0.02em;
    }
  `,
  host: {
    role: 'group',
    'aria-label': 'Rennbahn: Nachbarn und Serien setzen',
    '(pointerdown)': 'press($event)',
    '(pointermove)': 'move($event)',
    '(pointerup)': 'release()',
    '(pointercancel)': 'show(null)',
  },
})
export class Racetrack {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly winning = input<number | null>(null);
  readonly disabled = input(false);
  // Was gerade unter dem Finger liegt (null = losgelassen)
  readonly preview = output<TrackSpot | null>();
  readonly place = output<TrackSpot>();

  private readonly box = signal({ width: 0, height: 0 });
  readonly size = computed(() => trackSize(this.box().width, this.box().height));
  private readonly spot = signal<TrackSpot | null>(null);
  private pressed = false;

  readonly activeSeries = computed(() => {
    const spot = this.spot();
    return spot && 'series' in spot ? spot.series : null;
  });
  readonly active = computed(() => {
    const spot = this.spot();
    return new Set(
      spot ? Object.keys(trackBet(spot).pieces).flatMap((key) => betNumbers(key) ?? []) : [],
    );
  });

  readonly numberSize = computed(() => Math.min(13, Math.max(8, this.size().cell * 0.72)));
  readonly labelSize = computed(() =>
    Math.min(13, Math.max(8, Math.min(this.size().inner * 0.55, this.size().cell * 0.8))),
  );

  readonly cells = computed((): Cell[] => {
    const { width, outer, inner, straight, cell } = this.size();
    const end = outer + straight;
    const middle = (outer + inner) / 2;
    const make = (n: number, path: string, x: number, y: number): Cell => ({
      n,
      path,
      x,
      y,
      color: colorOf(n),
    });
    const side = (list: readonly number[], x1: number, x2: number) =>
      list.map((n, i) => {
        const y = outer + i * cell;
        return make(n, `M${x1} ${y}H${x2}V${y + cell}H${x1}Z`, (x1 + x2) / 2, y + cell / 2);
      });
    // Winkel im Uhrzeigersinn ab links (oben) bzw. ab rechts (unten)
    const arc = (list: readonly number[], centerY: number, start: number) =>
      list.map((n, i) => {
        const step = Math.PI / list.length;
        const at = (radius: number, angle: number) =>
          [outer + radius * Math.cos(angle), centerY + radius * Math.sin(angle)] as const;
        const a = start + i * step;
        const b = a + step;
        const [x, y] = at(middle, a + step / 2);
        return make(
          n,
          `M${at(outer, a)}A${outer} ${outer} 0 0 1 ${at(outer, b)}L${at(inner, b)}` +
            `A${inner} ${inner} 0 0 0 ${at(inner, a)}Z`,
          x,
          y,
        );
      });
    return [
      ...arc(TOP, outer, Math.PI),
      ...side(RIGHT, outer + inner, width),
      ...arc(BOTTOM, end, 0),
      ...side(LEFT, 0, outer - inner),
    ];
  });

  readonly zones = computed((): { key: SeriesKey; label: string; path: string; y: number }[] => {
    const { outer, inner, straight, cell, zeroEnd } = this.size();
    const left = outer - inner;
    const right = outer + inner;
    const end = outer + straight;
    const voisins = outer + VOISINS_END * cell;
    const orphLeft = outer + ORPH_END_LEFT * cell;
    const orphRight = outer + ORPH_END_RIGHT * cell;
    // Wenig Platz (kleines Handy): kurze Namen
    const long = (voisins - zeroEnd) / this.labelSize() > 7;
    return [
      {
        key: 'zero',
        label: long ? '0-SPIEL' : '0',
        path: `M${left} ${outer}A${inner} ${inner} 0 0 1 ${right} ${outer}V${zeroEnd}H${left}Z`,
        y: (outer - inner + zeroEnd) / 2,
      },
      {
        key: 'voisins',
        label: long ? 'SERIE 0/2/3' : '0/2/3',
        path: `M${left} ${zeroEnd}H${right}V${voisins}H${left}Z`,
        y: (zeroEnd + voisins) / 2,
      },
      {
        key: 'orph',
        label: 'ORPH.',
        path: `M${left} ${voisins}H${right}V${orphRight}L${left} ${orphLeft}Z`,
        y: (voisins + (orphLeft + orphRight) / 2) / 2,
      },
      {
        key: 'tiers',
        label: long ? 'SERIE 5/8' : '5/8',
        path: `M${left} ${orphLeft}L${right} ${orphRight}V${end}A${inner} ${inner} 0 0 1 ${left} ${end}Z`,
        y: ((orphLeft + orphRight) / 2 + end + inner) / 2,
      },
    ];
  });

  constructor() {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.box.set({ width, height });
    });
    observer.observe(this.host.nativeElement);
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  press(event: PointerEvent): void {
    if (this.disabled() || event.button !== 0) return;
    this.pressed = true;
    this.host.nativeElement.setPointerCapture(event.pointerId);
    this.move(event);
  }

  move(event: PointerEvent): void {
    if (!this.pressed) return;
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.show(trackSpotAt(event.clientX - rect.left, event.clientY - rect.top, this.size()), true);
  }

  release(): void {
    const spot = this.spot();
    this.show(null);
    if (spot) this.place.emit(spot);
  }

  show(spot: TrackSpot | null, pressed = false): void {
    this.pressed = pressed;
    if (JSON.stringify(spot) === JSON.stringify(this.spot())) return;
    this.spot.set(spot);
    this.preview.emit(spot);
  }
}
