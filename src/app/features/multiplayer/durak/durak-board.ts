import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { DurakCardView } from './durak-card';
import { flyFrom, injectFlights, reducedMotion } from '../table/table-motion';
import {
  ARC_TABLES,
  formatClock,
  injectFlatLayout,
  keyCards,
  KeyedCard,
  seatsAfter,
  seatSpots,
  sizeClass,
} from '../table/table.model';
import { TableTop } from '../table/table-top';
import { DurakSeat, DurakSeatRole } from './durak-seat';
import {
  arrangeHand,
  attackProblem,
  cardName,
  defenderMove,
  describeEvent,
  DURAK_CENTER,
  DurakCard,
  DurakGame,
  DurakPair,
  DurakPlayer,
  DurakSort,
  DurakSuit,
  HAND_SPEC,
  HandPlace,
  handSlot,
  handView,
  helpText,
  isRed,
  moveCard,
  openPairs,
  roleOf,
  suitName,
  suitPath,
  takingPrompt,
} from './durak.model';

export interface DurakDefend {
  index: number;
  card: DurakCard;
}

// Karte fliegt 320 ms auf den Tisch; Ziehen 100 ms versetzt
const FLY_MS = 320;
const DRAW_STAGGER_MS = 100;
// Aufnehmen und Abwerfen: ein paar Rücken fliegen vom Tisch weg
const SWEEP_MS = 480;
const SWEEP_CARDS = 3;
const SWEEP_W = 30;
const SWEEP_H = 42;
// Erst ab so viel Bewegung wird aus dem Tippen ein Ziehen
const DRAG_START_PX = 8;
const MESSAGE_MS = 2600;
// Ende eines Angriffs: Tisch und Meldung bleiben so lange stehen, dann fliegt alles weg
const HOLD_MS = 1600;
// Die gezogene Karte schwebt etwas über dem Finger (Anteil ihrer Höhe, wie .drag-ghost)
const GHOST_RISE = 0.1;
// „Auf der Angriffskarte“ heißt: Finger darauf oder so viel von ihr verdeckt
const COVER_MIN = 0.3;
// Gerätespeicher: eigene Reihenfolge der Hand, damit sie ein Neuladen übersteht
const ORDER_KEY = 'durak-order';

function readOrder(): DurakCard[] {
  try {
    const cards: unknown = JSON.parse(localStorage.getItem(ORDER_KEY) ?? '[]');
    return Array.isArray(cards) ? cards.filter((card) => typeof card === 'string') : [];
  } catch {
    return [];
  }
}

export interface DurakBanner {
  icon: string;
  text: string;
  take: boolean;
}

interface DragState {
  card: DurakCard;
  // Angriff, in dem das Ziehen begann: Ist er beim Loslassen vorbei, wird nichts gelegt
  turn: number;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moving: boolean;
  // War schon über dem Tisch: Zurücklegen ist dann Abbrechen und kein Sortieren
  away: boolean;
}

// Worüber die gezogene Karte schwebt. over: offene Angriffskarte, auf der sie liegt; nearest:
// die nächste offene
type DropSpot =
  | { zone: 'hand'; slot: HandPlace & { index: number } }
  | { zone: 'table'; over: number | null; nearest: number | null };

