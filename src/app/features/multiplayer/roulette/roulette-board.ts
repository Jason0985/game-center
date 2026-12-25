import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { FeedbackService } from '../../../services/feedback.service';
import { formatDelta, formatMoney } from '../blackjack/blackjack.model';
import { AVATAR_COLORS } from '../table/table.model';
import { CHIP_MIN } from '../table/chip-refill';
import { chipColor, injectChipPicks, shortAmount } from '../table/chips';
import { RulesDialog, RulesDialogData } from '../table/rules-dialog';
import { Racetrack } from './racetrack';
import { trackBet, TrackSpot } from './racetrack.model';
import { RouletteWheel } from './roulette-wheel';
import {
  betLabel,
  betNumbers,
  colorOf,
  insideBetAt,
  insideBetPoint,
  isBroke,
  RouletteBets,
  RouletteGame,
  stakeOf,
  RACETRACK_RULES,
} from './roulette.model';
import { PlayerCardTrigger } from '../table/player-card';

const MESSAGE_MS = 2200;
// Ergebnis bleibt nach dem Fallen der Kugel so lange groß stehen
const RESULT_MS = 2600;

interface ChipMark {
  key: string;
  amount: number;
  x: number;
  y: number;
  color: string;
  won: boolean;
  ghost: boolean;
}

interface OtherMark {
  key: string;
  x: number;
  y: number;
  color: string;
  dx: number;
}

// Outside-Felder: Schlüssel, Beschriftung, Platz im Raster (Zeile in Zahlenreihen 1–12)
const EVEN_CHANCES = [
  { key: 'low', label: '1–18', row: 1 },
  { key: 'even', label: 'Gerade', row: 3 },
  { key: 'red', label: '', row: 5 },
  { key: 'black', label: '', row: 7 },
  { key: 'odd', label: 'Ungerade', row: 9 },
  { key: 'high', label: '19–36', row: 11 },
] as const;
const DOZENS = [
  { key: 'doz:1', label: '1. 12', row: 1 },
  { key: 'doz:2', label: '2. 12', row: 5 },
  { key: 'doz:3', label: '3. 12', row: 9 },
] as const;
const COLUMNS = [
  { key: 'col:1', col: 0 },
  { key: 'col:2', col: 1 },
  { key: 'col:3', col: 2 },
] as const;

const TRACK_KEY = 'game-center-roulette-track';
function loadShowTrack(): boolean {
  try {
    return localStorage.getItem(TRACK_KEY) !== '0';
  } catch {
    return true;
  }
}

// Roulette-Tisch: kleiner Kessel mit den letzten Zahlen, Plätze, Tableau und unten Chips und
// „Bereit“. Gesetzt wird nur auf dem Gerät; „Bereit“ schickt alle Einsätze auf einmal. Fällt
// eine neue Zahl, dreht der große Kessel in der Mitte; erst wenn die Kugel liegt, zeigt der
// Tisch Gewinne und Guthaben.
@Component({
  selector: 'app-roulette-board',
  imports: [Racetrack, RouletteWheel, PlayerCardTrigger],
  templateUrl: './roulette-board.html',
  styleUrl: './roulette-board.scss',
})
export class RouletteBoard {
  private readonly feedback = inject(FeedbackService);
  private readonly dialog = inject(MatDialog);

  readonly game = input.required<RouletteGame>();
  readonly userId = input.required<string>();
  readonly busy = input(false);
  // Pleite: Zeit bis zu den neuen Chips
  readonly refillIn = input<string | null>(null);

  readonly ready = output<RouletteBets>();
  readonly unready = output<void>();
  // Pleite und die Runde ist fertig angezeigt
  readonly broke = output<void>();
  readonly toLobby = output<void>();

  readonly evenChances = EVEN_CHANCES;
  readonly dozens = DOZENS;
  readonly columns = COLUMNS;
  readonly rows = Array.from({ length: 12 }, (_, row) => [0, 1, 2].map((col) => row * 3 + col + 1));
  readonly colorOf = colorOf;
  readonly formatMoney = formatMoney;
  readonly formatDelta = formatDelta;
  readonly shortAmount = shortAmount;
  readonly stakeOf = stakeOf;
  readonly avatarColor = (seat: number) => AVATAR_COLORS[seat % AVATAR_COLORS.length];

