import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { GameStage } from '../table/game-stage';
import { ABORT_MESSAGE, injectTableGame } from '../table/table-game';
import { WerwolfService } from './werwolf.service';
import {
  WERWOLF_RULES,
  WERWOLF_SKIP_AFTER_S,
  WW_ROLES,
  WwEvent,
  WwGame,
  WwPlayer,
  WwRole,
} from './werwolf.model';
import { BotFace } from '../bots/bots';
import { PlayerCardTrigger } from '../table/player-card';

// Werwölfe mit der App als Erzähler: Nacht (Werwölfe + Seherin), Hexe, Morgen, Abstimmung,
// Jäger. Lädt über werwolf_load und hält das Spiel per Realtime aktuell.
@Component({
  selector: 'app-werwolf-game',
  imports: [GameStage, InitialsPipe, AvatarColorPipe, BotFace, PlayerCardTrigger],
  templateUrl: './werwolf-game.html',
  styleUrls: ['../social/social-board.scss', './werwolf-game.scss'],
})
export class WerwolfGameView {
  private readonly werwolf = inject(WerwolfService);

  readonly lobbyId = input.required<string>();
  readonly hostUserId = input.required<string>();
  readonly userId = input.required<string>();
  readonly returned = output<void>();
  readonly leave = output<boolean>();

  readonly table = injectTableGame<WwGame>({
    service: this.werwolf,
    lobbyId: this.lobbyId,
    hostUserId: this.hostUserId,
    userId: this.userId,
    returned: this.returned,
    title: 'Werwölfe',
    skipAfterS: WERWOLF_SKIP_AFTER_S,
    skipMessage:
      'Nacht: zählt mit den Stimmen der Werwölfe, die schon da sind. Hexe: tut nichts. Tag: wertet die vorhandenen Stimmen aus. Jäger: schießt nicht.',
    endMessage: () => ABORT_MESSAGE,
    abort: true,
  });
  readonly isHost = this.table.isHost;
  readonly game = this.table.game;
  readonly loading = this.table.loading;
  readonly busy = this.table.busy;
  readonly rules = { title: 'Werwölfe – Regeln', rules: WERWOLF_RULES };
  readonly roles = WW_ROLES;

  readonly cardOpen = linkedSignal({ source: () => this.game()?.id, computation: () => false });
  // Hexe: Auswahl vor dem Bestätigen
  readonly heal = linkedSignal({
    source: () => this.game()?.waiting_since,
    computation: () => false,
  });
  readonly poison = linkedSignal<string | null | undefined, number | null>({
    source: () => this.game()?.waiting_since,
    computation: () => null,
  });
  readonly showLog = signal(false);

  readonly me = computed(() => this.game()?.me ?? null);
  readonly myRole = computed(() => {
    const role = this.me()?.role;
    return role ? WW_ROLES[role] : null;
  });
  readonly alive = computed(() => this.game()?.players.filter((player) => player.alive) ?? []);
  readonly others = computed(() =>
    this.alive().filter((player) => player.seat !== this.me()?.seat),
  );
  readonly fellowWolves = computed(() =>
    (this.game()?.players ?? []).filter(
      (player) => player.role === 'wolf' && player.seat !== this.me()?.seat,
    ),
  );
  readonly nameOf = (seat: number | null | undefined): string =>
    this.game()?.players.find((player) => player.seat === seat)?.name ?? 'Jemand';

  // Wolfsstimmen bzw. Tagesstimmen je Sitz
  readonly votesFor = computed(() => {
    const counts = new Map<number, number>();
    for (const player of this.game()?.players ?? []) {
      if (player.target_seat !== null && player.alive) {
        counts.set(player.target_seat, (counts.get(player.target_seat) ?? 0) + 1);
      }
    }
    return counts;
  });
  readonly votedCount = computed(
    () => this.alive().filter((player) => player.target_seat !== null).length,
  );

  // Was die Seherin in dieser Nacht gesehen hat
  readonly vision = computed(() => {
    const game = this.game();
    return (
      game?.events.find((event) => event.kind === 'seer' && event.day_no === game.day_no) ?? null
    );
  });

  // Die Nachricht des letzten Morgens (für den Tag)
  readonly morning = computed(() => {
    const game = this.game();
    return [...(game?.events ?? [])].reverse().find((event) => event.kind === 'dawn') ?? null;
  });

