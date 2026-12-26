import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { version } from '../../../../package.json';
import { PwaService } from '../../services/pwa.service';
import { SessionService } from '../../services/session.service';
import { displayVersion } from '../../version';
import { gameOf, LOBBY_MAX_MEMBERS, LobbyDetail } from '../multiplayer/lobby.model';
import { MultiplayerLobbyService } from '../multiplayer/multiplayer-lobby.service';
import { ChipRankingTile } from '../multiplayer/table/chip-ranking';

// Vier Wege in die App, darüber die eigene Lobby, falls eine offen ist
@Component({
  selector: 'app-home',
  imports: [ChipRankingTile, MatIconModule, RouterLink],
  templateUrl: './home.html',
})
export class Home {
  readonly session = inject(SessionService);
  readonly pwa = inject(PwaService);
  private readonly lobbies = inject(MultiplayerLobbyService);
  readonly greeting = greetingFor(new Date().getHours());
  readonly version = displayVersion(version);
  readonly maxMembers = LOBBY_MAX_MEMBERS;
  readonly lobby = signal<LobbyDetail | null>(null);
  readonly lobbyGame = computed(() => gameOf(this.lobby()?.game_key));
  // authUser, damit auch Gäste ihre Lobby wiederfinden
  private readonly userId = computed(() => this.session.authUser()?.id ?? null);

  constructor() {
    effect(() => {
      const userId = this.userId();
      this.lobby.set(null);
      if (userId) void this.loadLobby(userId);
    });
  }

  private async loadLobby(userId: string): Promise<void> {
    const lobbyId = await this.lobbies.findMyLobbyId(userId);
    if (!lobbyId) return;
    const result = await this.lobbies.getLobby(lobbyId);
    if (result.ok && this.userId() === userId) this.lobby.set(result.value);
  }
}

function greetingFor(hour: number): string {
  if (hour < 11) return 'Guten Morgen';
  if (hour < 18) return 'Guten Tag';
  return 'Guten Abend';
}
