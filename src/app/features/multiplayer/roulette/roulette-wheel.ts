import { Component, ElementRef, output, viewChild } from '@angular/core';
import { reducedMotion } from '../table/table-motion';
import { colorOf, WHEEL_ORDER } from './roulette.model';

const STEP = 360 / 37;
const SPIN_MS = 6800;
let instances = 0;
// Radien im viewBox (−100 … 100)
const TRACK_R = 87;
const REST_R = 56;
const COLORS = { green: '#1f8a4c', red: '#c0262d', black: '#1b1d22' };

const polar = (r: number, deg: number) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return `${(r * Math.cos(rad)).toFixed(2)} ${(r * Math.sin(rad)).toFixed(2)}`;
};
const wedge = (r1: number, r2: number, from: number, to: number) =>
  `M${polar(r2, from)} A${r2} ${r2} 0 0 1 ${polar(r2, to)} L${polar(r1, to)} A${r1} ${r1} 0 0 0 ${polar(r1, from)}Z`;

// Kessel mit Zahlenkranz, Kugelbahn und Kugel. spin(n) dreht den Kessel im Uhrzeigersinn und
// lässt die Kugel gegenläufig laufen, an Höhe verlieren, zweimal abprallen und im Fach von n
// liegen bleiben – Kessel und Kugel kommen gemeinsam zum Stehen.
@Component({
  selector: 'app-roulette-wheel',
  template: `
    <svg viewBox="-100 -100 200 200" aria-hidden="true">
      <defs>
        <radialGradient [attr.id]="uid + '-wood'" cx="50%" cy="45%" r="60%">
          <stop offset="70%" stop-color="#6b3a1d" />
          <stop offset="100%" stop-color="#3b1d0c" />
        </radialGradient>
        <radialGradient [attr.id]="uid + '-track'" r="50%">
          <stop offset="80%" stop-color="#2a2f36" />
          <stop offset="100%" stop-color="#4a525c" />
        </radialGradient>
        <radialGradient [attr.id]="uid + '-cone'" cx="45%" cy="40%" r="60%">
          <stop offset="0%" stop-color="#b98a4a" />
          <stop offset="65%" stop-color="#7a4a22" />
          <stop offset="100%" stop-color="#4a2a12" />
        </radialGradient>
        <radialGradient [attr.id]="uid + '-ball'" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff" />
          <stop offset="70%" stop-color="#dfe3e8" />
          <stop offset="100%" stop-color="#9aa3ad" />
        </radialGradient>
        <linearGradient [attr.id]="uid + '-gold'" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f6dc8b" />
          <stop offset="100%" stop-color="#b8862b" />
        </linearGradient>
      </defs>
      <circle r="99" [attr.fill]="'url(#' + uid + '-wood)'" />
      <circle r="93" [attr.fill]="'url(#' + uid + '-track)'" />
      <circle r="80" fill="none" [attr.stroke]="'url(#' + uid + '-gold)'" stroke-width="1.6" />

      <g #wheel class="wheel">
        @for (p of pockets; track p.n) {
          <path [attr.d]="p.outer" [attr.fill]="p.color" />
          <path [attr.d]="p.inner" [attr.fill]="p.color" opacity="0.82" />
          <text
            [attr.transform]="p.label"
            text-anchor="middle"
            dominant-baseline="central"
            class="num"
          >
            {{ p.n }}
          </text>
        }
        @for (p of pockets; track p.n) {
          <line
            [attr.x1]="p.sep1x"
            [attr.y1]="p.sep1y"
            [attr.x2]="p.sep2x"
            [attr.y2]="p.sep2y"
            class="sep"
            [attr.stroke]="'url(#' + uid + '-gold)'"
          />
        }
        <circle r="64.5" fill="none" [attr.stroke]="'url(#' + uid + '-gold)'" stroke-width="1.2" />
        <circle r="48" [attr.fill]="'url(#' + uid + '-cone)'" />
        <circle r="48" fill="none" [attr.stroke]="'url(#' + uid + '-gold)'" stroke-width="1.4" />
        <g [attr.fill]="'url(#' + uid + '-gold)'">
          <rect x="-2.2" y="-30" width="4.4" height="60" rx="2.2" />
          <rect x="-30" y="-2.2" width="60" height="4.4" rx="2.2" />
          <circle r="9" />
          @for (a of [0, 90, 180, 270]; track a) {
            <circle [attr.transform]="'rotate(' + a + ') translate(0 -30)'" r="4" />
          }
        </g>
        <circle r="4" fill="#f9e7b0" />
      </g>

      <g #orbit>
        <circle
          #ball
          [attr.cy]="-trackR"
          r="4.6"
          [attr.fill]="'url(#' + uid + '-ball)'"
          class="ball"
        />
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      aspect-ratio: 1;
      filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.45));
    }

    svg {
      display: block;
      width: 100%;
      height: 100%;
    }

    .num {
      fill: #ffffff;
      font-size: 7.4px;
      font-weight: 800;
      font-family: var(--font-family, system-ui);
    }

    .sep {
      stroke-width: 0.9;
    }

    .ball {
      filter: drop-shadow(0 1px 1.5px rgba(0, 0, 0, 0.6));
    }
  `,
})
export class RouletteWheel {
  readonly landed = output<number>();

