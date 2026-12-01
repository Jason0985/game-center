import { inject, Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult, lobbyFailure, MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { watchTables } from '../realtime-watch';
import { callRpc, TableTurn, turnArgs, withNames } from '../table/table-data';
import { ImpGame, ImpPlayer } from './imposter.model';

type GameRow = Omit<ImpGame, 'players'> & { players: Omit<ImpPlayer, 'name'>[] };

// Gelesen wird nur über imposter_load (Geheimnisse bleiben in der Datenbank), Züge über RPCs
@Injectable({ providedIn: 'root' })
export class ImposterService {
  private readonly lobbyService = inject(MultiplayerLobbyService);

  // value null = zur Lobby gibt es (noch) kein Spiel
  async load(lobbyId: string): Promise<LobbyResult<ImpGame | null>> {
    const { data, error } = await supabase.rpc('imposter_load', { p_lobby_id: lobbyId });
    if (error) {
      return lobbyFailure('Spiel konnte nicht geladen werden.', error);
    }
    if (!data) {
      return { ok: true, value: null };
    }
    const { players: playerRows, ...game } = data as GameRow;
    const players = await withNames(this.lobbyService, playerRows);
    return players.ok ? { ok: true, value: { ...game, players: players.value } } : players;
  }

  subscribe(lobbyId: string, onChange: () => void): () => void {
    return watchTables(
      `imposter-${lobbyId}`,
      [{ table: 'game_ticks', filter: `lobby_id=eq.${lobbyId}` }],
      onChange,
    );
  }

  seen(gameId: string): Promise<ActionResult> {
    return callRpc('imposter_seen', { p_game_id: gameId }, 'Karte konnte nicht bestätigt werden.');
  }

  clue(turn: TableTurn, clue: string): Promise<ActionResult> {
    return callRpc(
      'imposter_clue',
      { ...turnArgs(turn), p_clue: clue },
      'Hinweis konnte nicht gesendet werden.',
    );
  }

  vote(gameId: string, seat: number): Promise<ActionResult> {
    return callRpc(
      'imposter_vote',
      { p_game_id: gameId, p_seat: seat },
      'Abstimmen fehlgeschlagen.',
    );
  }

  guess(turn: TableTurn, wordId: number): Promise<ActionResult> {
    return callRpc(
      'imposter_guess',
      { ...turnArgs(turn), p_word_id: wordId },
      'Raten fehlgeschlagen.',
    );
  }

  skip(turn: TableTurn): Promise<ActionResult> {
    return callRpc('imposter_skip', turnArgs(turn), 'Überspringen fehlgeschlagen.');
  }

  endGame(gameId: string): Promise<ActionResult> {
    return callRpc(
      'imposter_end_game',
      { p_game_id: gameId },
      'Spiel konnte nicht beendet werden.',
    );
  }

  restart(lobbyId: string): Promise<ActionResult> {
    return callRpc('imposter_restart', { p_lobby_id: lobbyId }, 'Neue Runde fehlgeschlagen.');
  }

  returnToLobby(lobbyId: string): Promise<ActionResult> {
    return callRpc(
      'imposter_return_to_lobby',
      { p_lobby_id: lobbyId },
      'Zurück zur Warte-Lobby fehlgeschlagen.',
    );
  }
}
