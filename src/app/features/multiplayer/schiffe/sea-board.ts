import { Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { cellName, SEA_SIZE } from './schiffe.model';

// Feld unter dem Finger; außerhalb des Bretts kleiner 0 oder größer 9
export interface SeaPoint {
  x: number;
  y: number;
}

const xy = (cell: number) => ({ cell, x: cell % SEA_SIZE, y: Math.floor(cell / SEA_SIZE) });

// Ein Feld mit 10 × 10 Kästchen als SVG (1 Einheit = 1 Kästchen, links und oben die Beschriftung).
// Zeichnet nur und meldet Zeiger und Tastatur; was sie bedeuten, entscheidet das Brett.
@Component({
  selector: 'app-sea-board',
  template: `
    <svg
      viewBox="-0.72 -0.72 10.84 10.84"
      [attr.role]="active() ? 'application' : 'img'"
      [attr.aria-label]="label() + (active() ? '. ' + focusText() : '')"
      [attr.tabindex]="active() ? 0 : null"
      [class.active]="active()"
      (pointerdown)="down($event)"
      (pointermove)="move($event)"
      (pointerup)="up($event)"
      (pointercancel)="cancel()"
      (keydown)="key($event)"
      (blur)="cursor.set(null)"
    >
      <rect class="sea" width="10" height="10" rx="0.3" />
      <path class="grid" [attr.d]="grid" />
      @for (i of steps; track i) {
        <text class="axis" [attr.x]="i + 0.5" y="-0.2">{{ letters[i] }}</text>
        <text class="axis" x="-0.36" [attr.y]="i + 0.66">{{ i + 1 }}</text>
      }

      @if (aim() !== null) {
        @let target = at(aim()!);
        <g class="aim" [class.pending]="pending()">
          <rect x="0" [attr.y]="target.y" width="10" height="1" />
          <rect [attr.x]="target.x" y="0" width="1" height="10" />
        </g>
      }

      @for (ship of hulls(); track ship.index) {
        <g
          class="ship"
          [class.sunk]="ship.sunk"
          [class.bad]="bad() === ship.index"
          [class.held]="held() === ship.index"
          [style.transform]="'translate(' + ship.x + 'px,' + ship.y + 'px)'"
        >
          <rect
            class="hull"
            x="0.1"
            y="0.1"
            [attr.width]="ship.w - 0.2"
            [attr.height]="ship.h - 0.2"
            rx="0.4"
          />
          @for (deck of ship.decks; track $index) {
            <circle class="deck" [attr.cx]="deck.x" [attr.cy]="deck.y" r="0.15" />
          }
        </g>
      }

      @for (mark of waterMarks(); track mark.cell) {
        <circle class="water" [attr.cx]="mark.x + 0.5" [attr.cy]="mark.y + 0.5" r="0.09" />
      }
      @for (mark of marks(); track mark.cell) {
        <g [class]="'mark ' + (mark.hit ? 'hit' : 'miss')" [class.last]="mark.cell === last()">
          @if (mark.cell === last()) {
            <circle class="ring" [attr.cx]="mark.x + 0.5" [attr.cy]="mark.y + 0.5" r="0.46" />
          }
          @if (mark.hit) {
            <circle class="fire" [attr.cx]="mark.x + 0.5" [attr.cy]="mark.y + 0.5" r="0.34" />
            <path
              class="cross"
              [attr.d]="'M' + (mark.x + 0.35) + ' ' + (mark.y + 0.35) + 'l.3 .3m0-.3l-.3 .3'"
            />
          } @else {
            <circle class="splash" [attr.cx]="mark.x + 0.5" [attr.cy]="mark.y + 0.5" r="0.17" />
          }
        </g>
      }

      @if (aim() !== null) {
        @let target = at(aim()!);
        <circle
          class="target"
          [class.pending]="pending()"
          [attr.cx]="target.x + 0.5"
          [attr.cy]="target.y + 0.5"
          r="0.4"
        />
      }
      @if (cursor() !== null) {
        @let focus = at(cursor()!);
        <rect
          class="cursor"
          [attr.x]="focus.x + 0.04"
          [attr.y]="focus.y + 0.04"
          width="0.92"
          height="0.92"
          rx="0.15"
        />
      }
    </svg>
  `,
  styleUrl: './sea-board.scss',
})
export class SeaBoard {
  private readonly svg = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly label = input.required<string>();
  // Sichtbare Schiffe (Listen von Feldern) und welche davon versenkt sind
  readonly ships = input<readonly (readonly number[])[]>([]);
  readonly sunk = input<readonly (readonly number[])[]>([]);
  readonly shots = input<readonly number[]>([]);
  readonly hits = input<readonly number[]>([]);
  // Sicheres Wasser rund um versenkte Schiffe
  readonly water = input<readonly number[]>([]);
  readonly last = input<number | null>(null);
  readonly aim = input<number | null>(null);
  // Schuss ist unterwegs
  readonly pending = input(false);
  // Schiff in der Hand bzw. gerade an einer Stelle, die nicht geht
  readonly held = input<number | null>(null);
  readonly bad = input<number | null>(null);
  readonly active = input(false);

  readonly press = output<SeaPoint>();
  readonly drag = output<SeaPoint>();
  readonly release = output<SeaPoint>();
  readonly abort = output<void>();
  // Eingabetaste oder Leertaste auf einem Feld
  readonly choose = output<number>();

  readonly steps = Array.from({ length: SEA_SIZE }, (_, i) => i);
  readonly letters = 'ABCDEFGHIJ';
  readonly grid = this.steps
    .slice(1)
    .map((i) => `M${i} 0v10M0 ${i}h10`)
    .join('');
  readonly at = xy;
  readonly cursor = signal<number | null>(null);
  private pointer: number | null = null;

  readonly hulls = computed(() => {
    const sunk = new Set(this.sunk().map((ship) => ship[0]));
    return this.ships().map((cells, index) => {
      const { x, y } = xy(cells[0]);
      const vertical = cells.length > 1 && cells[1] - cells[0] === SEA_SIZE;
      return {
        index,
        x,
        y,
        w: vertical ? 1 : cells.length,
        h: vertical ? cells.length : 1,
        decks: cells.map((_, i) => ({
          x: 0.5 + (vertical ? 0 : i),
          y: 0.5 + (vertical ? i : 0),
        })),
        sunk: sunk.has(cells[0]),
      };
    });
  });
  readonly marks = computed(() => {
    const hits = new Set(this.hits());
    return this.shots().map((cell) => ({ ...xy(cell), hit: hits.has(cell) }));
  });
  readonly waterMarks = computed(() => {
    const shots = new Set(this.shots());
    return this.water()
      .filter((cell) => !shots.has(cell))
      .map(xy);
  });
  readonly focusText = computed(() => {
    const cell = this.cursor();
    if (cell === null) return 'Pfeiltasten wählen ein Feld, Enter bestätigt';
    const state = this.hits().includes(cell)
      ? ', Treffer'
      : this.shots().includes(cell)
        ? ', Wasser'
        : this.ships().some((ship) => ship.includes(cell))
          ? ', Schiff'
          : '';
    return cellName(cell) + state;
  });

  down(event: PointerEvent): void {
    if (!this.active() || this.pointer !== null || event.button !== 0) return;
    const point = this.pointOf(event);
    if (!point) return;
    this.pointer = event.pointerId;
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    this.press.emit(point);
  }

  move(event: PointerEvent): void {
    const point = event.pointerId === this.pointer ? this.pointOf(event) : null;
    if (point) this.drag.emit(point);
  }

  up(event: PointerEvent): void {
    if (event.pointerId !== this.pointer) return;
    this.pointer = null;
    const point = this.pointOf(event);
    if (point) this.release.emit(point);
    else this.abort.emit();
  }

  cancel(): void {
    if (this.pointer === null) return;
    this.pointer = null;
    this.abort.emit();
  }

  key(event: KeyboardEvent): void {
    if (!this.active()) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -10, ArrowDown: 10 }[event.key];
    const cell = this.cursor();
    if (step !== undefined) {
      event.preventDefault();
      if (cell === null) return this.cursor.set(0);
      const next = cell + step;
      // Links und rechts nicht in die Nachbarzeile rutschen
      const row = Math.floor(cell / SEA_SIZE) === Math.floor(next / SEA_SIZE);
      if (next >= 0 && next < SEA_SIZE * SEA_SIZE && (row || Math.abs(step) === SEA_SIZE)) {
        this.cursor.set(next);
      }
    } else if ((event.key === 'Enter' || event.key === ' ') && cell !== null) {
      event.preventDefault();
      this.choose.emit(cell);
    }
  }

  private pointOf(event: PointerEvent): SeaPoint | null {
    const svg = this.svg.nativeElement.querySelector('svg')!;
    const matrix = svg.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
    return { x: Math.floor(point.x), y: Math.floor(point.y) };
  }
}
