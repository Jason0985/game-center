import { inject, Injectable, InjectionToken } from '@angular/core';

/**
 * Öffentlicher Websiteschlüssel des Turnstile-Widgets (Cloudflare → Turnstile). Leer = Prüfung aus.
 * Erst eintragen und veröffentlichen, dann in Supabase unter Authentication → Bot and Abuse
 * Protection einschalten; andersherum kann sich niemand mehr anmelden. Der geheime Schlüssel
 * gehört nur nach Supabase.
 */
export const TURNSTILE_SITE_KEY = new InjectionToken<string>('TURNSTILE_SITE_KEY', {
  providedIn: 'root',
  factory: () => '',
});

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
// So lange darf die unsichtbare Prüfung dauern; muss man tippen, gibt es keine Grenze
const TIMEOUT_MS = 20_000;
const MAX_ERRORS = 2;

interface Turnstile {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  remove(widgetId: string): void;
}

const turnstile = () => (window as { turnstile?: Turnstile }).turnstile;

// „Bist du ein Mensch?“ mit Cloudflare Turnstile vor Anmelden, Registrieren, Gastzugang und
// allem, was Mails verschickt. Läuft meist unsichtbar; nur bei Verdacht erscheint ein Kästchen.
@Injectable({ providedIn: 'root' })
export class CaptchaService {
  private readonly siteKey = inject(TURNSTILE_SITE_KEY);
  private script: Promise<void> | null = null;

  /**
   * Einmal gültiger Nachweis für den nächsten Aufruf von supabase.auth. undefined, wenn die Prüfung
   * aus ist, nicht lädt oder abgebrochen wurde: Ob es ohne geht, entscheidet der Server.
   */
  async token(): Promise<string | undefined> {
    if (!this.siteKey) return undefined;
    try {
      await this.loadScript();
      return await this.solve();
    } catch (error) {
      console.error('Sicherheitsprüfung nicht möglich.', error);
      return undefined;
    }
  }

  // Erst beim ersten Bedarf, damit sonst keine Verbindung zu Cloudflare entsteht
  private loadScript(): Promise<void> {
    this.script ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      const fail = (reason: string) => {
        clearTimeout(timer);
        script.remove();
        this.script = null; // beim nächsten Versuch neu laden
        reject(new Error(reason));
      };
      const timer = setTimeout(() => fail('Turnstile lädt zu lange'), TIMEOUT_MS);
      script.src = SCRIPT_URL;
      script.onerror = () => fail('Turnstile nicht geladen');
      script.onload = () => {
        clearTimeout(timer);
        resolve();
      };
      document.head.append(script);
    });
    return this.script;
  }

  private solve(): Promise<string | undefined> {
    return new Promise((resolve, reject) => {
      const api = turnstile();
      if (!api) return reject(new Error('Turnstile fehlt'));

      const { layer, box, close } = createLayer();
      let widgetId: string | undefined;
      let errors = 0;
      const finish = (token?: string) => {
        clearTimeout(timer);
        if (widgetId) api.remove(widgetId);
        layer.remove();
        resolve(token);
      };
      const timer = setTimeout(() => finish(), TIMEOUT_MS);
      close.addEventListener('click', () => finish());

      widgetId = api.render(box, {
        sitekey: this.siteKey,
        appearance: 'interaction-only',
        language: 'de',
        size: window.innerWidth < 360 ? 'compact' : 'normal',
        theme: document.documentElement.dataset['theme'] === 'light' ? 'light' : 'dark',
        'response-field': false,
        'retry-interval': 1000,
        callback: (token: string) => finish(token),
        'before-interactive-callback': () => {
          clearTimeout(timer);
          layer.classList.add('active');
        },
        'unsupported-callback': () => finish(),
        'error-callback': (code: string) => {
          console.error('Turnstile meldet Fehler', code);
          if (++errors >= MAX_ERRORS) finish();
          return true;
        },
      });
    });
  }
}

// Eigene Ebene über allem, auch über offenen Dialogen (Popover). Unsichtbar, bis man tippen muss
function createLayer() {
  const layer = document.createElement('div');
  layer.className = 'ui-captcha';
  layer.setAttribute('popover', 'manual');
  layer.innerHTML = `
    <div class="ui-captcha-card" role="dialog" aria-label="Kurze Sicherheitsprüfung">
      <h2>Kurze Sicherheitsprüfung</h2>
      <button type="button" class="ui-close" aria-label="Schließen">
        <span class="material-symbols-rounded" aria-hidden="true">close</span>
      </button>
      <p>Tippe auf das Kästchen, dann geht es weiter.</p>
      <div class="ui-captcha-box"></div>
    </div>`;
  document.body.append(layer);
  layer.showPopover?.();
  return {
    layer,
    box: layer.querySelector<HTMLElement>('.ui-captcha-box')!,
    close: layer.querySelector<HTMLElement>('.ui-close')!,
  };
}