// Durak-Tisch: Bogen-Platte wie Uno mit Stapel (Trumpf quer darunter), den Karten des
// Angriffs in der Mitte und den Plätzen der Mitspieler; unten die eigene Hand im Fächer.
// Alles bleibt „plain“: keine Hervorhebung, was passt. Gelegt wird nur durch Ziehen: irgendwohin
// auf den Tisch (angreifen, zulegen) bzw. auf oder neben eine Angriffskarte (schlagen oder
// schieben, siehe defenderMove). In der Hand sortiert Ziehen nur mit „Eigene Reihenfolge“. Viele
// Handkarten liegen in mehreren Reihen. Mit der Tastatur geht es über Auswählen und Bestätigen. Endet ein Angriff, bleibt der Tisch kurz mit
// einer Meldung stehen, bevor die Karten wegfliegen.
@Component({
  selector: 'app-durak-board',
  imports: [NgTemplateOutlet, DurakCardView, DurakSeat, TableTop],
  templateUrl: './durak-board.html',
  styleUrls: [
    './durak-board.scss',
    './durak-board-own.scss',
    '../table/board-places.scss',
    './durak-board-flat.scss',
  ],
  host: {
    '[attr.data-layout]': 'layout()',
    '[attr.data-size]': 'sizeClass()',
    '[style.--hand-w.px]': 'handSpec().w',
    '[style.--hand-h.px]': 'handSpec().h',
    '[style.--hand-more.px]': 'hand().h - handSpec().h',
  },
})
export class DurakBoard {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly state = input.required<DurakGame>({ alias: 'game' });
  readonly userId = input.required<string>();
  readonly busyIn = input(false, { alias: 'busy' });
  readonly canSkip = input(false);
  readonly waitingSeconds = input(0);
  // Sortierung der Hand (⋮-Menü)
  readonly sort = input<DurakSort>('suit');
  // Hilfetexte beim ersten Spiel
  readonly help = input(false);

  readonly attack = output<DurakCard>();
  readonly defend = output<DurakDefend>();
  // Schieben: Karte vom Wert der Angriffskarten, der Nächste verteidigt
  readonly transfer = output<DurakCard>();
  readonly take = output<void>();
  readonly pass = output<void>();

  // Angezeigter Stand: am Ende eines Angriffs kurz der letzte Tisch, sonst der aktuelle
  private readonly held = signal<DurakGame | null>(null);
  // Aufnehmen sofort zeigen, bis der Server den neuen Stand schickt
  private readonly takingNow = signal<DurakGame | null>(null);
  readonly game = computed(() => {
    const held = this.held();
    if (held) return held;
    const state = this.state();
    return this.takingNow() === state ? { ...state, taking: true } : state;
  });
  readonly banner = signal<DurakBanner | null>(null);
  readonly busy = computed(() => this.busyIn() || this.held() !== null);
  private holdTimer: ReturnType<typeof setTimeout> | undefined;

  readonly layout = injectFlatLayout();
  // Laptop, Handy quer: die eigene Hand liegt auf dem Tisch statt im Bedienfeld
  readonly onTable = computed(() => this.layout() === 'laptop' || this.layout() === 'flach');
  readonly table = computed(() => ARC_TABLES[this.layout()]);
  readonly sizeClass = computed(() => sizeClass(this.game().seat_count));
  readonly handSpec = computed(() => HAND_SPEC[this.layout()]);
  readonly live = signal(false);
  private readonly flights = injectFlights('.sweep-flight');
  readonly sweepFlights = this.flights.list;

  readonly me = computed(
    () => this.game().players.find((player) => player.user_id === this.userId()) ?? null,
  );
  readonly mySeat = computed(() => this.me()?.seat ?? null);
  readonly role = computed(() => roleOf(this.game(), this.mySeat()));
  readonly others = computed(() => {
    const { players, seat_count: seats } = this.game();
    return seatsAfter(players, this.me()?.seat ?? -1, seats);
  });
  readonly turnSeat = computed(() => this.game().turn_seat);
  readonly myTurn = computed(() => this.turnSeat() !== null && this.turnSeat() === this.mySeat());
  readonly passed = computed(() => {
    const seat = this.mySeat();
    return seat !== null && this.game().passed.includes(seat);
  });

  // Gewählte Handkarte; gilt nur für den angezeigten Angriff
  readonly selected = linkedSignal<number, DurakCard | null>({
    source: () => this.game().turn_no,
    computation: () => null,
  });
  // Kurze Meldung nach einem Zug, der nicht geht (keine Hinweise vorab)
  readonly message = signal<string | null>(null);
  private messageTimer: ReturnType<typeof setTimeout> | undefined;
  // Karte, die gerade abgelehnt wurde (wackelt kurz)
  readonly shake = signal<DurakCard | null>(null);

