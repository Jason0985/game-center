import { ActivatedRouteSnapshot, ViewTransitionInfo } from '@angular/router';

/**
 * Safari (WebKit, auf iPhone/iPad jeder Browser) setzt fixierte und klebende Elemente mit eigenem
 * view-transition-name nach einem Seitenwechsel auf einer gescrollten Seite falsch hin: Tab-Leiste
 * mitten im Bild, Kopfzeile weg. Dort laufen die Leisten deshalb ohne eigenen Übergang mit der
 * Seite mit (html.vt-bars-off, siehe styles.scss).
 */
export function isWebKit(nav: Pick<Navigator, 'userAgent'> = navigator): boolean {
  const ua = nav.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  return /AppleWebKit/.test(ua) && !/Chrome\/|Chromium|Edg\/|Android/.test(ua);
}

export function markWebKit(): void {
  // iPadOS meldet sich als Mac; Touch verrät das iPad
  const ipad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  if (isWebKit() || ipad) document.documentElement.classList.add('vt-bars-off');
}

// Seitenwechsel wie in iOS: tiefer in eine Seite schiebt von rechts herein (forward),
// zurück schiebt nach rechts hinaus (back). Die Richtung steht als data-nav auf <html>; die
// Animation selbst steht in styles.scss.
//
// Zwischen Tabs gibt es keine View Transition: sie fotografiert die Tab-Leiste mit ab, und das
// Bild der alten Pille lag über der gleitenden echten (zwei Pillen, auf dem iPad sprang sie
// hin, zurück und wieder hin). Dort wechselt die Seite direkt und blendet sich selbst ein; die
// Pille gleitet nur einmal, live.
export function onPageTransition({ transition, from, to }: ViewTransitionInfo): void {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    transition.skipTransition();
    return;
  }
  const nav = direction(urlOf(from), urlOf(to));
  if (nav === 'tab') {
    transition.skipTransition();
    void transition.updateCallbackDone.then(fadeInPage, () => undefined);
    return;
  }
  root.dataset['nav'] = nav;
  transition.finished.finally(() => delete root.dataset['nav']);
}

// Neue Tab-Seite kurz einblenden (wie vorher vt-tab-in); ohne bleibende transform, damit
// fixierte Elemente der Seite danach an ihrem Platz sind
function fadeInPage(): void {
  document.querySelector('main')?.animate(
    [
      { opacity: 0, transform: 'translateY(8px) scale(0.99)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 340, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
  );
}

export function direction(from: string, to: string): 'forward' | 'back' | 'tab' {
  const a = depthOf(from);
  const b = depthOf(to);
  if (a === 0 && b === 0) return 'tab';
  if (b > a) return 'forward';
  if (b < a) return 'back';
  return 'tab';
}

// Tiefe in der App, nicht in der URL: Tabs sind 0; Einstellungen, Benachrichtigungen und
// das Ranking liegen eine Ebene unter ihrem Tab, obwohl ihre URL flach ist; Rechtliches und
// Admin öffnet man aus den Einstellungen
const TAB_ROOTS = ['/', '/multiplayer', '/collection', '/profile'];
const NESTED_FLAT = ['/settings', '/notifications', '/ranking', '/legal', '/profile/admin'];

function depthOf(url: string): number {
  const path = url.split(/[?#]/)[0] || '/';
  if (TAB_ROOTS.includes(path)) return 0;
  const segments = path.split('/').filter(Boolean).length;
  const flat = NESTED_FLAT.some((page) => path === page || path.startsWith(page + '/'));
  return flat ? segments : segments - 1;
}

function urlOf(snapshot: ActivatedRouteSnapshot): string {
  const parts: string[] = [];
  let node: ActivatedRouteSnapshot | null = snapshot;
  while (node) {
    parts.push(...node.url.map((segment) => segment.path));
    node = node.firstChild;
  }
  return '/' + parts.join('/');
}