  private readonly bigWheel = viewChild<RouletteWheel>('bigWheel');
  private readonly smallWheel = viewChild<RouletteWheel>('smallWheel');

  // Angezeigter Stand: während des Drehens noch der alte (Einsätze liegen, Guthaben wie vorher)
  readonly view = signal<RouletteGame | null>(null);
  readonly spinning = signal<number | null>(null);
  // Nach dem Fallen: große Zahl und eigenes Ergebnis
  readonly result = signal<{ n: number; delta: number | null } | null>(null);
  // Gewinnzahl auf dem Tableau hervorheben, bis neu gesetzt wird
  readonly winning = signal<number | null>(null);

  readonly draft = signal<RouletteBets>({});
  // Je Schritt, was dazukam (eine Serie ist ein Schritt)
  private undoStack: RouletteBets[] = [];
  readonly message = signal<string | null>(null);
  // Rennbahn ein-/ausgeklappt, am Gerät gemerkt
  readonly showTrack = signal(loadShowTrack());
  // Rennbahn: was beim Loslassen gesetzt würde
  readonly preview = signal<{ text: string; numbers: Set<number> } | null>(null);
  private messageTimer?: ReturnType<typeof setTimeout>;
  private latest: RouletteGame | null = null;

  readonly me = computed(
    () => this.view()?.players.find((player) => player.user_id === this.userId()) ?? null,
  );
  // Guthaben mit den Einsätzen auf dem Tisch: Beim Setzen wechseln die Chips nicht
  private readonly wealth = computed(() => {
    const me = this.me();
    return me ? me.balance + stakeOf(me.bets) : 0;
  });
  readonly picks = injectChipPicks({
    game: 'roulette',
    count: 5,
    limit: this.wealth,
    balance: this.wealth,
  });
  // Gewählter Chip; gibt es ihn nicht mehr, der kleinste
  readonly chip = linkedSignal<number[], number>({
    source: () => this.picks.chips().map((chip) => chip.value),
    computation: (values, previous) =>
      previous && values.includes(previous.value) ? previous.value : values[0],
  });
  readonly playing = computed(
    () => this.view()?.status === 'playing' && this.me()?.state === 'active',
  );
  readonly isReady = computed(() => !!this.me()?.ready);
  readonly isBroke = isBroke;
  readonly meBroke = computed(() => {
    const me = this.me();
    return this.playing() && !!me?.refill_at && isBroke(me);
  });
  // Was auf dem Tableau liegt: nach „Bereit“ die Einsätze vom Server, sonst der Entwurf
  readonly bets = computed<RouletteBets>(() =>
    this.isReady() ? (this.me()?.bets ?? {}) : this.draft(),
  );
  readonly total = computed(() => stakeOf(this.bets()));
  // Guthaben abzüglich der Einsätze auf dem Tisch (nach „Bereit“ schon abgezogen)
  readonly available = computed(() => {
    const me = this.me();
    if (!me) return 0;
    return me.ready ? me.balance : me.balance - stakeOf(this.draft());
  });
  // Letzte Runde als Schatten, solange noch nichts Neues liegt
  readonly ghost = computed<RouletteBets>(() =>
    !this.isReady() && !Object.keys(this.draft()).length ? (this.me()?.last_bets ?? {}) : {},
  );
  readonly canRepeat = computed(() => {
    const last = this.me()?.last_bets ?? {};
    return (
      this.playing() &&
      !this.isReady() &&
      Object.keys(last).length > 0 &&
      stakeOf(last) <= (this.me()?.balance ?? 0)
    );
  });
  readonly waitingFor = computed(() =>
    (this.view()?.players ?? [])
      .filter(
        (player) =>
          player.state === 'active' &&
          !player.ready &&
          !isBroke(player) &&
          player.user_id !== this.userId(),
      )
      .map((player) => player.name),
  );

