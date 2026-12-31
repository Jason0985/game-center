import { Component, computed, input, output } from '@angular/core';
import { BotFace } from '../bots/bots';
import { AVATAR_COLORS, cardCount } from '../table/table.model';
import { DurakGame, rankPlayers } from './durak.model';

// Rundenende: wer zuerst raus war, oben, der Durak unten. Wie es weitergeht, entscheidet
// der Host.
@Component({
  selector: 'app-durak-final',
  imports: [BotFace],
  templateUrl: './durak-final.html',
  styleUrl: './durak-final.scss',
})
export class DurakFinal {
  readonly game = input.required<DurakGame>();
  readonly userId = input.required<string>();
  readonly isHost = input(false);
  readonly busy = input(false);

  readonly nextRound = output<void>();
  readonly backToLobby = output<void>();

  readonly ranking = computed(() => rankPlayers(this.game().players));
  readonly durak = computed(() => {
    const game = this.game();
    return game.players.find((player) => player.seat === game.durak_seat) ?? null;
  });
  // Ohne Durak: Unentschieden (alle zugleich raus) oder abgebrochen
  readonly tie = computed(() => this.game().players.some((player) => player.out_rank !== null));
  readonly durakColor = computed(
    () => AVATAR_COLORS[(this.durak()?.seat ?? 0) % AVATAR_COLORS.length],
  );
  readonly canContinue = computed(
    () => this.game().players.filter((player) => player.state === 'active').length >= 2,
  );
  readonly cardCount = cardCount;
}