  // Ziehen mit Finger oder Maus
  readonly drag = signal<DragState | null>(null);
  private readonly spot = signal<DropSpot | null>(null);
  // Was das Loslassen an dieser Stelle täte (nur Verteidiger)
  private readonly defending = computed(() => {
    const drag = this.drag();
    const spot = this.spot();
    return drag && spot?.zone === 'table' && this.role() === 'defender'
      ? defenderMove(this.game(), this.mySeat(), drag.card, spot.over, spot.nearest)
      : null;
  });
  readonly dropTarget = computed(() => {
    const spot = this.spot();
    if (!spot || spot.zone === 'hand') return spot?.zone ?? null;
    const move = this.defending();
    if (move?.act === 'defend') return move.index;
    return move?.act === null ? (spot.over ?? 'table') : 'table';
  });
  // Sagt beim Ziehen, dass die Karte geschoben und nicht zum Schlagen gelegt wird
  readonly pushing = computed(() => this.defending()?.act === 'transfer');
  readonly dropSlot = computed(() => {
    const spot = this.spot();
    return spot?.zone === 'hand' && this.sort() === 'own' ? spot.slot : null;
  });
  private suppressClick = false;
  // Abgelegt, während noch ein Zug läuft: gleich danach ausführen
  private readonly queued = signal<(() => void) | null>(null);

  private keyId = 0;
  private fresh = new Set<string>();
  readonly sortedHand = linkedSignal<
    { hand: DurakCard[]; sort: DurakSort; trump: DurakSuit | null },
    DurakCard[]
  >({
    source: () => ({
      hand: this.game().hand,
      sort: this.sort(),
      trump: this.game().trump_suit,
    }),
    // Die eigene Reihenfolge baut auf dem auf, was gerade zu sehen ist
    computation: ({ hand, sort, trump }, previous) =>
      arrangeHand(hand, sort, trump, previous?.value ?? readOrder()),
  });
  private readonly handKeys = linkedSignal<DurakCard[], KeyedCard<DurakCard>[]>({
    source: () => this.sortedHand(),
    computation: (hand, previous) => {
      // Gleiche Karte = gleicher Key, auch wenn sie durch die Sortierung woanders steht
      const old = new Map((previous?.value ?? []).map((item) => [item.card, item.key]));
      return hand.map((card) => {
        const key = old.get(card);
        if (key) return { card, key };
        const next = `h${++this.keyId}`;
        this.fresh.add(next);
        return { card, key: next };
      });
    },
  });

  // Breite für die Reihen vieler Handkarten: Tisch ohne Ränder
  private readonly width = signal(360);
  private readonly view = computed(() =>
    handView(this.sortedHand(), this.layout(), this.sort(), this.width() - 40),
  );
  readonly hand = computed(() => {
    const spec = this.handSpec();
    const view = this.view();
    const selected = this.selected();
    const drag = this.drag();
    return {
      ...view,
      rows: view.starts.length,
      cards: this.handKeys().map((item, index) => {
        const { x, y, deg } = view.places[index];
        const lift = selected === item.card ? spec.lift : 0;
        return {
          ...item,
          selected: selected === item.card,
          dragging: drag?.moving && drag.card === item.card,
          shake: this.shake() === item.card,
          transform: `translate(${x}px, ${y - lift}px) rotate(${deg}deg)`,
          label: `${cardName(item.card)}${selected === item.card ? ', gewählt' : ''}`,
        };
      }),
    };
  });

  // Angriff in der Mitte: Paare in Reihen zu je 3
  readonly pairs = computed(() => {
    const game = this.game();
    const defending = this.role() === 'defender' && !game.taking;
    return game.table_cards.map((pair, index) => ({
      ...pair,
      index,
      open: !pair.d,
      target: defending && !pair.d,
      label: pair.d
        ? `${cardName(pair.a)}, geschlagen mit ${cardName(pair.d)}`
        : `${cardName(pair.a)}, offen`,
    }));
  });