  readonly marks = computed<ChipMark[]>(() => {
    const winning = this.winning();
    const fromBets = (bets: RouletteBets, ghost: boolean) =>
      Object.entries(bets).flatMap(([key, amount]) => {
        const point = insideBetPoint(key);
        if (!point) return [];
        return [
          {
            key: (ghost ? 'g-' : '') + key,
            amount,
            x: (point.x / 3) * 100,
            y: ((point.y + 1) / 13) * 100,
            color: chipColor(amount),
            won: winning !== null && !!betNumbers(key)?.includes(winning),
            ghost,
          },
        ];
      });
    return [...fromBets(this.ghost(), true), ...fromBets(this.bets(), false)];
  });

  // Einsätze der anderen (nach ihrem „Bereit“) als kleine Punkte in ihrer Farbe
  readonly others = computed<OtherMark[]>(() =>
    (this.view()?.players ?? [])
      .filter((player) => player.user_id !== this.userId() && player.state === 'active')
      .flatMap((player, index) =>
        Object.keys(player.bets).flatMap((key) => {
          const point = insideBetPoint(key);
          return point
            ? [
                {
                  key: `${player.seat}-${key}`,
                  x: (point.x / 3) * 100,
                  y: ((point.y + 1) / 13) * 100,
                  color: this.avatarColor(player.seat),
                  dx: (index % 4) * 5 - 7,
                },
              ]
            : [];
        }),
      ),
  );
  // Außen-Einsätze der anderen: Farben je Feld
  readonly othersOutside = computed(() => {
    const map: Record<string, string[]> = {};
    for (const player of this.view()?.players ?? []) {
      if (player.user_id === this.userId() || player.state !== 'active') continue;
      for (const key of Object.keys(player.bets)) {
        if (insideBetPoint(key)) continue;
        (map[key] ??= []).push(this.avatarColor(player.seat));
      }
    }
    return map;
  });

  constructor() {
    effect(() => {
      if (this.meBroke() && this.spinning() === null) this.broke.emit();
    });
    effect(() => {
      const game = this.game();
      untracked(() => this.receive(game));
    });
  }

  // Neuer Stand vom Server: neue Zahl = erst drehen, dann zeigen
  private receive(game: RouletteGame): void {
    this.latest = game;
    if (this.spinning() !== null) return;
    const shown = this.view();
    if (
      shown &&
      game.id === shown.id &&
      game.round_no > shown.round_no &&
      game.last_number !== null
    ) {
      void this.runSpin(game.last_number);
      return;
    }
    if (shown && game.round_no !== shown.round_no) this.resetDraft();
    this.view.set(game);
    if (!shown) queueMicrotask(() => this.smallWheel()?.place(game.last_number));
  }

  private async runSpin(n: number): Promise<void> {
    this.spinning.set(n);
    this.result.set(null);
    this.winning.set(null);
    // Großer Kessel erscheint erst nach diesem Durchlauf
    await new Promise((resolve) => setTimeout(resolve));
    await this.bigWheel()?.spin(n);
    const latest = this.latest!;
    const me = latest.players.find((player) => player.user_id === this.userId());
    const delta = me && me.last_stake > 0 ? me.last_payout - me.last_stake : null;
    this.resetDraft();
    this.view.set(latest);
    this.winning.set(n);
    this.result.set({ n, delta });
    this.smallWheel()?.place(n);
    if (delta !== null && delta > 0) {
      this.feedback.play('win');
      this.feedback.haptic('success');
    } else if (delta !== null && delta < 0) {
      this.feedback.haptic('warning');
    }
    await new Promise((resolve) => setTimeout(resolve, RESULT_MS));
    this.spinning.set(null);
    this.result.set(null);
    // Kam währenddessen noch etwas Neues an, jetzt verarbeiten
    if (this.latest !== latest) this.receive(this.latest!);
  }

  private resetDraft(): void {
    this.draft.set({});
    this.undoStack = [];
  }

  // Tipp aufs Zahlenfeld: Stelle in Zellen umrechnen (Null-Zeile oben = −1 … 0)
  tapInside(event: MouseEvent, area: HTMLElement): void {
    const rect = area.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 3;
    const y = ((event.clientY - rect.top) / rect.height) * 13 - 1;
    const key = insideBetAt(x, y);
    if (key) this.place(key);
  }

  place(key: string): void {
    if (!this.playing() || this.busy() || this.spinning() !== null) return;
    if (this.isReady()) {
      this.say('Zum Ändern zuerst „Ändern“ tippen.');
      return;
    }
    this.add({ [key]: this.chip() }, betLabel(key));
  }

