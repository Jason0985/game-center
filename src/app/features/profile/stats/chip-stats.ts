import { Injectable } from '@angular/core';
import { supabase } from '../../../supabase.client';

// Eine Zeile aus chip_stats: alle abgerechneten Runden eines Spiels, ohne eigenen Einsatz
export interface ChipStatsRow {
  game_key: string;
  rounds: number;
  rounds_won: number;
  won: number;
  lost: number;
  // Höchster Gewinn bzw. Verlust in einer Runde, beide positiv
  best_round: number;
  worst_round: number;
  max_stake: number;
}

export interface ChipAccount {
  balance: number;
  peak: number;
  refills: number;
  gifts_sent: number;
  gifts_received: number;
}

export interface ChipStats extends Omit<ChipStatsRow, 'game_key'> {
  account: ChipAccount;
  net: number;
  winRate: number | null;
  perGame: (ChipStatsRow & { net: number })[];
}

export function computeChipStats(account: ChipAccount, rows: ChipStatsRow[]): ChipStats {
  const sum = (key: 'rounds' | 'rounds_won' | 'won' | 'lost'): number =>
    rows.reduce((total, row) => total + row[key], 0);
  const max = (key: 'best_round' | 'worst_round' | 'max_stake'): number =>
    Math.max(0, ...rows.map((row) => row[key]));
  const rounds = sum('rounds');
  return {
    account,
    rounds,
    rounds_won: sum('rounds_won'),
    won: sum('won'),
    lost: sum('lost'),
    net: sum('won') - sum('lost'),
    winRate: rounds ? sum('rounds_won') / rounds : null,
    best_round: max('best_round'),
    worst_round: max('worst_round'),
    max_stake: max('max_stake'),
    perGame: rows
      .map((row) => ({ ...row, net: row.won - row.lost }))
      .sort((a, b) => b.rounds - a.rounds),
  };
}

@Injectable({ providedIn: 'root' })
export class ChipStatsService {
  // null = noch nie um Chips gespielt oder Fehler (dann fehlt nur dieser Abschnitt)
  async get(userId: string): Promise<ChipStats | null> {
    const [account, rows] = await Promise.all([
      supabase
        .from('user_chips')
        .select('balance, peak, refills, gifts_sent, gifts_received, played_at')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('chip_stats')
        .select('game_key, rounds, rounds_won, won, lost, best_round, worst_round, max_stake')
        .eq('user_id', userId),
    ]);
    const error = account.error ?? rows.error;
    if (error) {
      console.error('Chip-Statistik konnte nicht geladen werden.', error);
      return null;
    }
    if (!account.data || (!account.data.played_at && !rows.data?.length)) return null;
    return computeChipStats(account.data, (rows.data ?? []) as ChipStatsRow[]);
  }
}