  readonly trump = computed(() => {
    const suit = this.game().trump_suit;
    return suit
      ? { suit, name: suitName(suit), path: suitPath(suit), red: isRed(suit as DurakSuit) }
      : null;
  });
  readonly talon = computed(() => {
    const game = this.game();
    return {
      count: game.talon_count,
      // Die Trumpfkarte ist die letzte Karte des Stapels
      showTrump: game.talon_count > 0 && !!game.trump_card,
      backs: Math.min(3, Math.max(0, game.talon_count - 1)),
      label:
        game.talon_count > 0
          ? `Stapel: ${game.talon_count} Karten, unten ${game.trump_card ? cardName(game.trump_card) : ''}`
          : 'Stapel leer',
    };
  });

  // Buttons über der Hand
  readonly canTake = computed(
    () =>
      this.role() === 'defender' && !this.game().taking && openPairs(this.game().table_cards) > 0,
  );
  readonly canPass = computed(() => {
    const role = this.role();
    return (
      (role === 'attacker' || role === 'thrower') &&
      this.game().table_cards.length > 0 &&
      !this.passed()
    );
  });
  // Der Angreifer beendet seinen Angriff, die anderen sind fertig
  readonly passLabel = computed(() => (this.role() === 'attacker' ? 'Angriff beenden' : 'Fertig'));
  // Solange ich das Aufnehmen noch aufhalte (nicht, während der letzte Tisch kurz stehen bleibt)
  readonly prompt = computed(() => (this.held() ? null : takingPrompt(this.game(), this.mySeat())));
  readonly helpLine = computed(() => (this.help() ? helpText(this.game(), this.mySeat()) : null));

  readonly seats = computed(() => {
    const game = this.game();
    const table = this.table();
    const spots = seatSpots(this.layout(), Math.max(0, game.seat_count - 1));
    return this.others().map((player, i) => {
      const turn = player.seat === this.turnSeat();
      return {
        player,
        spot: spots[i],
        x: (spots[i].x / table.w) * 100,
        y: (spots[i].y / table.h) * 100,
        turn,
        role: this.seatRole(player),
        winner: player.out_rank === 1,
        waiting: this.canSkip() && turn ? formatClock(this.waitingSeconds()) : null,
      };
    });
  });
  readonly myRole = computed(() => {
    const me = this.me();
    return me ? this.seatRole(me) : null;
  });

  readonly center = computed(() => DURAK_CENTER[this.layout()]);
  readonly centerPos = computed(() => {
    const { x, y } = this.center();
    const table = this.table();
    return { x: (x / table.w) * 100, y: (y / table.h) * 100 };
  });

  // Nur für Screenreader
  readonly status = computed(() => {
    const game = this.game();
    if (game.status !== 'playing') return 'Die Runde ist beendet.';
    const prompt = this.prompt();
    if (prompt) return `${prompt.title}. ${prompt.text}`;
    const trump = this.trump();
    const prefix = trump ? `Trumpf ${trump.name}. ` : '';
    const open = openPairs(game.table_cards);
    switch (this.role()) {
      case 'defender':
        if (game.taking) return `${prefix}Du nimmst auf.`;
        return open
          ? `${prefix}Du verteidigst, ${open === 1 ? '1 Karte offen' : `${open} Karten offen`}.`
          : `${prefix}Du verteidigst.`;
      case 'attacker':
        return game.table_cards.length
          ? `${prefix}Du greifst an.`
          : `${prefix}Du greifst an und legst die erste Karte.`;
      case 'thrower':
        return `${prefix}Du darfst zulegen.`;
      case 'out':
        return `${prefix}Du bist raus.`;
      default:
        return prefix;
    }
  });

  private eventsKey: string | null = null;
  private ownFrom: DOMRect | null = null;

