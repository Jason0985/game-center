import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../../services/session.service';
import { computeStats, GameResult, GameResultsService, resultGameName } from './game-stats';
import { ChipStats, ChipStatsService } from './chip-stats';
import { gameOf } from '../../multiplayer/lobby.model';
import { cardCount } from '../../multiplayer/table/table.model';
import { formatDelta, formatMoney } from '../../multiplayer/blackjack/blackjack.model';
import { bullsLabel } from '../../multiplayer/nimm6/nimm6.model';
import { SkeletonRows } from '../../../ui/skeleton-rows';

const percentFormat = new Intl.NumberFormat('de-DE', { style: 'percent' });
const decimalFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
const shortFormat = new Intl.NumberFormat('de-DE', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const dayFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' });
const timeFormat = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' });

@Component({
  selector: 'app-stats',
  imports: [MatIconModule, NgTemplateOutlet, RouterLink, SkeletonRows],
  templateUrl: './stats.html',
  styleUrl: './stats.scss',
})
export class Stats {
  readonly session = inject(SessionService);
  private readonly resultsService = inject(GameResultsService);
  private readonly chipService = inject(ChipStatsService);
  private readonly results = signal<GameResult[] | null>(null);
  readonly loading = signal(true);
  readonly stats = computed(() => computeStats(this.results() ?? []));
  // null = noch nie um Chips gespielt (oder nicht geladen)
  readonly chips = signal<ChipStats | null>(null);
  readonly gameName = resultGameName;
  readonly gameInfo = gameOf;
  readonly money = formatMoney;
  readonly skeletonStats = [
    ['Spiele', 'Siege', 'Siegquote'],
    ['Spieleabende', 'Top-3-Quote', 'Ø Platz'],
  ];

  constructor() {
    effect(() => {
      const userId = this.session.user()?.id;
      if (!userId) return;
      void Promise.all([this.resultsService.getResults(userId), this.chipService.get(userId)]).then(
        ([results, chips]) => {
          if (this.session.user()?.id !== userId) return;
          this.results.set(results);
          this.chips.set(chips);
          this.loading.set(false);
        },
      );
    });
  }

  // Ab einer Million kurz ("1,3 Mio."), damit drei Werte nebeneinander passen
  short(value: number): string {
    return Math.abs(value) >= 1_000_000 ? shortFormat.format(value) : formatMoney(value);
  }

  signed(value: number): string {
    return Math.abs(value) >= 1_000_000
      ? `${value > 0 ? '+' : '−'}${shortFormat.format(Math.abs(value))}`
      : formatDelta(value);
  }

  percent(value: number | null): string {
    return value === null ? '–' : percentFormat.format(value);
  }

  decimal(value: number | null): string {
    return value === null ? '–' : decimalFormat.format(value);
  }

  day(value: Date | string): string {
    return dayFormat.format(new Date(value));
  }

  // "heute, 21:04", "gestern, 22:10" oder "3. Okt. 2026"
  when(value: string): string {
    const date = new Date(value);
    const days = Math.round(
      (new Date().setHours(0, 0, 0, 0) - new Date(value).setHours(0, 0, 0, 0)) / 86_400_000,
    );
    if (days === 0) return `heute, ${timeFormat.format(date)}`;
    if (days === 1) return `gestern, ${timeFormat.format(date)}`;
    return dayFormat.format(date);
  }

  icon(result: GameResult): string {
    return gameOf(result.game_key)?.icon ?? 'casino';
  }

  placementLabel(result: GameResult): string {
    return result.won ? 'Sieg' : `${result.placement}. Platz von ${result.player_count}`;
  }

  scoreLabel(result: GameResult): string | null {
    if (result.score === null || result.game_key === 'skip-bo') return null;
    // Uno: keine Punkte; ein Sieg ist ein Sieg, sonst die Karten, die noch übrig waren
    if (result.game_key === 'uno') return result.won ? null : `${cardCount(result.score)} übrig`;
    // Blackjack: Guthaben am Ende
    if (result.game_key === 'blackjack') return `Guthaben ${formatMoney(result.score)}`;
    // Nimm 6: Hornochsen am Ende (weniger ist besser)
    if (result.game_key === 'nimm-6') return bullsLabel(result.score);
    // Mensch ärgere dich nicht: Figuren im Ziel
    if (result.game_key === 'mensch') return `${result.score}/4 im Ziel`;
    // Werwölfe: überlebt oder nicht
    if (result.game_key === 'werwolf') return result.score ? 'überlebt' : 'gestorben';
    return `${result.score} P.`;
  }
}
