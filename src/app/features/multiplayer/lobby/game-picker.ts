import { Component, computed, input, output, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GAME_KINDS, gameOf, GAMES, playerMismatch, rulesOf } from '../lobby.model';

// Spielauswahl in den Lobby-Sheets: Symbole nach Art, ein Tipp erklärt das Spiel unten, erst der
// Knopf dort wählt es (Host) bzw. schlägt es vor (Mitspieler)
@Component({
  selector: 'app-game-picker',
  imports: [MatIconModule],
  templateUrl: './game-picker.html',
  styleUrl: './game-picker.scss',
})
export class GamePicker {
  // Gerade gewähltes Spiel der Lobby und seine Regeln (mit Hausregeln)
  readonly current = input.required<string | null>();
  readonly currentRules = input<readonly string[]>([]);
  readonly players = input(0);
  // Zuletzt gespielte Spiele, neueste zuerst
  readonly recent = input<readonly string[]>([]);
  readonly disabled = input(false);
  readonly suggest = input(false);
  readonly choose = output<{ key: string; name: string }>();

  // Spielauswahl: Suche über alles, sonst nach Reiter
  readonly query = signal('');
  readonly tab = signal<string>('alle');
  private readonly recentGames = computed(() =>
    this.recent()
      .map(gameOf)
      .filter((game) => game !== null),
  );
  readonly tabs = computed(() => [
    { key: 'alle', label: 'Alle' },
    ...(this.recentGames().length ? [{ key: 'zuletzt', label: 'Zuletzt' }] : []),
    ...GAME_KINDS,
  ]);
  readonly sections = computed(() => {
    const query = this.query().trim().toLowerCase();
    if (query) {
      const games = GAMES.filter((game) => game.name.toLowerCase().includes(query));
      return games.length ? [{ key: 'suche', label: 'Gefunden', games }] : [];
    }
    const tab = this.tab();
    return [
      { key: 'zuletzt', label: 'Zuletzt gespielt', games: this.recentGames() },
      ...GAME_KINDS.map((kind) => ({
        ...kind,
        games: GAMES.filter((game) => game.kind === kind.key),
      })),
    ].filter(
      (section) =>
        section.games.length &&
        (tab === section.key || (tab === 'alle' && section.key !== 'zuletzt')),
    );
  });

  // Angetipptes Spiel, unten erklärt; noch nicht gewählt
  readonly pickedKey = signal<string | null>(null);
  readonly rulesOpen = signal(false);
  readonly picked = computed(() => {
    const game = gameOf(this.pickedKey());
    if (!game) return null;
    return {
      ...game,
      current: game.key === this.current(),
      mismatch: this.mismatch(game),
      rules: game.key === this.current() ? this.currentRules() : rulesOf(game.key, null),
    };
  });

  mismatch(game: (typeof GAMES)[number]): string | null {
    return playerMismatch(game, this.players());
  }

  pick(gameKey: string): void {
    if (gameKey !== this.pickedKey()) this.rulesOpen.set(false);
    this.pickedKey.set(gameKey);
  }

  search(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.pickedKey.set(null);
  }

  selectTab(tab: string, event: Event): void {
    this.tab.set(tab);
    this.query.set('');
    this.pickedKey.set(null);
    (event.currentTarget as HTMLElement).scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }
}