  constructor() {
    let observer: ResizeObserver | undefined;
    afterNextRender(() => {
      this.live.set(true);
      if (typeof ResizeObserver === 'undefined') return;
      observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
      observer.observe(this.host.nativeElement);
    });
    effect(() => {
      if (this.sort() === 'own') {
        localStorage.setItem(ORDER_KEY, JSON.stringify(this.sortedHand()));
      }
    });
    effect(() => {
      const action = this.queued();
      if (!action || this.busy()) return;
      untracked(() => {
        this.queued.set(null);
        action();
      });
    });
    inject(DestroyRef).onDestroy(() => {
      observer?.disconnect();
      clearTimeout(this.messageTimer);
      clearTimeout(this.holdTimer);
      this.endDrag();
    });

    // Ende eines Angriffs: den letzten Tisch (mit dem Zug, der ihn beendet hat) kurz stehen
    // lassen und sagen, was passiert; erst dann der neue Stand
    let shown: DurakGame | null = null;
    effect(() => {
      const next = this.state();
      const prev = shown;
      shown = next;
      if (!prev || !prev.table_cards.length || next.table_cards.length) return;
      if (untracked(this.held)) return;
      const end = next.last_events.find((event) => event.t === 'take' || event.t === 'beaten');
      if (!end) return;
      const mySeat = untracked(this.mySeat);
      this.held.set(finalTable(prev, next));
      this.banner.set({
        icon: end.t === 'take' ? 'back_hand' : 'verified_user',
        text:
          end.t === 'take'
            ? describeEvent(end, next.players, mySeat)
            : end.seat === mySeat
              ? 'Abgewehrt – alles geschlagen!'
              : 'Alles geschlagen!',
        take: end.t === 'take',
      });
      this.holdTimer = setTimeout(() => this.endHold(), HOLD_MS);
    });

    effect(() => {
      const game = this.game();
      const key = `${game.turn_no}|${JSON.stringify(game.last_events)}`;
      const first = this.eventsKey === null;
      if (key === this.eventsKey) return;
      this.eventsKey = key;
      const from = this.ownFrom;
      this.ownFrom = null;
      untracked(this.handKeys);
      const fresh = [...this.fresh];
      this.fresh.clear();
      if (first || reducedMotion()) return;
      const mySeat = untracked(this.mySeat);
      afterNextRender(() => this.animate(game, mySeat, from, fresh), {
        injector: this.injector,
      });
    });
  }

  private endHold(): void {
    clearTimeout(this.holdTimer);
    this.held.set(null);
    this.banner.set(null);
  }

  private seatRole(player: DurakPlayer): DurakSeatRole {
    const game = this.game();
    if (player.state === 'left') return null;
    if (game.status === 'finished') {
      return game.durak_seat === player.seat ? 'durak' : player.out_rank !== null ? 'out' : null;
    }
    if (player.out_rank !== null) return 'out';
    if (player.seat === game.defender_seat) return game.taking ? 'taking' : 'defend';
    if (game.table_cards.length && game.passed.includes(player.seat)) return 'passed';
    if (player.seat === game.attacker_seat) return 'attack';
    return null;
  }

  private say(text: string, card: DurakCard | null = null): void {
    clearTimeout(this.messageTimer);
    this.message.set(text);
    this.shake.set(card);
    this.messageTimer = setTimeout(() => {
      this.message.set(null);
      this.shake.set(null);
    }, MESSAGE_MS);
  }

  private clearMessage(): void {
    clearTimeout(this.messageTimer);
    this.message.set(null);
    this.shake.set(null);
  }

  // Angreifen bzw. zulegen, wenn es nach den Regeln geht
  private tryAttack(card: DurakCard, from: Element | DOMRect | null): void {
    const problem = attackProblem(this.game(), this.mySeat(), card);
    if (problem) {
      this.say(problem, card);
      return;
    }
    this.clearMessage();
    this.ownFrom = from instanceof Element ? from.getBoundingClientRect() : from;
    this.selected.set(null);
    this.attack.emit(card);
  }

  // Schlagen oder schieben, je nachdem, was mit der Karte an dieser Stelle geht
  private tryDefend(
    card: DurakCard,
    over: number | null,
    nearest: number | null,
    from: Element | DOMRect | null,
  ): void {
    const move = defenderMove(this.game(), this.mySeat(), card, over, nearest);
    if (move.act === null) {
      this.say(move.problem, card);
      return;
    }
    this.clearMessage();
    this.ownFrom = from instanceof Element ? from.getBoundingClientRect() : from;
    this.selected.set(null);
    if (move.act === 'defend') this.defend.emit({ index: move.index, card });
    else this.transfer.emit(card);
  }

