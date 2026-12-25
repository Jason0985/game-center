import { inject, Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult, lobbyFailure, MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { watchTables } from '../realtime-watch';
import { callRpc, withNames } from '../table/table-data';
import { RouletteBets, RouletteGame, RoulettePlayer } from './roulette.model';

// Genau die Felder von RouletteGame
const GAME_COLUMNS =
  'id, status, seat_count, round_no, last_number, history, last_events, round_log, turn_seat,' +
  ' waiting_since,' +
  ' roulette_players(user_id, seat, state, balance, start_balance, refilled, refill_at, ready, bets,' +
  ' last_bets, last_stake, last_payout)';

type GameRow = Omit<RouletteGame, 'players'> & {
  roulette_players: Omit<RoulettePlayer, 'name'>[];
};

// Alle Züge laufen über RPCs; die Regeln prüft ausschließlich die Datenbank
@Injectable({ providedIn: 'root' })
export class RouletteService {
  private readonly lobbyService = inject(MultiplayerLobbyService);

  async load(lobbyId: string): Promise<LobbyResult<RouletteGame | null>> {
    const { data, error } = await supabase
      .from('roulette_games')
      .select(GAME_COLUMNS)
      .eq('lobby_id', lobbyId)
      .order('seat', { referencedTable: 'roulette_players' })
      .maybeSingle();
    if (error) return lobbyFailure('Spiel konnte nicht geladen werden.', error);
    if (!data) return { ok: true, value: null };
    const { roulette_players: rows, ...game } = data as unknown as GameRow;
    const players = await withNames(this.lobbyService, rows);
    return players.ok ? { ok: true, value: { ...game, players: players.value } } : players;
  }

  subscribe(lobbyId: string, onChange: () => void): () => void {
    return watchTables(
      `roulette-${lobbyId}`,
      [{ table: 'game_ticks', filter: `lobby_id=eq.${lobbyId}` }],
      onChange,
    );
  }

  // Einsätze abgeben und bereit sein; roundNo: die Runde, die der Spieler gesehen hat
  ready(game: RouletteGame, bets: RouletteBets): Promise<ActionResult> {
    return callRpc(
      'roulette_ready',
      { p_game_id: game.id, p_round_no: game.round_no, p_bets: bets },
      'Einsätze konnten nicht gesetzt werden.',
    );
  }

  unready(game: RouletteGame): Promise<ActionResult> {
    return callRpc(
      'roulette_unready',
      { p_game_id: game.id, p_round_no: game.round_no },
      'Ändern fehlgeschlagen.',
    );
  }

  // Keine Zugzeiten: Überspringen gibt es nicht
  skip(): Promise<ActionResult> {
    return Promise.resolve({ ok: true });
  }

  endGame(gameId: string): Promise<ActionResult> {
    return callRpc(
      'roulette_end_game',
      { p_game_id: gameId },
      'Spiel konnte nicht beendet werden.',
    );
  }

  returnToLobby(lobbyId: string): Promise<ActionResult> {
    return callRpc(
      'roulette_return_to_lobby',
      { p_lobby_id: lobbyId },
      'Zurück zur Warte-Lobby fehlgeschlagen.',
    );
  }
}
