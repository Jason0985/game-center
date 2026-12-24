import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { GameMenuItem, GameStage } from '../table/game-stage';
import { injectFinalDelay, injectTableGame, injectTableHistory } from '../table/table-game';
import { DurakBoard, DurakDefend } from './durak-board';
import { DurakFinal } from './durak-final';
import { DurakService } from './durak.service';
import {
  activeSeatOf,
  describeEvent,
  durakRules,
  DURAK_SKIP_AFTER_S,
  DurakCard,
  DurakEvent,
  DurakGame,
  DurakSort,
  eventIcon,
  SORT_OPTIONS,
  sortHand,
} from './durak.model';

const FINAL_DELAY_MS = 1400;
// Gerätespeicher: Sortierung der Hand und ob die Hilfetexte noch laufen
const SORT_KEY = 'durak-sort';
const HELP_KEY = 'durak-help';

function readSort(): DurakSort {
  const value = localStorage.getItem(SORT_KEY);
  return value === 'rank' || value === 'custom' ? value : 'suit';
}

// Lädt das Spiel einer gestarteten Lobby, hält es per Realtime aktuell und schaltet zwischen
// Tisch und Rundenende um. Im ⋮-Menü zusätzlich die Sortierung der Hand und die Hilfetexte,
// die beim ersten Spiel an sind und nach der ersten Runde von selbst ausgehen.
@Component({
  selector: 'app-durak-game',
  imports: [GameStage, DurakBoard, DurakFinal],
  templateUrl: './durak-game.html',
})
export class DurakGameView {
  private readonly durak = inject(DurakService);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  readonly returned = output<void>();
  readonly leave = output<boolean>();

  private readonly table = injectTableGame<DurakGame>({
    service: this.durak,
    lobbyId: this.lobbyId,
    hostUserId: this.hostUserId,
    userId: this.userId,
    returned: this.returned,
    title: 'Durak',
    skipAfterS: DURAK_SKIP_AFTER_S,
    skipMessage:
      'Greift niemand an, legt der Tisch die niedrigste Karte; wartet der Verteidiger, nimmt er auf; sonst sind alle fertig.',
    endMessage: () => 'Die laufende Runde wird nicht gewertet. Danach wird der Endstand angezeigt.',
    activeSeat: (game) => activeSeatOf(game) ?? game.attacker_seat,
  });
  readonly isHost = this.table.isHost;
  readonly game = this.table.game;
  readonly loading = this.table.loading;
  readonly busy = this.table.busy;
  readonly waitingSeconds = this.table.waitingSeconds;
  readonly waitingClock = this.table.waitingClock;
  readonly canSkip = this.table.canSkip;
  readonly activeName = this.table.activeName;
  readonly playerCount = this.table.playerCount;
  readonly skip = this.table.skip;
  readonly endGame = this.table.endGame;
  readonly backToLobby = this.table.backToLobby;
  readonly showFinal = injectFinalDelay(
    computed(() => this.game()?.status ?? null),
    FINAL_DELAY_MS,
  );
  readonly rules = computed(() => ({
    title: 'Durak – Regeln',
    rules: [...durakRules(this.game()?.transfer ?? false)],
  }));

  readonly sort = signal<DurakSort>(readSort());
  readonly customOrder = signal<DurakCard[]>([]);
  readonly help = signal(localStorage.getItem(HELP_KEY) !== 'off');
  readonly menuItems = computed((): GameMenuItem[] => [
    ...SORT_OPTIONS.map((option) => ({
      id: `sort:${option.key}`,
      icon: option.icon,
      label: option.label,
      sub: option.sub,
      checked: this.sort() === option.key,
    })),
    {
      id: 'help',
      icon: 'lightbulb',
      label: 'Hilfetexte',
      sub: this.help() ? 'An – zeigen, was du gerade tun kannst' : 'Aus',
      checked: this.help(),
    },
  ]);

  private readonly history = injectTableHistory<DurakEvent>({
    log: computed(() => this.game()?.round_log ?? []),
    now: this.table.now,
    describe: (event) => ({
      ...eventIcon(event),
      text: describeEvent(event, this.game()?.players ?? [], this.table.mySeat()),
    }),
    cue: (event) =>
      event.t === 'durak' && event.seat === this.table.mySeat()
        ? 'bust'
        : event.t === 'out' && event.seat === this.table.mySeat()
          ? 'win'
          : event.t === 'attack' && this.game()?.defender_seat === this.table.mySeat()
            ? 'alert'
            : null,
  });
  readonly lastEvent = this.history.lastEvent;
  readonly historyNew = this.history.historyNew;

  constructor() {
    // Nach der ersten fertigen Runde sind die Hilfetexte von selbst aus (im Menü wieder an)
    effect(() => {
      if (this.showFinal() && localStorage.getItem(HELP_KEY) === null) {
        localStorage.setItem(HELP_KEY, 'off');
        this.help.set(false);
      }
    });
  }

  menu(id: string): void {
    if (id === 'help') {
      const next = !this.help();
      this.help.set(next);
      localStorage.setItem(HELP_KEY, next ? 'on' : 'off');
      return;
    }
    const sort = id.replace('sort:', '') as DurakSort;
    const game = this.game();
    if (sort === 'custom' && this.sort() !== 'custom' && game) {
      // Eigene Reihenfolge startet mit der bisher angezeigten
      this.customOrder.set(sortHand(game.hand, this.sort(), game.trump_suit));
    }
    this.sort.set(sort);
    localStorage.setItem(SORT_KEY, sort);
  }

  reorder(cards: DurakCard[]): void {
    this.customOrder.set(cards);
    this.sort.set('custom');
    localStorage.setItem(SORT_KEY, 'custom');
  }

  async attack(game: DurakGame, card: DurakCard): Promise<void> {
    await this.table.run(() => this.durak.attack(game, card));
  }

  async defend(game: DurakGame, move: DurakDefend): Promise<void> {
    await this.table.run(() => this.durak.defend(game, move.index, move.card));
  }

  async transfer(game: DurakGame, card: DurakCard): Promise<void> {
    await this.table.run(() => this.durak.transfer(game, card));
  }

  async take(game: DurakGame): Promise<void> {
    await this.table.run(() => this.durak.take(game));
  }

  async pass(game: DurakGame): Promise<void> {
    await this.table.run(() => this.durak.pass(game));
  }

  async nextRound(game: DurakGame): Promise<void> {
    await this.table.run(() => this.durak.nextRound(game.id, game.round_no));
  }

  openHistory(): void {
    this.history.open();
  }
}