  // Antippen legt nichts (gelegt wird durch Ziehen); nur mit der Tastatur wählt das erste
  // Bestätigen die Karte und das zweite legt sie bzw. schlägt die einzige offene Karte
  tapCard(card: DurakCard, element: HTMLElement, event: MouseEvent): void {
    if (this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    if (this.busy()) return;
    const role = this.role();
    if (event.detail !== 0) {
      if (role === 'defender' && this.pairs().some((pair) => pair.open)) {
        this.say('Zieh die Karte auf die Angriffskarte.');
      } else if (role === 'attacker' || (role === 'thrower' && this.game().table_cards.length)) {
        this.say('Zum Legen die Karte auf den Tisch ziehen.');
      }
      return;
    }
    if (this.selected() !== card) {
      this.selected.set(card);
      return;
    }
    if (role === 'defender') {
      const open = this.pairs().filter((pair) => pair.open);
      if (open.length === 1) this.tryDefend(card, open[0].index, open[0].index, element);
      else if (open.length) this.say('Wähle die Angriffskarte, die du schlagen willst.');
      else this.say('Gerade gibt es nichts zu schlagen.');
      return;
    }
    if (role === 'out' || role === 'watching') {
      this.selected.set(null);
      return;
    }
    this.tryAttack(card, element);
  }

  // Angriffskarte bestätigen (Tastatur): mit der gewählten Karte schlagen
  tapPair(index: number, event: MouseEvent): void {
    if (this.busy() || event.detail !== 0) return;
    const card = this.selected();
    if (!card) {
      if (this.role() === 'defender') this.say('Wähle zuerst eine Karte aus deiner Hand.');
      return;
    }
    if (this.role() !== 'defender') {
      this.tryAttack(card, this.cardElement(card));
      return;
    }
    this.tryDefend(card, index, index, this.cardElement(card));
  }

  tapTake(): void {
    if (this.busy() || !this.canTake()) return;
    this.clearMessage();
    this.selected.set(null);
    this.takingNow.set(this.state());
    this.take.emit();
  }

  tapPass(): void {
    if (this.busy() || !this.canPass()) return;
    this.clearMessage();
    this.selected.set(null);
    this.pass.emit();
  }

  // Ziehen: Start beim Drücken, echtes Ziehen erst nach etwas Bewegung. Geht auch, während noch
  // ein Zug läuft oder der letzte Tisch stehen bleibt (drop wartet dann).
  pointerDown(event: PointerEvent, card: DurakCard): void {
    const state = this.state();
    if (event.button !== 0 || !event.isPrimary || state.status !== 'playing') return;
    this.drag.set({
      card,
      turn: state.turn_no,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      moving: false,
      away: false,
    });
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onCancel);
  }

  private readonly onMove = (event: PointerEvent): void => {
    const drag = this.drag();
    if (!drag || event.pointerId !== drag.pointerId) return;
    const moved = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
    if (!drag.moving && moved < DRAG_START_PX) return;
    event.preventDefault();
    const { clientX: x, clientY: y } = event;
    const spot = this.spotAt(x, y);
    this.drag.set({ ...drag, x, y, moving: true, away: drag.away || spot?.zone === 'table' });
    this.spot.set(spot);
  };

