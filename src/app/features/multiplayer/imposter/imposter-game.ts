import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { GameStage } from '../table/game-stage';
import { ABORT_MESSAGE, injectTableGame } from '../table/table-game';
import { ImposterService } from './imposter.service';
import {
  categoryLabel,
  IMPOSTER_CLUE_MAX,
  IMPOSTER_RULES,
  IMPOSTER_SKIP_AFTER_S,
  ImpGame,
  ImpPlayer,
} from './imposter.model';
import { BotFace } from '../bots/bots';
import { PlayerCardTrigger } from '../table/player-card';

// Imposter: Karte ansehen, reihum Hinweise, abstimmen, raten. Lädt über imposter_load und
// hält das Spiel per Realtime aktuell. Der Host kann nach IMPOSTER_SKIP_AFTER_S überspringen.
@Component({
  selector: 'app-imposter-game',
  imports: [GameStage, InitialsPipe, AvatarColorPipe, BotFace, PlayerCardTrigger],
  templateUrl: './imposter-game.html',
  styleUrl: '../social/social-board.scss',
})
export class ImposterGameView {
  private readonly imposter = inject(ImposterService);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  readonly returned = output<void>();
  readonly leave = output<boolean>();

  readonly table = injectTableGame<ImpGame>({
    service: this.imposter,
    lobbyId: this.lobbyId,
    hostUserId: this.hostUserId,
    userId: this.userId,
    returned: this.returned,
    title: 'Imposter',
    skipAfterS: IMPOSTER_SKIP_AFTER_S,
    skipMessage:
      'Karte ansehen: gilt als gesehen. Hinweis: wird ausgelassen. Abstimmung: zählt mit den Stimmen, die schon da sind. Raten: zählt als falsch.',
    endMessage: () => ABORT_MESSAGE,
    abort: true,
  });
  readonly isHost = this.table.isHost;
  readonly game = this.table.game;
  readonly loading = this.table.loading;
  readonly busy = this.table.busy;
  readonly rules = { title: 'Imposter – Regeln', rules: IMPOSTER_RULES };
  readonly clueMax = IMPOSTER_CLUE_MAX;
  readonly categoryLabel = categoryLabel;

  // Karte aufgedeckt (zum Nachschauen jederzeit wieder antippen)
  readonly cardOpen = linkedSignal({ source: () => this.game()?.id, computation: () => false });
  readonly clueDraft = signal('');

  readonly me = computed(() => this.game()?.me ?? null);
  readonly active = computed(
    () => this.game()?.players.filter((player) => player.state === 'active') ?? [],
  );
  readonly nameOf = (seat: number | null): string =>
    this.game()?.players.find((player) => player.seat === seat)?.name ?? 'Jemand';
  readonly myTurn = computed(() => {
    const game = this.game();
    return !!game && game.turn_seat !== null && game.turn_seat === this.me()?.seat;
  });

  // Je Spieler (Reihenfolge ab Startspieler) die Hinweise aller Runden
  readonly clueRows = computed(() => {
    const game = this.game();
    if (!game) return [];
    const order = [...game.players].sort(
      (a, b) =>
        ((a.seat - game.start_seat + game.seat_count) % game.seat_count) -
        ((b.seat - game.start_seat + game.seat_count) % game.seat_count),
    );
    return order.map((player) => ({
      player,
      clues: game.clues.filter((clue) => clue.seat === player.seat),
      turn: game.phase === 'clues' && game.turn_seat === player.seat,
    }));
  });

  readonly seenCount = computed(() => this.active().filter((player) => player.seen).length);
  readonly votedCount = computed(() => this.active().filter((player) => player.voted).length);
  readonly voteTargets = computed(() =>
    this.active().filter((player) => player.seat !== this.me()?.seat),
  );

  // Stimmen je Sitz (erst nach der Abstimmung bekannt)
  readonly votesFor = computed(() => {
    const counts = new Map<number, number>();
    for (const player of this.game()?.players ?? []) {
      if (player.vote_seat !== null) {
        counts.set(player.vote_seat, (counts.get(player.vote_seat) ?? 0) + 1);
      }
    }
    return counts;
  });

  readonly imposters = computed(
    () => this.game()?.players.filter((player) => player.imposter) ?? [],
  );

  readonly iWon = computed(() => {
    const game = this.game();
    const me = this.me();
    if (!game?.winner || !me) return null;
    return me.imposter === (game.winner === 'imposter');
  });

  readonly subtitle = computed(() => {
    const game = this.game();
    if (!game) return null;
    switch (game.phase) {
      case 'reveal':
        return `Karten ansehen · ${this.seenCount()}/${this.active().length}`;
      case 'clues':
        return `Runde ${game.round_no}/${game.settings.rounds} · ${
          this.myTurn() ? 'Du bist dran' : `${this.nameOf(game.turn_seat)} ist dran`
        }`;
      case 'vote':
        return `Abstimmung · ${this.votedCount()}/${this.active().length}`;
      case 'guess':
        return `${this.nameOf(game.turn_seat)} rät das Wort`;
      default:
        return 'Spiel beendet';
    }
  });

  readonly skipName = computed(() => {
    const game = this.game();
    if (!this.table.canSkip() || !game) return null;
    if (game.phase === 'clues' || game.phase === 'guess') return this.nameOf(game.turn_seat);
    return game.phase === 'reveal' ? 'Wartende' : 'Abstimmung';
  });

  isSeen(game: ImpGame, seat: number): boolean {
    return game.players.some((player: ImpPlayer) => player.seat === seat && player.seen);
  }

  async seen(game: ImpGame): Promise<void> {
    this.cardOpen.set(false);
    await this.table.run(() => this.imposter.seen(game.id));
  }

  async sendClue(game: ImpGame): Promise<void> {
    const clue = this.clueDraft().trim();
    if (!clue) return;
    if (await this.table.run(() => this.imposter.clue(game, clue))) {
      this.clueDraft.set('');
    }
  }

  async vote(game: ImpGame, seat: number): Promise<void> {
    await this.table.run(() => this.imposter.vote(game.id, seat));
  }

  async guess(game: ImpGame, wordId: number): Promise<void> {
    await this.table.run(() => this.imposter.guess(game, wordId));
  }

  async restart(): Promise<void> {
    await this.table.run(() => this.imposter.restart(this.lobbyId()));
  }
}