  previewTrack(spot: TrackSpot | null): void {
    if (!spot) {
      this.preview.set(null);
      return;
    }
    const { name, pieces } = trackBet(spot);
    this.feedback.haptic('tick');
    this.preview.set({
      text: `${name} · ${stakeOf(pieces)} Chips · ${formatMoney(stakeOf(pieces) * this.chip())}`,
      numbers: new Set(Object.keys(pieces).flatMap((key) => betNumbers(key) ?? [])),
    });
  }

  placeTrack(spot: TrackSpot): void {
    if (!this.playing() || this.busy() || this.spinning() !== null) return;
    if (this.isReady()) {
      this.say('Zum Ändern zuerst „Ändern“ tippen.');
      return;
    }
    const { name, pieces } = trackBet(spot);
    const bets = Object.fromEntries(
      Object.entries(pieces).map(([key, count]) => [key, count * this.chip()]),
    );
    this.add(bets, name);
  }

  toggleTrack(): void {
    this.showTrack.update((show) => !show);
    this.preview.set(null);
    try {
      localStorage.setItem(TRACK_KEY, this.showTrack() ? '1' : '0');
    } catch {
      // Ohne Speicher gilt die Wahl nur bis zum Neuladen
    }
  }

  openTrackInfo(): void {
    this.dialog.open<RulesDialog, RulesDialogData>(RulesDialog, {
      data: { title: 'Die Rennbahn', rules: [...RACETRACK_RULES] },
      autoFocus: 'dialog',
    });
  }

  private add(bets: RouletteBets, label: string): void {
    if (stakeOf(bets) > this.available()) {
      this.say(
        this.available() >= CHIP_MIN
          ? 'Nicht genug Chips – nimm einen kleineren Chip.'
          : 'Keine Chips mehr frei.',
      );
      return;
    }
    this.winning.set(null);
    const next = { ...this.draft() };
    for (const [key, amount] of Object.entries(bets)) next[key] = (next[key] ?? 0) + amount;
    this.draft.set(next);
    this.undoStack.push(bets);
    this.feedback.haptic('tick');
    this.say(
      `${label} · ${formatMoney(Object.keys(bets).reduce((sum, key) => sum + next[key], 0))}`,
    );
  }

  undo(): void {
    const last = this.undoStack.pop();
    if (!last) return;
    this.draft.update((bets) => {
      const next = { ...bets };
      for (const [key, amount] of Object.entries(last)) {
        const rest = (next[key] ?? 0) - amount;
        if (rest > 0) next[key] = rest;
        else delete next[key];
      }
      return next;
    });
  }

  clear(): void {
    this.resetDraft();
  }

  repeat(): void {
    if (!this.canRepeat()) return;
    const last = this.me()!.last_bets;
    this.winning.set(null);
    this.draft.set({ ...last });
    this.undoStack = Object.entries(last).map(([key, amount]) => ({ [key]: amount }));
  }

  confirm(): void {
    if (!this.playing() || this.busy() || this.isReady() || this.spinning() !== null) return;
    this.clearMessage();
    this.ready.emit({ ...this.draft() });
  }

  change(): void {
    if (!this.isReady() || this.busy() || this.spinning() !== null) return;
    // Die Einsätze bleiben als Entwurf liegen
    this.draft.set({ ...(this.me()?.bets ?? {}) });
    this.undoStack = Object.entries(this.draft()).map(([key, amount]) => ({ [key]: amount }));
    this.unready.emit();
  }

  outsideAmount(key: string): number {
    return this.bets()[key] ?? 0;
  }

  outsideWon(key: string): boolean {
    const winning = this.winning();
    return winning !== null && !!betNumbers(key)?.includes(winning);
  }

  isWinning(n: number): boolean {
    return this.winning() === n;
  }

  chipColorOf = chipColor;

  private say(text: string): void {
    clearTimeout(this.messageTimer);
    this.message.set(text);
    this.messageTimer = setTimeout(() => this.message.set(null), MESSAGE_MS);
  }

  private clearMessage(): void {
    clearTimeout(this.messageTimer);
    this.message.set(null);
  }
}