  private readonly onUp = (event: PointerEvent): void => {
    const drag = this.drag();
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.moving) {
      this.suppressClick = true;
      // Den Klick nach dem Loslassen gibt es nicht immer
      setTimeout(() => (this.suppressClick = false), 400);
      this.drop(drag, this.spot(), event);
    }
    this.endDrag();
  };

  private readonly onCancel = (): void => this.endDrag();

  private endDrag(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onCancel);
    this.drag.set(null);
    this.spot.set(null);
  }

  // Oberhalb der Hand liegt überall der Tisch, auch über dem Namensschild und den Knöpfen: Wer
  // die Karte nur ein Stück hochzieht, hat sie schon gelegt. Zurück auf die Hand legt nichts.
  private spotAt(x: number, y: number): DropSpot | null {
    const zone = this.find('.hand-zone')?.getBoundingClientRect();
    const hand = this.find('.hand')?.getBoundingClientRect();
    if (!zone || !hand) return null;
    if (y >= zone.top) {
      const beside = x < zone.left || x > zone.right;
      if (!this.onTable() || !beside) {
        const dragged = this.sortedHand().indexOf(this.drag()?.card ?? '');
        const slot = handSlot(this.view(), dragged, x - hand.left, y - hand.top, this.handSpec().w);
        return { zone: 'hand', slot };
      }
      // Neben der Hand auf dem Tisch: auf Knöpfen und Namensschild wird nichts gelegt
      if (document.elementFromPoint(x, y)?.closest('.own-row, .own-pill')) return null;
    }
    return { zone: 'table', ...this.openPairAt(x, y) };
  }

  // Die gezogene Karte, wie sie über dem Finger schwebt
  private ghostRect(x: number, y: number): DOMRect {
    const { w, h } = this.handSpec();
    return new DOMRect(x - w / 2, y - h / 2 - h * GHOST_RISE, w, h);
  }

  // Offene Angriffskarte unter der gezogenen Karte (over) und die nächste (nearest)
  private openPairAt(x: number, y: number): { over: number | null; nearest: number | null } {
    const ghost = this.ghostRect(x, y);
    let over: number | null = null;
    let nearest: number | null = null;
    let cover = COVER_MIN;
    let distance = Infinity;
    for (const { index, open } of this.pairs()) {
      const rect = open && this.find(`[data-pair="${index}"] .atk`)?.getBoundingClientRect();
      if (!rect) continue;
      const wide = Math.min(rect.right, ghost.right) - Math.max(rect.left, ghost.left);
      const high = Math.min(rect.bottom, ghost.bottom) - Math.max(rect.top, ghost.top);
      const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
      const covered = inside
        ? 1
        : (Math.max(0, wide) * Math.max(0, high)) / (rect.width * rect.height);
      if (covered >= cover) {
        cover = covered;
        over = index;
      }
      const away = Math.hypot(
        ghost.x + ghost.width / 2 - (rect.x + rect.width / 2),
        ghost.y + ghost.height / 2 - (rect.y + rect.height / 2),
      );
      if (away < distance) {
        distance = away;
        nearest = index;
      }
    }
    return { over, nearest };
  }

  private drop(drag: DragState, spot: DropSpot | null, event: PointerEvent): void {
    if (!spot) return;
    if (spot.zone === 'hand') {
      const hand = this.sortedHand();
      if (this.sort() === 'own') {
        this.sortedHand.set(moveCard(hand, drag.card, spot.slot.index));
      } else if (!drag.away && Math.abs(spot.slot.index - hand.indexOf(drag.card)) > 1) {
        this.say('Selbst sortieren? Wähle im Menü ⋮ „Eigene Reihenfolge“.');
      }
      return;
    }
    const from = this.ghostRect(event.clientX, event.clientY);
    // Der letzte Tisch muss nicht mehr stehen bleiben
    this.endHold();
    this.queued.set(() => {
      if (this.state().turn_no !== drag.turn) {
        this.say('Dieser Angriff ist schon vorbei.', drag.card);
      } else if (this.role() === 'defender') {
        this.tryDefend(drag.card, spot.over, spot.nearest, from);
      } else {
        this.tryAttack(drag.card, from);
      }
    });
  }

  private cardElement(card: DurakCard): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(`.hand-card[data-card="${card}"]`);
  }

  private find(selector: string): HTMLElement | null {
    return this.host.nativeElement.querySelector<HTMLElement>(selector);
  }

  private seatElement(seat: number, mySeat: number | null): HTMLElement | null {
    return seat === mySeat
      ? this.find('.hand')
      : (this.find(`[data-seat="${seat}"] .fan`) ?? this.find(`[data-seat="${seat}"]`));
  }

  // Gelegte Karten fliegen vom Platz auf den Tisch, aufgenommene bzw. abgewehrte Karten vom
  // Tisch weg, gezogene vom Stapel
  private animate(
    game: DurakGame,
    mySeat: number | null,
    from: DOMRect | null,
    fresh: string[],
  ): void {
    let delay = 0;
    const sweeps: { from: DOMRect; to: DOMRect; delay: number }[] = [];
    const small = (rect: DOMRect) =>
      new DOMRect(
        rect.x + (rect.width - SWEEP_W) / 2,
        rect.y + (rect.height - SWEEP_H) / 2,
        SWEEP_W,
        SWEEP_H,
      );
    const battle = this.find('.battle')?.getBoundingClientRect();

    for (const event of game.last_events) {
      if ((event.t === 'attack' || event.t === 'defend' || event.t === 'transfer') && event.card) {
        const card = this.find(`.battle [data-card="${event.card}"]`);
        const source = event.seat === mySeat ? from : this.seatElement(event.seat ?? -1, mySeat);
        if (card && source && typeof card.animate === 'function') {
          void flyFrom(card, source, { flip: false, delay, duration: FLY_MS });
          delay += FLY_MS / 2;
        }
      }
      if ((event.t === 'take' || event.t === 'beaten') && battle) {
        const target =
          event.t === 'take'
            ? this.seatElement(event.seat ?? -1, mySeat)?.getBoundingClientRect()
            : this.find('.discard')?.getBoundingClientRect();
        if (target) {
          for (let i = 0; i < SWEEP_CARDS; i++) {
            sweeps.push({ from: small(battle), to: small(target), delay: delay + i * 70 });
          }
          delay += SWEEP_MS / 2;
        }
      }
    }

    // Mitspieler ziehen: je Zug ein Rücken vom Stapel zu ihrem Platz
    const stack = this.find('.talon-stack');
    const stackRect = stack?.getBoundingClientRect();
    if (stackRect) {
      for (const event of game.last_events) {
        if (event.t !== 'draw' || event.seat === mySeat) continue;
        const target = this.seatElement(event.seat ?? -1, mySeat)?.getBoundingClientRect();
        if (target) sweeps.push({ from: small(stackRect), to: small(target), delay });
        delay += DRAW_STAGGER_MS;
      }
    }
    this.flights.launch(sweeps, SWEEP_MS);

    for (const key of fresh) {
      const card = this.find(`[data-key="${key}"] app-durak-card`);
      if (card && stack && typeof card.animate === 'function') {
        void flyFrom(card, stack, { delay, duration: FLY_MS });
        delay += DRAW_STAGGER_MS;
      }
    }
  }
}

