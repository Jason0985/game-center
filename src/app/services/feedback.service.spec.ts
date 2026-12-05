import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FeedbackService } from './feedback.service';

describe('FeedbackService – Haptik', () => {
  let vibrate: ReturnType<typeof vi.fn>;

  function setup(userAgent?: string): FeedbackService {
    localStorage.clear();
    if (userAgent) {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true });
    } else {
      vibrate = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    }
    TestBed.configureTestingModule({});
    return TestBed.inject(FeedbackService);
  }

  const tap = (element: Element) =>
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 }));

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('gibt bei jeder Taste einen kurzen Tick, aber nur einmal pro Tippen', () => {
    const feedback = setup();
    const button = document.body.appendChild(document.createElement('button'));

    tap(button);
    expect(vibrate).toHaveBeenCalledWith(12);
    // Der Spielzug zum selben Tippen vibriert nicht noch einmal
    feedback.play('tap');
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  it('bleibt still bei deaktivierten Tasten, data-haptic="off" und ausgeschalteter Vibration', () => {
    const feedback = setup();
    const disabled = document.body.appendChild(document.createElement('button'));
    disabled.disabled = true;
    const quiet = document.body.appendChild(document.createElement('div'));
    quiet.dataset['haptic'] = 'off';
    const inner = quiet.appendChild(document.createElement('button'));
    const text = document.body.appendChild(document.createElement('p'));

    tap(disabled);
    tap(inner);
    tap(text);
    feedback.vibration.set(false);
    feedback.haptic('success');
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('nutzt auf dem iPhone den System-Schalter statt navigator.vibrate', () => {
    const feedback = setup(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15',
    );
    const clicks: Element[] = [];
    const spy = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(function (
      this: HTMLElement,
    ) {
      clicks.push(this);
    });

    expect(feedback.canVibrate).toBe(true);
    feedback.haptic('tick');
    expect(spy).toHaveBeenCalledTimes(1);
    const label = clicks[0] as HTMLLabelElement;
    expect(label.tagName).toBe('LABEL');
    expect(label.querySelector('input[type="checkbox"]')?.hasAttribute('switch')).toBe(true);
    // Danach ist nichts im Dokument geblieben
    expect(document.head.querySelector('input[switch]')).toBeNull();
  });
});
