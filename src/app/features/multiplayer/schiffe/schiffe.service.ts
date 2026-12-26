import { inject, Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult, lobbyFailure, MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { watchTables } from '../realtime-watch';
import { callRpc, TableTurn, turnArgs, withNames } from '../table/table-data';
import { Ship, SvGame, SvPlayer } from './schiffe.model';

// Genau die Felder von SvGame
const GAME_COLUMNS =
  'id, status, phase, seat_count, turn_seat, last_shot, shot_seq, winner_seat, waiting_since,' +
  ' schiffe_players(user_id, seat, state, ready, shots, hits, sunk),' +
  ' schiffe_fleets(user_id, ships)';

type GameRow = Omit<SvGame, 'players' | 'fleets'> & {
  schiffe_players: Omit<SvPlayer, 'name'>[];
  schiffe_fleets: SvGame['fleets'];
};

// Alle Züge laufen über RPCs; die Regeln prüft ausschließlich die Datenbank
@Injectable({ providedIn: 'root' })
export class SchiffeService {
  private readonly lobbyService = inject(MultiplayerLobbyService);

  // value null = zur Lobby gibt es (noch) kein Spiel
  async load(lobbyId: string): Promise<LobbyResult<SvGame | null>> {
    const { data, error } = await supabase
      .from('schiffe_games')
      .select(GAME_COLUMNS)
      .eq('lobby_id', lobbyId)
      .order('seat', { referencedTable: 'schiffe_players' })
      .maybeSingle();

    if (error) {
      return lobbyFailure('Spiel konnte nicht geladen werden.', error);
    }
    if (!data) {
      return { ok: true, value: null };
    }

    const {
      schiffe_players: playerRows,
      schiffe_fleets: fleets,
      ...game
    } = data as unknown as GameRow;
    const players = await withNames(this.lobbyService, playerRows);
    return players.ok ? { ok: true, value: { ...game, fleets, players: players.value } } : players;
  }

  // Eine Aktion = ein Tick in game_ticks
  subscribe(lobbyId: string, onChange: () => void): () => void {
    return watchTables(
      `schiffe-${lobbyId}`,
      [{ table: 'game_ticks', filter: `lobby_id=eq.${lobbyId}` }],
      onChange,
    );
  }

  // Aufstellung bestätigen (Schiffe in der Reihenfolge von SHIP_LENGTHS)
  place(gameId: string, fleet: readonly Ship[]): Promise<ActionResult> {
    return callRpc(
      'schiffe_place',
      {
        p_game_id: gameId,
        p_starts: fleet.map((ship) => ship.start),
        p_vertical: fleet.map((ship) => ship.vertical),
      },
      'Aufstellen fehlgeschlagen.',
    );
  }

  shoot(turn: TableTurn, cell: number): Promise<ActionResult> {
    return callRpc('schiffe_shoot', { ...turnArgs(turn), p_cell: cell }, 'Schuss fehlgeschlagen.');
  }

  // Host: nach Wartezeit stellt der Tisch auf bzw. schießt
  skip(turn: TableTurn): Promise<ActionResult> {
    return callRpc('schiffe_skip', turnArgs(turn), 'Überspringen fehlgeschlagen.');
  }

  endGame(gameId: string): Promise<ActionResult> {
    return callRpc('schiffe_end_game', { p_game_id: gameId }, 'Spiel konnte nicht beendet werden.');
  }

  returnToLobby(lobbyId: string): Promise<ActionResult> {
    return callRpc(
      'schiffe_return_to_lobby',
      { p_lobby_id: lobbyId },
      'Zurück zur Warte-Lobby fehlgeschlagen.',
    );
  }
}