// Der Tisch, wie er nach dem letzten Zug aussah: der vorige Stand plus die Karten, die mit dem
// Zug dazukamen, der den Angriff beendet hat (letzte Abwehr bzw. letzte zugelegte Karte)
export function finalTable(prev: DurakGame, next: DurakGame): DurakGame {
  const table: DurakPair[] = prev.table_cards.map((pair) => ({ ...pair }));
  for (const event of next.last_events) {
    if ((event.t === 'attack' || event.t === 'transfer') && event.card) {
      if (!table.some((pair) => pair.a === event.card)) {
        table.push({ a: event.card, d: null, s: event.seat ?? 0 });
      }
    } else if (event.t === 'defend' && event.card && event.on) {
      const pair = table.find((item) => item.a === event.on);
      if (pair) pair.d = event.card;
    }
  }
  const take = next.last_events.some((event) => event.t === 'take');
  return {
    ...prev,
    // Meine letzte Karte liegt schon auf dem Tisch, nicht mehr in der Hand
    hand: prev.hand.filter((card) => !table.some((pair) => pair.a === card || pair.d === card)),
    table_cards: table,
    taking: prev.taking || take,
    // Die Karten der letzten Züge fliegen noch auf den Tisch
    last_events: next.last_events.filter(
      (event) => event.t === 'attack' || event.t === 'defend' || event.t === 'transfer',
    ),
  };
}
