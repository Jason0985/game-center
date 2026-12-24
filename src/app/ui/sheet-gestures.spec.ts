import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SheetGestures } from './sheet-gestures';

let clock = 0;

// Langsamer Zug: 200 ms zwischen den Bewegungen
function pointer(type: string, y: number): PointerEvent {
  const event = new MouseEvent(type, { bubbles: true, clientY: y, button: 0 }) as PointerEvent;
  Object.defineProperty(event, 'pointerId', { value: 1 });
  Object.defineProperty(event, 'timeStamp', { value: (clock += 200) });
  return event;
}

describe('SheetGestures', () => {
  afterEach(() => document.body.replaceChildren());

  function setup() {
    TestBed.inject(SheetGestures);
    const backdrop = document.createElement('div');
    backdrop.className = 'cdk-overlay-backdrop';
    const pane = document.createElement('div');
    pane.className = 'cdk-overlay-pane app-sheet-panel';
    pane.innerHTML =
      '<div class="sheet-grip"></div><div class="sheet-head"><h2>Titel</h2></div><p>Inhalt</p>';
    document.body.append(backdrop, pane);
    const close = vi.fn();
    backdrop.addEventListener('click', close);
    return {
      pane,
      close,
      grip: pane.querySelector('.sheet-grip')!,
      text: pane.querySelector('p')!,
    };
  }

  it('schließt, wenn man den Kopf weit genug nach unten zieht', () => {
    const { grip, close, pane } = setup();
    grip.dispatchEvent(pointer('pointerdown', 100));
    window.dispatchEvent(pointer('pointermove', 150));
    expect(pane.style.transform).toBe('translateY(50px)');
    window.dispatchEvent(pointer('pointermove', 230));
    window.dispatchEvent(pointer('pointerup', 230));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('springt bei kurzem Zug zurück und reagiert nicht auf den Inhalt', () => {
    const { grip, close, pane, text } = setup();
    grip.dispatchEvent(pointer('pointerdown', 100));
    window.dispatchEvent(pointer('pointermove', 140));
    window.dispatchEvent(pointer('pointerup', 140));
    expect(close).not.toHaveBeenCalled();
    expect(pane.style.transform).toBe('');

    text.dispatchEvent(pointer('pointerdown', 100));
    window.dispatchEvent(pointer('pointermove', 300));
    window.dispatchEvent(pointer('pointerup', 300));
    expect(close).not.toHaveBeenCalled();
  });
});
