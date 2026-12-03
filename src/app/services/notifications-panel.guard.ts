import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { NotificationsPanel } from './notifications-panel.service';

// /notifications ist keine eigene Seite mehr, sondern öffnet das Panel. Mitten in der App
// bleibt die aktuelle Seite stehen; beim direkten Aufruf (Push-Nachricht, Link) liegt Home
// darunter.
export const openNotificationsPanel: CanActivateFn = () => {
  const router = inject(Router);
  const panel = inject(NotificationsPanel);
  // Erst nach der (abgebrochenen bzw. umgeleiteten) Navigation öffnen, sonst schließt sie es
  setTimeout(() => panel.show());
  return router.navigated ? false : router.createUrlTree(['/']);
};