  // Eigene Verlaufs-IDs je Kessel: Ist der kleine ausgeblendet, blieben sonst die Verläufe des
  // großen leer
  readonly uid = `rw${instances++}`;
  readonly trackR = TRACK_R;
  private readonly wheel = viewChild.required<ElementRef<SVGGElement>>('wheel');
  private readonly orbit = viewChild.required<ElementRef<SVGGElement>>('orbit');
  private readonly ball = viewChild.required<ElementRef<SVGCircleElement>>('ball');

  private wheelAngle = 0;
  private ballAngle = 0;
  private running: Animation[] = [];

  readonly pockets = WHEEL_ORDER.map((n, i) => {
    const mid = i * STEP;
    const from = mid - STEP / 2;
    const to = mid + STEP / 2;
    const rad = ((from - 90) * Math.PI) / 180;
    return {
      n,
      color: COLORS[colorOf(n)],
      outer: wedge(65, 79, from, to),
      inner: wedge(48, 65, from, to),
      label: `rotate(${mid}) translate(0 -72)`,
      sep1x: (48 * Math.cos(rad)).toFixed(2),
      sep1y: (48 * Math.sin(rad)).toFixed(2),
      sep2x: (79 * Math.cos(rad)).toFixed(2),
      sep2y: (79 * Math.sin(rad)).toFixed(2),
    };
  });

  // Ohne Animation auf n stellen (Kugel im Fach)
  place(n: number | null): void {
    this.stop();
    if (n === null) {
      this.apply(this.wheelAngle, this.ballAngle, TRACK_R);
      return;
    }
    this.ballAngle =
      this.wheelAngle + WHEEL_ORDER.indexOf(n as (typeof WHEEL_ORDER)[number]) * STEP;
    this.apply(this.wheelAngle, this.ballAngle, REST_R);
  }

  // Drehen bis n; Promise endet, wenn die Kugel liegt
  async spin(n: number): Promise<void> {
    this.stop();
    const index = WHEEL_ORDER.indexOf(n as (typeof WHEEL_ORDER)[number]);
    const wheelFrom = this.wheelAngle;
    const wheelTo = wheelFrom + 720 + Math.random() * 360;
    const target = wheelTo + index * STEP;
    const ballFrom = this.ballAngle;
    // Gegen den Uhrzeigersinn, mindestens 5 Runden, Ende genau im Fach
    let ballTo = target - 360 * Math.ceil((ballFrom - target) / 360 + 5);
    if (ballTo > ballFrom - 1800) ballTo -= 360;
    this.wheelAngle = wheelTo;
    this.ballAngle = ballTo;

    if (reducedMotion()) {
      this.apply(wheelTo, ballTo, REST_R);
      this.landed.emit(n);
      return;
    }

    const wheel = this.wheel().nativeElement.animate(
      [{ transform: `rotate(${wheelFrom}deg)` }, { transform: `rotate(${wheelTo}deg)` }],
      { duration: SPIN_MS, easing: 'cubic-bezier(0.22, 0.55, 0.3, 1)', fill: 'forwards' },
    );
    const orbit = this.orbit().nativeElement.animate(
      [{ transform: `rotate(${ballFrom}deg)` }, { transform: `rotate(${ballTo}deg)` }],
      { duration: SPIN_MS, easing: 'cubic-bezier(0.12, 0.62, 0.22, 1)', fill: 'forwards' },
    );
    // Kugel läuft oben, verliert Höhe, prallt zweimal ab und fällt ins Fach
    const drop = (r: number) => ({ transform: `translateY(${TRACK_R - r}px)` });
    const ball = this.ball().nativeElement.animate(
      [
        { ...drop(TRACK_R), offset: 0 },
        { ...drop(TRACK_R), offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { ...drop(70), offset: 0.64, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { ...drop(77), offset: 0.7, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
        { ...drop(60), offset: 0.79, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { ...drop(64), offset: 0.84, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
        { ...drop(REST_R), offset: 0.9 },
        { ...drop(REST_R), offset: 1 },
      ],
      { duration: SPIN_MS, fill: 'forwards' },
    );
    this.running = [wheel, orbit, ball];
    try {
      await Promise.all(this.running.map((animation) => animation.finished));
    } catch {
      return; // abgebrochen (neuer Stand)
    }
    this.apply(wheelTo, ballTo, REST_R);
    this.landed.emit(n);
  }

  private stop(): void {
    for (const animation of this.running) animation.cancel();
    this.running = [];
  }

  private apply(wheel: number, ball: number, radius: number): void {
    this.stop();
    this.wheel().nativeElement.style.transform = `rotate(${wheel}deg)`;
    this.orbit().nativeElement.style.transform = `rotate(${ball}deg)`;
    this.ball().nativeElement.style.transform = `translateY(${TRACK_R - radius}px)`;
  }
}
