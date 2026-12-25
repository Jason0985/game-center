import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { ThemeService } from '../../../services/theme.service';
import {
  ChristmasBackdrop,
  ChristmasLights,
  ChristmasSnowbank,
} from '../../../ui/christmas/christmas-decor';
import {
  HalloweenBackdrop,
  HalloweenLights,
  HalloweenPumpkins,
} from '../../../ui/halloween/halloween-decor';
import { LobbyChatSheet } from '../lobby/lobby-chat-sheet';
import { ChatPopups } from './chat-popups';
import { LobbyChatStore } from '../lobby/lobby-chat.store';
import { GameReactions, REACTIONS, ReactionLayer } from './game-reactions';
import { HistoryRow } from './history-sheet';
import { RulesDialog, RulesDialogData } from './rules-dialog';

// Eigene Punkte eines Spiels im ⋮-Menü (z. B. Sortierung der Hand); checked: Haken rechts
export interface GameMenuItem {
  id: string;
  icon: string;
  label: string;
  sub?: string;
  checked?: boolean;
}

// Bühne eines laufenden Spiels über der App: Kopf mit ⋮-Menü (Host-Aktionen, Verlassen,
// Regeln) und Inhaltsbereich. Mit Deko hängt unter dem Kopf die Lichterkette und hinter dem
// Tisch fallen Flocken bzw. fliegen Fledermäuse; zu Weihnachten liegt Schnee auf dem Kopf,
// zu Halloween stehen Kürbisse auf dem Tisch. Im Kopf außerdem Reaktionen (erscheinen am Platz
// der Person) und der Lobby-Chat. Das Spiel liefert nur Zustand und reagiert auf die Ausgaben.
@Component({
  selector: 'app-game-stage',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    RouterLink,
    ChristmasBackdrop,
    ChristmasLights,
    ChristmasSnowbank,
    HalloweenBackdrop,
    HalloweenLights,
    HalloweenPumpkins,
    ReactionLayer,
    ChatPopups,
  ],
  templateUrl: './game-stage.html',
  styleUrl: './game-stage.scss',
})
export class GameStage {
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly viewContainer = inject(ViewContainerRef);
  // Kommen von der Lobby; ohne Lobby (Tests) gibt es weder Chat noch Reaktionen
  readonly chat = inject(LobbyChatStore, { optional: true });
  readonly reactions = inject(GameReactions, { optional: true });
  readonly reactionList = REACTIONS;
  readonly pickerOpen = signal(false);
  // Chat-Knopf im Kopf: neue Nachrichten wachsen aus ihm, er wackelt dabei kurz (chatPing);
  // bei offenem Chat bleiben sie aus
  readonly chatButton = viewChild<ElementRef<HTMLElement>>('chatButton');
  readonly chatOpen = signal(false);
  readonly chatPing = signal(false);
  private pingTimer: ReturnType<typeof setTimeout> | undefined;

  // Saisonale Deko aus den Einstellungen, wie in der App-Schale
  readonly decor = inject(ThemeService).decor;
  readonly pumpkins = [{ left: '30%', small: true }, { right: '64px' }];

  readonly gameTitle = input.required<string>();
  readonly subtitle = input<string | null>(null);
  // Kurzer Hinweis, was gerade zu tun ist; ersetzt die Unterzeile
  // null: Spielerzahl nicht anzeigen (noch kein Spiel)
  readonly players = input<number | null>(null);
  readonly loading = input(false);
  readonly hasGame = input(false);
  // Inhalt scrollt (Endstand, Übersicht) statt Tisch in voller Höhe
  readonly scroll = input(false);
  readonly isHost = input(false);
  readonly busy = input(false);
  // Name des Trödlers; null = „überspringen“ nicht anbieten
  readonly skipName = input<string | null>(null);
  readonly waitingClock = input('');
  readonly finished = input(false);
  // Menüpunkt zum Beenden bzw. Abbrechen (Spiele mit eigenem Ende) und seine Unterzeile
  readonly endLabel = input('Spiel beenden');
  readonly endHint = input('');
  readonly rules = input.required<RulesDialogData>();
  // Letztes Ereignis im Kopf mit Verlauf-Button (Skip-Bo); null = nichts davon zeigen
  readonly lastEvent = input<Omit<HistoryRow, 'time'> | null>(null);
  // Punkt am Verlauf-Button: Es gibt ungesehene Ereignisse
  readonly historyNew = input(false);
  // Eigene Menüpunkte des Spiels (über „Regeln“), mit Überschrift
  readonly menuTitle = input('');
  readonly menuItems = input<readonly GameMenuItem[]>([]);
  // Eintrag ganz oben im Menü (meldet sich auch über menuItem)
  readonly topItem = input<GameMenuItem | null>(null);

  readonly skip = output<void>();
  readonly endGame = output<void>();
  // Spiel verlassen bzw. (Host) Lobby schließen; true: das Spiel ist schon vorbei
  readonly leave = output<boolean>();
  readonly backToLobby = output<void>();
  readonly history = output<void>();
  readonly menuItem = output<string>();

  react(emoji: string): void {
    this.reactions?.send(emoji);
    this.pickerOpen.set(false);
  }

  constructor() {
    // Solange der Tisch offen ist, scrollt die Seite darunter nicht. Sonst legt iPadOS/iOS 26
    // seinen Unschärfe-Rand (Scroll-Kante unter der Statusleiste) über den Kopf des Tischs
    const root = document.documentElement;
    root.classList.add('game-stage-open');
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.pingTimer);
      root.classList.remove('game-stage-open');
    });
  }

  pingChat(): void {
    clearTimeout(this.pingTimer);
    // Erst aus, damit das Wackeln bei schnell hintereinander kommenden Nachrichten neu beginnt
    this.chatPing.set(false);
    requestAnimationFrame(() => {
      this.chatPing.set(true);
      this.pingTimer = setTimeout(() => this.chatPing.set(false), 800);
    });
  }

  openChat(): void {
    this.chatOpen.set(true);
    const ref = this.bottomSheet.open(LobbyChatSheet, {
      viewContainerRef: this.viewContainer,
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel: 'Lobby-Chat',
      autoFocus: 'dialog',
    });
    ref.afterDismissed().subscribe(() => this.chatOpen.set(false));
  }

  openRules(): void {
    this.dialog.open(RulesDialog, { width: '440px', data: this.rules() });
  }
}
