import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConfirmationDialog, ConfirmationDialogData } from '../../../confirmation-dialog';
import { FeedbackService } from '../../../services/feedback.service';
import { UserStateService } from '../../../services/user-state.service';
import {
  bidOrder,
  bidsValid,
  confirmBids,
  dealerOf,
  forbiddenBid,
  ranking,
  reopenLastRound,
  restoreWizard,
  roundCount,
  scoreRound,
  scoreTable,
  startGame,
  totalsOf,
  tricksValid,
  WizardState,
  WIZARD_MAX_PLAYERS,
  WIZARD_MIN_PLAYERS,
  WIZARD_NAME_MAX,
} from './wizard.model';

const STATE_KEY = 'wizard';

function readState(): WizardState {
  try {
    return restoreWizard(JSON.parse(localStorage.getItem(STATE_KEY) ?? 'null'));
  } catch {
    return restoreWizard(null);
  }
}

// Wizard-Spielblock: Spieler eintragen, je Runde Ansagen und Stiche, Punkte rechnet die App
@Component({
  selector: 'app-wizard',
  imports: [MatIconModule, RouterLink],
  templateUrl: './wizard.html',
  styleUrls: ['../../multiplayer/social/_social-ui.scss', './wizard.scss'],
})
export class Wizard {
  private readonly feedback = inject(FeedbackService);
  private readonly userState = inject(UserStateService);
  private readonly dialog = inject(MatDialog);

  readonly minPlayers = WIZARD_MIN_PLAYERS;
  readonly maxPlayers = WIZARD_MAX_PLAYERS;
  readonly nameMax = WIZARD_NAME_MAX;

  readonly state = signal<WizardState>(readState());
  readonly nameDraft = signal('');

  readonly players = computed(() => this.state().players);
  readonly totalRounds = computed(() => roundCount(this.players().length));
  readonly started = computed(
    () => this.state().current !== null || this.state().rounds.length > 0,
  );
  readonly finished = computed(
    () => this.state().current === null && this.state().rounds.length > 0,
  );
  readonly table = computed(() => scoreTable(this.state()));
  readonly totals = computed(() => totalsOf(this.state()));
  readonly ranking = computed(() => ranking(this.state()));
  readonly leader = computed(() => {
    const totals = this.totals();
    const best = Math.max(...totals);
    return this.state().rounds.length ? best : null;
  });

  // Laufende Runde
  readonly round = computed(() => {
    const state = this.state();
    const current = state.current;
    if (!current) return null;
    const index = state.rounds.length;
    const cards = index + 1;
    const dealer = dealerOf(state, index);
    const values = current.step === 'bid' ? current.bids : current.tricks;
    const sum = values.reduce((total, value) => total + value, 0);
    const forbidden = current.step === 'bid' ? forbiddenBid(current.bids, dealer, cards) : null;
    return {
      number: cards,
      cards,
      dealer,
      step: current.step,
      sum,
      forbidden,
      valid:
        current.step === 'bid'
          ? bidsValid(current.bids, dealer, cards)
          : tricksValid(current.tricks, cards),
      rows: bidOrder(state.players.length, dealer).map((seat) => ({
        seat,
        name: state.players[seat],
        value: values[seat],
        bid: current.bids[seat],
        dealer: seat === dealer,
      })),
    };
  });

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STATE_KEY, JSON.stringify(this.state()));
      } catch {
        // Ohne Speicher gilt der Stand bis zum Neuladen
      }
    });
    this.userState.connect<WizardState>(
      'wizard',
      () => (this.players().length ? this.state() : null),
      (value) => this.state.set(restoreWizard(value)),
    );
    let loaded = false;
    effect(() => {
      const state = this.state();
      if (loaded) this.userState.save('wizard', state);
      loaded = true;
    });
  }

  // Spieler
  addPlayer(): void {
    const name = this.nameDraft().trim().slice(0, WIZARD_NAME_MAX);
    if (!name || this.players().length >= WIZARD_MAX_PLAYERS) return;
    this.state.update((state) => ({ ...state, players: [...state.players, name] }));
    this.nameDraft.set('');
  }

  removePlayer(index: number): void {
    this.state.update((state) => ({
      ...state,
      players: state.players.filter((_, i) => i !== index),
      firstDealer: 0,
    }));
  }

  movePlayer(index: number, step: -1 | 1): void {
    this.state.update((state) => {
      const players = [...state.players];
      const target = index + step;
      if (target < 0 || target >= players.length) return state;
      [players[index], players[target]] = [players[target], players[index]];
      return { ...state, players, firstDealer: 0 };
    });
  }

  setFirstDealer(index: number): void {
    this.state.update((state) => ({ ...state, firstDealer: index }));
  }

  start(): void {
    if (this.players().length < WIZARD_MIN_PLAYERS) return;
    this.feedback.play('tap');
    this.state.update(startGame);
  }

  // Ansage bzw. Stiche eines Spielers ändern
  change(seat: number, step: -1 | 1): void {
    const round = this.round();
    if (!round) return;
    this.state.update((state) => {
      const current = state.current;
      if (!current) return state;
      const key = current.step === 'bid' ? 'bids' : 'tricks';
      const values = [...current[key]];
      values[seat] = Math.max(0, Math.min(round.cards, values[seat] + step));
      return { ...state, current: { ...current, [key]: values } };
    });
  }

  next(): void {
    const round = this.round();
    if (!round?.valid) return;
    this.feedback.play('tap');
    this.state.update(round.step === 'bid' ? confirmBids : scoreRound);
  }

  backToBids(): void {
    this.state.update((state) =>
      state.current ? { ...state, current: { ...state.current, step: 'bid' } } : state,
    );
  }

  reopen(): void {
    this.state.update(reopenLastRound);
  }

  async newGame(): Promise<void> {
    const ok = await this.confirm({
      title: 'Neues Spiel?',
      message: 'Der aktuelle Spielstand wird gelöscht. Die Spieler bleiben.',
      confirmLabel: 'Neues Spiel',
      icon: 'restart_alt',
    });
    if (ok) this.state.update((state) => ({ ...state, rounds: [], current: null }));
  }

  private async confirm(data: ConfirmationDialogData): Promise<boolean> {
    const ref = this.dialog.open<ConfirmationDialog, ConfirmationDialogData, boolean>(
      ConfirmationDialog,
      { data },
    );
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