  readonly log = computed(() =>
    [...(this.game()?.events ?? [])].reverse().map((event) => this.describe(event)),
  );

  readonly iWon = computed(() => {
    const game = this.game();
    const role = this.me()?.role;
    if (!game?.winner || !role) return null;
    return (role === 'wolf') === (game.winner === 'wolves');
  });

  readonly subtitle = computed(() => {
    const game = this.game();
    if (!game) return null;
    switch (game.phase) {
      case 'night':
      case 'witch':
        return `Nacht ${game.day_no} · Das Dorf schläft`;
      case 'day':
        return `Tag ${game.day_no} · Abstimmung ${this.votedCount()}/${this.alive().length}`;
      case 'hunter':
        return `Der Jäger ${this.nameOf(game.hunter_seat)} legt an`;
      default:
        return 'Spiel beendet';
    }
  });

  readonly skipName = computed(() => {
    const game = this.game();
    if (!this.table.canSkip() || !game) return null;
    if (game.phase === 'hunter') return this.nameOf(game.hunter_seat);
    return game.phase === 'day' ? 'Abstimmung' : 'Nacht';
  });

  roleName(role: WwRole | null | undefined): string {
    return role ? WW_ROLES[role].name : '';
  }

  describe(event: WwEvent): { icon: string; text: string } {
    const p = event.payload;
    const who = (seat: number | undefined, role?: WwRole) =>
      `${this.nameOf(seat)}${role ? ` (${this.roleName(role)})` : ''}`;
    switch (event.kind) {
      case 'dawn': {
        const deaths = p.deaths ?? [];
        if (!deaths.length) {
          return { icon: 'wb_twilight', text: `Nacht ${event.day_no}: Niemand ist gestorben.` };
        }
        const list = deaths
          .map(
            (d) =>
              `${who(d.seat, d.role)} wurde ${d.cause === 'poison' ? 'vergiftet' : 'gefressen'}`,
          )
          .join(', ');
        return { icon: 'skull', text: `Nacht ${event.day_no}: ${list}.` };
      }
      case 'lynch':
        return {
          icon: 'gavel',
          text: `Tag ${event.day_no}: Das Dorf hat ${who(p.seat, p.role)} verbannt.`,
        };
      case 'nolynch':
        return { icon: 'balance', text: `Tag ${event.day_no}: Niemand wurde verbannt.` };
      case 'shot':
        return p.by !== undefined
          ? {
              icon: 'gps_fixed',
              text: `Der Jäger ${this.nameOf(p.by)} erschießt ${who(p.seat, p.role)}.`,
            }
          : { icon: 'gps_off', text: `Der Jäger ${this.nameOf(p.skipped)} hat nicht geschossen.` };
      case 'seer':
        return {
          icon: 'visibility',
          text: `Deine Vision (Nacht ${event.day_no}): ${this.nameOf(p.seat)} ist ${
            p.wolf ? 'ein Werwolf!' : 'kein Werwolf.'
          }`,
        };
      default:
        return { icon: 'logout', text: `${who(p.seat, p.role)} hat das Spiel verlassen.` };
    }
  }

  playerDetail(game: WwGame, player: WwPlayer): string {
    if (player.state === 'left') return 'gegangen';
    if (!player.alive) return `tot · ${this.roleName(player.role)}`;
    if (player.seat === this.me()?.seat) return `Du · ${this.roleName(player.role)}`;
    if (player.role && game.status !== 'finished') return this.roleName(player.role);
    return game.status === 'finished' ? this.roleName(player.role) : 'lebt';
  }

  async night(game: WwGame, seat: number): Promise<void> {
    await this.table.run(() => this.werwolf.night(game.id, seat));
  }

  async witch(game: WwGame): Promise<void> {
    const heal = this.heal();
    const poison = this.poison();
    await this.table.run(() => this.werwolf.witch(game, heal, poison));
  }

  togglePoison(seat: number): void {
    this.poison.set(this.poison() === seat ? null : seat);
  }

  async vote(game: WwGame, seat: number): Promise<void> {
    await this.table.run(() => this.werwolf.vote(game.id, seat));
  }

  async shoot(game: WwGame, seat: number): Promise<void> {
    await this.table.run(() => this.werwolf.shoot(game, seat));
  }
}
