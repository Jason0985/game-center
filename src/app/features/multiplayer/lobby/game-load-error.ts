import { Component, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { reloadOnce } from '../../../services/stale-app';

// Der Code eines Spieltischs ließ sich nicht nachladen (@error in lobby.html): nach einem
// Update einmal von selbst neu laden, sonst (kein Netz) den Knopf dazu zeigen
@Component({
  selector: 'app-game-load-error',
  template: `
    <div class="ui-empty" role="alert">
      <p>Das Spiel konnte nicht geladen werden. Prüfe deine Internetverbindung.</p>
      <button type="button" class="ui-btn" (click)="document.location.reload()">Neu laden</button>
    </div>
  `,
})
export class GameLoadError {
  readonly document = inject(DOCUMENT);

  constructor() {
    reloadOnce();
  }
}
