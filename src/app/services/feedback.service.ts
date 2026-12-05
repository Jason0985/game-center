import { DestroyRef, Injectable, inject, signal } from '@angular/core';

// tap: eigener Zug; turn: man ist dran; alert: Uno-Ruf, Flip 7 eines anderen;
// win: man hat gewonnen; bust: bei Flip 7 rausgeflogen
export type FeedbackCue = 'tap' | 'turn' | 'alert' | 'win' | 'bust';

// Haptik ohne Ton, wie die System-Haptik am Handy: tick = Taste, Schalter, Zurück (sehr kurz);
// success = etwas hat geklappt; warning = Fehler oder Schwelle beim Wischen
export type HapticKind = 'tick' | 'success' | 'warning';

// Android: kurze Impulse wie Samsungs Tasten-Haptik. iPhone kennt keine Muster, dort ist jede
// Art ein System-Tick (siehe iosTick)
const HAPTICS: Record<HapticKind, number | number[]> = {
  tick: 12,
  success: [14, 70, 22],
  warning: [30, 60, 30],
};
// Mehrere Auslöser für dasselbe Tippen (Taste und Spielzug) spürt man nur einmal
const HAPTIC_DEDUPE_MS = 80;

// Antippbare Elemente, die beim Tippen einen Tick geben (data-haptic="off" schaltet ab)
const TAPPABLE =
  'button, a[href], summary, label, select, [role="button"], [role="switch"], [role="tab"], ' +
  '[role="radio"], [role="checkbox"], [role="menuitem"], [role="option"], input[type="checkbox"], ' +
  'input[type="radio"]';

// Ton: Frequenz (Hz), Start und Dauer (s) ab Abspielbeginn
type Note = [hz: number, at: number, duration: number];

// Vibration in ms (an, Pause, an …); unter ~30 ms spüren viele Handys nichts
const CUES: Record<FeedbackCue, { vibrate: number | number[]; notes: Note[] }> = {
  // Der eigene Zug ist ein Tippen: derselbe kurze Tick wie bei jeder Taste
  tap: { vibrate: HAPTICS.tick, notes: [[880, 0, 0.05]] },
  turn: {
    vibrate: [150, 100, 150],
    notes: [
      [659, 0, 0.12],
      [988, 0.1, 0.22],
    ],
  },
  alert: {
    vibrate: [200, 100, 200, 100, 200],
    notes: [
      [784, 0, 0.09],
      [784, 0.12, 0.09],
      [1047, 0.24, 0.25],
    ],
  },
  win: {
    vibrate: [120, 80, 120, 80, 400],
    notes: [
      [523, 0, 0.12],
      [659, 0.12, 0.12],
      [784, 0.24, 0.12],
      [1047, 0.36, 0.45],
    ],
  },
  bust: {
    vibrate: 500,
    notes: [
      [311, 0, 0.18],
      [233, 0.16, 0.35],
    ],
  },
};

const VOLUME = 0.18;
const STORAGE_KEY = 'game-center-feedback';

// Töne am Spieltisch und Haptik überall (jede Taste gibt einen kurzen Tick); beides
// abschaltbar, gilt nur für dieses Gerät
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly stored = readStored();
  readonly sound = signal(this.stored.sound ?? true);
  readonly vibration = signal(this.stored.vibration ?? true);
  // Android: Vibration; iPhone/iPad (ab iOS 18): System-Haptik über einen Schalter (iosTick).
  // Desktop-Browser vibrieren nicht
  private readonly vibrateApi = typeof globalThis.navigator?.vibrate === 'function';
  private readonly ios = isIos();
  readonly canVibrate = this.vibrateApi || this.ios;
  private audio: AudioContext | null = null;
  private lastHaptic = 0;

  constructor() {
    // Jede Taste, jeder Link, Schalter und Tab gibt beim Tippen einen kurzen Tick. Im Klick
    // selbst, weil Browser Haptik nur direkt nach einer Berührung erlauben
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return;
      const target = (event.target as Element | null)?.closest?.(TAPPABLE);
      // Der unsichtbare iPhone-Schalter (in <head>) löst keinen weiteren Tick aus
      if (!target || target.closest('head, [data-haptic="off"]')) return;
      if (
        (target as HTMLButtonElement).disabled ||
        target.getAttribute('aria-disabled') === 'true'
      ) {
        return;
      }
      this.haptic('tick');
    };
    addEventListener('click', onClick, { capture: true, passive: true });

    // Browser (vor allem Safari) spielen Töne erst nach einem Tippen; der Zug-Ton kommt
    // aber per Realtime, darum jedes Tippen nutzen, um den Ton freizuschalten
    const unlock = () => {
      if (this.sound()) void this.context()?.resume();
    };
    addEventListener('pointerdown', unlock, { capture: true, passive: true });
    inject(DestroyRef).onDestroy(() => {
      removeEventListener('pointerdown', unlock, true);
      removeEventListener('click', onClick, true);
    });
  }

  play(cue: FeedbackCue): void {
    const { vibrate, notes } = CUES[cue];
    this.vibrate(vibrate);
    if (this.sound()) this.tone(notes);
  }

  // Nur Haptik, kein Ton (Tasten, Erfolg, Schwellen beim Wischen)
  haptic(kind: HapticKind): void {
    this.vibrate(HAPTICS[kind]);
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.vibration() || !this.canVibrate) return;
    const now = Date.now();
    if (now - this.lastHaptic < HAPTIC_DEDUPE_MS) return;
    this.lastHaptic = now;
    if (this.vibrateApi) navigator.vibrate(pattern);
    else if (this.ios) iosTick();
  }

  setSound(on: boolean): void {
    this.sound.set(on);
    this.save();
    if (on) this.play('turn');
  }

  setVibration(on: boolean): void {
    this.vibration.set(on);
    this.save();
    if (on) this.play('turn');
  }

  private tone(notes: Note[]): void {
    const ctx = this.context();
    if (!ctx) return;

    void ctx.resume();
    const start = ctx.currentTime;
    for (const [hz, at, duration] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = start + at;
      osc.type = 'triangle';
      osc.frequency.value = hz;
      // Kurz ein- und ausblenden, sonst knackt es
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(VOLUME, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    }
  }

  private context(): AudioContext | null {
    if (typeof AudioContext === 'undefined') return null;
    return (this.audio ??= new AudioContext());
  }

  private save(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ sound: this.sound(), vibration: this.vibration() }),
      );
    } catch {
      // Speicher nicht verfügbar (z. B. privater Modus): gilt nur für diese Sitzung
    }
  }
}

function readStored(): { sound?: boolean; vibration?: boolean } {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

// iPhone/iPad (auch iPadOS, das sich als Mac meldet)
function isIos(): boolean {
  const nav = globalThis.navigator;
  if (!nav) return false;
  return (
    /iPhone|iPad|iPod/.test(nav.userAgent) ||
    (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1)
  );
}

// Safari hat kein navigator.vibrate. Ab iOS 18 löst aber das Umschalten eines System-Schalters
// (<input type="checkbox" switch>) über sein Label die echte iOS-Haptik aus – auch unsichtbar.
// Wirkt nur direkt nach einer Berührung; ältere Systeme ignorieren es einfach.
function iosTick(): void {
  try {
    const label = document.createElement('label');
    label.ariaHidden = 'true';
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch {
    // Kein Feedback ist besser als ein Fehler
  }
}
