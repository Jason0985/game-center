import { inject, Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';
import { ActionResult } from '../../../services/supabase-errors';
import { LobbyResult, lobbyFailure, MultiplayerLobbyService } from '../multiplayer-lobby.service';
import { watchTables } from '../realtime-watch';
import { callRpc, TableTurn, turnArgs, withNames } from '../table/table-data';
import { activeSeatOf, DurakCard, DurakGame, DurakPlayer } from './durak.model';

// Genau die Felder von DurakGame; die eigene Hand kommt per RLS nur für mich mit
const GAME_COLUMNS =
  'id, status, seat_count, round_no, trump_card, trump_suit, talon_count, discard_count,' +
  ' attacker_seat, defender_seat, table_cards, transfer, bout_limit, taking, passed, durak_seat,' +
  ' turn_no,' +
  ' last_events, round_log, waiting_since,' +
  ' durak_players(user_id, seat, state, hand_count, out_rank),' +
  ' durak_hands(cards)';

type GameRow = Omit<DurakGame, 'players' | 'hand' | 'turn_seat'> & {
  durak_players: Omit<DurakPlayer, 'name'>[];
  durak_hands: { cards: DurakCard[] }[];
};

// Züge beziehen sich auf den Angriff (turn_no), den man gesehen hat: mehrere dürfen
// gleichzeitig zulegen, ein veralteter Zug wird ignoriert
const boutArgs = (game: Pick<DurakGame, 'id' | 'turn_no'>) => ({
  p_game_id: game.id,
  p_bout: game.turn_no,
});

// Alle Züge laufen über RPCs; die Regeln prüft ausschließlich die Datenbank
@Injectable({ providedIn: 'root' })
export class DurakService {
  private readonly lobbyService = inject(MultiplayerLobbyService);

  // value null = zur Lobby gibt es (noch) kein Spiel
  async load(lobbyId: string): Promise<LobbyResult<DurakGame | null>> {
    const { data, error } = await supabase
      .from('durak_games')
      .select(GAME_COLUMNS)
      .eq('lobby_id', lobbyId)
      .order('seat', { referencedTable: 'durak_players' })
      .maybeSingle();

    if (error) {
      return lobbyFailure('Spiel konnte nicht geladen werden.', error);
    }
    if (!data) {
      return { ok: true, value: null };
    }

    const { durak_players: playerRows, durak_hands: hands, ...game } = data as unknown as GameRow;
    const players = await withNames(this.lobbyService, playerRows);
    return players.ok
      ? {
          ok: true,
          value: {
            ...game,
            table_cards: game.table_cards ?? [],
            passed: game.passed ?? [],
            players: players.value,
            hand: hands[0]?.cards ?? [],
            turn_seat: activeSeatOf(game),
          },
        }
      : players;
  }

  // Eine Aktion = ein Tick in game_ticks
  subscribe(lobbyId: string, onChange: () => void): () => void {
    return watchTables(
      `durak-${lobbyId}`,
      [{ table: 'game_ticks', filter: `lobby_id=eq.${lobbyId}` }],
      onChange,
    );
  }

  // Angreifen bzw. zulegen
  attack(game: DurakGame, card: DurakCard): Promise<ActionResult> {
    return callRpc(
      'durak_attack',
      { ...boutArgs(game), p_card: card },
      'Karte konnte nicht gelegt werden.',
    );
  }

  // Karte auf die Angriffskarte Nummer index (ab 0)
  defend(game: DurakGame, index: number, card: DurakCard): Promise<ActionResult> {
    return callRpc(
      'durak_defend',
      { ...boutArgs(game), p_index: index, p_card: card },
      'Karte konnte nicht geschlagen werden.',
    );
  }

  // Schieben: Karte vom Wert der Angriffskarten dazulegen, der Nächste verteidigt
  transfer(game: DurakGame, card: DurakCard): Promise<ActionResult> {
    return callRpc(
      'durak_transfer',
      { ...boutArgs(game), p_card: card },
      'Schieben fehlgeschlagen.',
    );
  }

  take(game: DurakGame): Promise<ActionResult> {
    return callRpc('durak_take', boutArgs(game), 'Aufnehmen fehlgeschlagen.');
  }

  pass(game: DurakGame): Promise<ActionResult> {
    return callRpc('durak_pass', boutArgs(game), '„Fertig“ fehlgeschlagen.');
  }

  // Nur die Situation, die der Host gesehen hat, und erst nach der Wartezeit
  skip(turn: TableTurn): Promise<ActionResult> {
    return callRpc('durak_skip', turnArgs(turn), 'Überspringen fehlgeschlagen.');
  }

  endGame(gameId: string): Promise<ActionResult> {
    return callRpc('durak_end_game', { p_game_id: gameId }, 'Spiel konnte nicht beendet werden.');
  }

  // roundNo: die Runde, die der Host gesehen hat (Doppeltipp tut nichts)
  nextRound(gameId: string, roundNo: number): Promise<ActionResult> {
    return callRpc(
      'durak_next_round',
      { p_game_id: gameId, p_round_no: roundNo },
      'Nächste Runde konnte nicht starten.',
    );
  }

  returnToLobby(lobbyId: string): Promise<ActionResult> {
    return callRpc(
      'durak_return_to_lobby',
      { p_lobby_id: lobbyId },
      'Zurück zur Warte-Lobby fehlgeschlagen.',
    );
  }
}
