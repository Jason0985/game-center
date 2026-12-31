import { Component, computed, inject, Signal, signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA } from '@angular/material/bottom-sheet';
import { AppErrorService } from '../../../services/app-error.service';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { gameOf, LOBBY_MAX_MEMBERS, LobbyDetail, LobbyMember } from '../lobby.model';
import { MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { BOT_LEVELS, BotLevel } from './bots';

export interface BotPickerData {
  lobbyId: string;
  lobby: Signal<LobbyDetail | null>;
  // Frisch geladener Stand nach einer Änderung
  changed: (lobby: LobbyDetail) => void;
}

type Counts = Record<BotLevel, number>;

// Computergegner im Fenster „Spieler hinzufügen“: je Stärke mehr oder weniger Bots. Es gibt kein
// „Übernehmen“, die Bots setzen sich gleich an den Tisch.
@Component({
  selector: 'app-bot-picker',
  imports: [AvatarColorPipe, InitialsPipe],
  templateUrl: './bot-picker.html',
  styleUrl: './bot-picker.scss',
})
export class BotPicker {
  private readonly data = inject<BotPickerData>(MAT_BOTTOM_SHEET_DATA);
  private readonly lobbyService = inject(MultiplayerLobbyService);
  private readonly appErrors = inject(AppErrorService);
  readonly levels = BOT_LEVELS;

  private readonly members = computed(() => this.data.lobby()?.members ?? []);
  private readonly game = computed(() => gameOf(this.data.lobby()?.game_key));
  readonly seats = computed(() => Math.min(this.game()?.maxPlayers ?? 8, LOBBY_MAX_MEMBERS));

  private readonly actual = computed<Counts>(() => {
    const counts: Counts = { leicht: 0, mittel: 0, schwer: 0 };
    for (const member of this.members()) {
      if (member.profile?.bot_level) counts[member.profile.bot_level]++;
    }
    return counts;
  });
  // Gewünschte Anzahl: zählt sofort mit, auch wenn die Datenbank noch arbeitet
  private readonly wanted = signal<Counts | null>(null);
  readonly counts = computed(() => this.wanted() ?? this.actual());
  private readonly humans = computed(() =>
    this.members().filter((member) => !member.profile?.bot_level),
  );
  readonly taken = computed(() => {
    const { leicht, mittel, schwer } = this.counts();
    return this.humans().length + leicht + mittel + schwer;
  });
  readonly full = computed(() => this.taken() >= this.seats());

  // Der Tisch als Vorschau: erst die Menschen, dann die Bots, dann freie Plätze
  readonly table = computed(() => {
    const counts = this.counts();
    const seats: { key: string; member?: LobbyMember; level?: BotLevel; tile?: string }[] = [
      ...this.humans().map((member) => ({ key: member.user_id, member })),
      ...BOT_LEVELS.flatMap(({ key, tile }) =>
        Array.from({ length: counts[key] }, (_, i) => ({ key: key + i, level: key, tile })),
      ),
    ];
    for (let i = seats.length; i < this.seats(); i++) seats.push({ key: 'frei' + i });
    return seats;
  });

  readonly note = computed(() => {
    const game = this.game();
    const seats = this.seats();
    if (this.taken() > seats) return `${game?.name} geht mit höchstens ${seats} Spielern`;
    const free = seats - this.taken();
    if (free) return free === 1 ? 'Noch 1 Platz frei' : `Noch ${free} Plätze frei`;
    return game && seats < LOBBY_MAX_MEMBERS ? `Mehr gehen bei ${game.name} nicht` : 'Alles voll';
  });

  private syncing = false;

  change(level: BotLevel, by: 1 | -1): void {
    const counts = this.counts();
    const next = counts[level] + by;
    if (next < 0 || (by > 0 && this.full())) return;
    this.wanted.set({ ...counts, [level]: next });
    void this.sync();
  }

  // Nacheinander angleichen, bis der Tisch so aussieht wie gewünscht; schnelle Tipps fallen
  // dabei zu einem Aufruf zusammen. Nach jedem Schritt zählt der frische Stand der Datenbank.
  private async sync(): Promise<void> {
    if (this.syncing) return;
    this.syncing = true;
    for (let step = this.nextStep(); step; step = this.nextStep()) {
      const result = await step();
      const fresh = await this.lobbyService.getLobby(this.data.lobbyId);
      if (fresh.ok && fresh.value) this.data.changed(fresh.value);
      const failed = [result, fresh].find((r) => !r.ok);
      if (failed && !failed.ok) this.appErrors.report(failed.message, { title: 'Bots' });
      if (failed || !fresh.ok || !fresh.value) break;
    }
    this.wanted.set(null);
    this.syncing = false;
  }

  private nextStep() {
    const wanted = this.counts();
    const actual = this.actual();
    const { lobbyId } = this.data;
    // Erst Plätze frei machen, dann neu besetzen
    for (const { key } of BOT_LEVELS) {
      if (wanted[key] >= actual[key]) continue;
      const bot = this.members()
        .filter((member) => member.profile?.bot_level === key)
        .at(-1);
      if (bot) return () => this.lobbyService.kick(lobbyId, bot.user_id);
    }
    for (const { key } of BOT_LEVELS) {
      const missing = wanted[key] - actual[key];
      if (missing > 0) return () => this.lobbyService.addBots(lobbyId, key, missing);
    }
    return null;
  }
}
