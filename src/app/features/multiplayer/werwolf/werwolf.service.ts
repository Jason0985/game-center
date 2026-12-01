import { inject, Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult, lobbyFailure, MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { watchTables } from '../realtime-watch';
import { callRpc, TableTurn, turnArgs, withNames } from '../table/table-data';
import { WwGame, WwPlayer } from './werwolf.model';

type GameRow = Omit<WwGame, 'players' | 'turn_seat'> & { players: Omit<WwPlayer, 'name'>[] };

// Gelesen wird nur über werwolf_load (Rollen bleiben geheim), Züge über RPCs
@Injectable({ providedIn: 'root' })
export class WerwolfService {
  private readonly lobbyService = inject(MultiplayerLobbyService);

  async load(lobbyId: string): Promise<LobbyResult<WwGame | null>> {
    const { data, error } = await supabase.rpc('werwolf_load', { p_lobby_id: lobbyId });
    if (error) {
      return lobbyFailure('Spiel konnte nicht geladen werden.', error);
    }
    if (!data) {
      return { ok: true, value: null };
    }
    const { players: playerRows, ...game } = data as GameRow;
    const players = await withNames(this.lobbyService, playerRows);
    if (!players.ok) return players;
    return {
      ok: true,
      value: {
        ...game,
        turn_seat: game.phase === 'hunter' ? game.hunter_seat : null,
        players: players.value,
      },
    };
  }

  subscribe(lobbyId: string, onChange: () => void): () => void {
    return watchTables(
      `werwolf-${lobbyId}`,
      [{ table: 'game_ticks', filter: `lobby_id=eq.${lobbyId}` }],
      onChange,
    );
  }

  // Werwolf: Opfer wählen; Seherin: Person prüfen
  night(gameId: string, seat: number): Promise<ActionResult> {
    return callRpc('werwolf_night', { p_game_id: gameId, p_seat: seat }, 'Auswahl fehlgeschlagen.');
  }

  witch(turn: TableTurn, heal: boolean, poison: number | null): Promise<ActionResult> {
    return callRpc(
      'werwolf_witch',
      { ...turnArgs(turn), p_heal: heal, p_poison: poison },
      'Hexe konnte nicht handeln.',
    );
  }

  // -1 = niemand
  vote(gameId: string, seat: number): Promise<ActionResult> {
    return callRpc(
      'werwolf_vote',
      { p_game_id: gameId, p_seat: seat },
      'Abstimmen fehlgeschlagen.',
    );
  }

  shoot(turn: TableTurn, seat: number): Promise<ActionResult> {
    return callRpc('werwolf_shoot', { ...turnArgs(turn), p_seat: seat }, 'Schuss fehlgeschlagen.');
  }

  skip(turn: TableTurn): Promise<ActionResult> {
    return callRpc('werwolf_skip', turnArgs(turn), 'Überspringen fehlgeschlagen.');
  }

  endGame(gameId: string): Promise<ActionResult> {
    return callRpc('werwolf_end_game', { p_game_id: gameId }, 'Spiel konnte nicht beendet werden.');
  }

  returnToLobby(lobbyId: string): Promise<ActionResult> {
    return callRpc(
      'werwolf_return_to_lobby',
      { p_lobby_id: lobbyId },
      'Zurück zur Warte-Lobby fehlgeschlagen.',
    );
  }
}
