import { Component, computed, inject, linkedSignal, Signal, signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIconModule } from '@angular/material/icon';
import { AppErrorService } from '../../../services/app-error.service';
import { MultiplayerLobbyService } from '../multiplayer-lobby.service';
import {
  flip7TargetOf,
  GAME_KINDS,
  gameOf,
  GAMES,
  imposterSettingsOf,
  LobbyDetail,
  LobbyGameSettings,
  playerMismatch,
  rulesOf,
  skyjoSettingsOf,
  unoRulesOf,
  werwolfSettingsOf,
} from '../lobby.model';
import { IMPOSTER_CATEGORIES, ImpSettings } from '../imposter/imposter.model';
import { WERWOLF_WOLF_OPTIONS, WwSettings } from '../werwolf/werwolf.model';
import { FLIP7_TARGET_OPTIONS } from '../flip7/flip7.model';
import { UNO_HOUSE_RULES, UnoSettings } from '../uno/uno.model';
import { SKIPBO_STOCK_DEFAULT, SKIPBO_STOCK_MAX, SKIPBO_STOCK_MIN } from '../skipbo/skipbo.model';
import { SKYJO_END_OPTIONS, SKYJO_HOUSE_RULES, SkyjoSettings } from '../skyjo/skyjo.model';

// Signale statt fester Werte: Die Lobby lädt weiter, während das Sheet offen ist
export interface LobbyGameSheetData {
  lobbyId: string;
  lobby: Signal<LobbyDetail | null>;
  busy: Signal<boolean>;
  // Gespeichert: die Lobby lädt neu
  changed: () => void;
  // Zuletzt gespielte Spiele, neueste zuerst
  recent?: Signal<readonly string[]>;
  // game: Spiel wählen (Standard); settings: nur die Einstellungen des gewählten Spiels
  mode?: 'game' | 'settings';
  // Imposter mit einem Handy: Lobby verlassen und in die lokale Version wechseln
  playLocal?: (settings: ImpSettings) => void;
}

// Für den Host, als Bottom-Sheet: „Spiel wählen“ (Symbole nach Art, ein Tipp erklärt das Spiel unten,
// erst „… spielen“ wählt es) bzw. „Einstellungen“ des gewählten Spiels (mit den Kurzregeln, die davon abhängen)
@Component({
  selector: 'app-lobby-game-sheet',
  imports: [MatIconModule],
  templateUrl: './lobby-game-sheet.html',
  styleUrl: './lobby-game-sheet.scss',
})
export class LobbyGameSheet {
  private readonly lobbyService = inject(MultiplayerLobbyService);
  private readonly appErrors = inject(AppErrorService);
  private readonly data = inject<LobbyGameSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);
  readonly settingsMode = this.data.mode === 'settings';

  readonly targetOptions = FLIP7_TARGET_OPTIONS;
  readonly houseRules = UNO_HOUSE_RULES;
  readonly stockMin = SKIPBO_STOCK_MIN;
  readonly stockMax = SKIPBO_STOCK_MAX;
  readonly skyjoEndOptions = SKYJO_END_OPTIONS;
  readonly skyjoRules = SKYJO_HOUSE_RULES;
  readonly imposterCategories = IMPOSTER_CATEGORIES;
  readonly imposterSwitches = [
    { key: 'hints', label: 'Tipp für den Imposter (Kategorie + Hilfswort)' },
    { key: 'showCategory', label: 'Kategorie für alle anzeigen' },
  ] as const;
  readonly wolfOptions = WERWOLF_WOLF_OPTIONS;
  readonly werwolfRoles = [
    { key: 'seer', label: 'Seherin' },
    { key: 'witch', label: 'Hexe' },
    { key: 'hunter', label: 'Jäger' },
  ] as const;
  readonly saving = signal(false);
  // Imposter: jeder am eigenen Handy (Lobby) oder ein Handy für alle (lokal)
  readonly imposterLocal = signal(false);
  readonly canPlayLocal = !!this.data.playLocal;
  readonly locked = computed(() => this.data.busy() || this.saving());

  private readonly settings = computed(() => this.data.lobby()?.game_settings ?? null);
  // Auswahl sofort anzeigen, bei Fehler zurücksetzen
  readonly gameKey = linkedSignal(() => this.data.lobby()?.game_key ?? null);
  readonly game = computed(() => gameOf(this.gameKey()));
  readonly target = linkedSignal(() => flip7TargetOf(this.settings()));
  readonly unoRules = linkedSignal(() => unoRulesOf(this.settings()));
  // null = Standard (30, ab 5 Spielern 20)
  readonly stockSize = linkedSignal<number | null>(() => this.settings()?.stockSize ?? null);
  // Wert beim Ziehen des Reglers, gespeichert wird erst beim Loslassen
  readonly stockDraft = linkedSignal(() => this.stockSize() ?? SKIPBO_STOCK_DEFAULT);
  readonly skyjo = linkedSignal(() => skyjoSettingsOf(this.settings()));
  readonly imposter = linkedSignal(() => imposterSettingsOf(this.settings()));
  readonly werwolf = linkedSignal(() => werwolfSettingsOf(this.settings()));
  // Durak: Schieben erlaubt
  readonly durakTransfer = linkedSignal(() => !!this.settings()?.transfer);
  readonly rules = computed(() =>
    rulesOf(
      this.gameKey(),
      this.gameKey() === 'skyjo'
        ? this.skyjo()
        : this.gameKey() === 'durak'
          ? { transfer: this.durakTransfer() }
          : this.unoRules(),
    ),
  );

  // Spielauswahl: Suche über alles, sonst nach Reiter
  readonly query = signal('');
  readonly tab = signal<string>('alle');
  private readonly recent = computed(() =>
    (this.data.recent?.() ?? []).map(gameOf).filter((game) => game !== null),
  );
  readonly tabs = computed(() => [
    { key: 'alle', label: 'Alle' },
    ...(this.recent().length ? [{ key: 'zuletzt', label: 'Zuletzt' }] : []),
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
      { key: 'zuletzt', label: 'Zuletzt gespielt', games: this.recent() },
      ...GAME_KINDS.map((kind) => ({
        ...kind,
        games: GAMES.filter((game) => game.kind === kind.key),
      })),
    ].filter((section) => section.games.length && (tab === 'alle' || tab === section.key));
  });

  // Angetipptes Spiel, unten erklärt; noch nicht gewählt
  readonly pickedKey = signal<string | null>(null);
  readonly rulesOpen = signal(false);
  readonly picked = computed(() => {
    const game = gameOf(this.pickedKey());
    if (!game) return null;
    return {
      ...game,
      current: game.key === this.gameKey(),
      mismatch: this.mismatch(game),
      rules: game.key === this.gameKey() ? this.rules() : rulesOf(game.key, null),
    };
  });

  mismatch(game: (typeof GAMES)[number]): string | null {
    return playerMismatch(game, this.data.lobby()?.members?.length ?? 0);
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

  // Erst hier wird das Spiel wirklich gewählt; bei einem Fehler bleibt das Sheet offen
  async play(gameKey: string): Promise<void> {
    if (gameKey === this.gameKey() || (await this.save(gameKey, {}))) this.sheet.dismiss();
  }

  async selectTarget(target: number | null): Promise<void> {
    if (target !== this.target()) await this.save('flip-7', { target });
  }

  async selectStockSize(stockSize: number): Promise<void> {
    if (stockSize !== this.stockSize()) await this.save('skip-bo', { stockSize });
  }

  async selectSkyjoEnd(endScore: number): Promise<void> {
    if (endScore !== this.skyjo().endScore) {
      await this.save('skyjo', { skyjo: { ...this.skyjo(), endScore } });
    }
  }

  async toggleSkyjoRule(key: 'clearColumns' | 'doubleEnder'): Promise<void> {
    await this.save('skyjo', { skyjo: { ...this.skyjo(), [key]: !this.skyjo()[key] } });
  }

  async setImposter(change: Partial<ImpSettings>): Promise<void> {
    await this.save('imposter', { imposter: { ...this.imposter(), ...change } });
  }

  playLocal(): void {
    const settings = this.imposter();
    this.sheet.dismiss();
    this.data.playLocal?.(settings);
  }

  async toggleImposter(key: 'hints' | 'showCategory'): Promise<void> {
    await this.setImposter({ [key]: !this.imposter()[key] });
  }

  async toggleWerwolfRole(key: 'seer' | 'witch' | 'hunter'): Promise<void> {
    await this.setWerwolf({ [key]: !this.werwolf()[key] });
  }

  async setWerwolf(change: Partial<WwSettings>): Promise<void> {
    await this.save('werwolf', { werwolf: { ...this.werwolf(), ...change } });
  }

  async toggleDurakTransfer(): Promise<void> {
    await this.save('durak', { durakTransfer: !this.durakTransfer() });
  }

  async toggleHouseRule(key: keyof UnoSettings): Promise<void> {
    await this.save('uno', { unoRules: { ...this.unoRules(), [key]: !this.unoRules()[key] } });
  }

  // Flip 7 speichert das Punkteziel, Uno die Hausregeln, Skip-Bo die Stapelgröße, Blackjack
  // das Startgeld, Skyjo Spielende und Regeln, sonst nichts
  private async save(
    gameKey: string,
    change: {
      target?: number | null;
      unoRules?: UnoSettings;
      stockSize?: number;
      skyjo?: SkyjoSettings;
      imposter?: ImpSettings;
      werwolf?: WwSettings;
      durakTransfer?: boolean;
    },
  ): Promise<boolean> {
    if (this.locked()) return false;

    const previous = {
      gameKey: this.gameKey(),
      target: this.target(),
      unoRules: this.unoRules(),
      stockSize: this.stockSize(),
      skyjo: this.skyjo(),
      imposter: this.imposter(),
      werwolf: this.werwolf(),
      durakTransfer: this.durakTransfer(),
    };
    const switching = gameKey !== previous.gameKey;
    this.gameKey.set(gameKey);
    if (change.target !== undefined) this.target.set(change.target);
    if (change.unoRules) this.unoRules.set(change.unoRules);
    if (change.stockSize !== undefined) this.stockSize.set(change.stockSize);
    if (change.skyjo) this.skyjo.set(change.skyjo);
    if (change.imposter) this.imposter.set(change.imposter);
    if (change.werwolf) this.werwolf.set(change.werwolf);
    if (change.durakTransfer !== undefined) this.durakTransfer.set(change.durakTransfer);
    this.saving.set(true);
    const result = await this.lobbyService.setGame(
      this.data.lobbyId,
      gameKey,
      this.settingsFor(gameKey, switching),
    );
    this.saving.set(false);

    if (!result.ok) {
      this.gameKey.set(previous.gameKey);
      this.target.set(previous.target);
      this.unoRules.set(previous.unoRules);
      this.stockSize.set(previous.stockSize);
      this.stockDraft.set(previous.stockSize ?? SKIPBO_STOCK_DEFAULT);
      this.skyjo.set(previous.skyjo);
      this.imposter.set(previous.imposter);
      this.werwolf.set(previous.werwolf);
      this.durakTransfer.set(previous.durakTransfer);
      this.appErrors.report(result.message, { title: 'Lobby' });
    }
    this.data.changed();
    return result.ok;
  }

  // Beim Wechsel zu Skip-Bo, Blackjack bzw. Skyjo gilt der Standard-Stapel, das
  // Standard-Startgeld bzw. 100 Punkte mit beiden Regeln
  private settingsFor(gameKey: string, switching: boolean): LobbyGameSettings {
    if (gameKey === 'flip-7') return { targetScore: this.target() };
    if (gameKey === 'uno') return { ...this.unoRules() };
    if (gameKey === 'skyjo' && !switching) return { ...this.skyjo() };
    if (gameKey === 'imposter' && !switching) return { ...this.imposter() };
    if (gameKey === 'werwolf' && !switching) return { ...this.werwolf() };
    if (gameKey === 'durak' && !switching) return { transfer: this.durakTransfer() };
    const stockSize = this.stockSize();
    if (gameKey === 'skip-bo' && !switching && stockSize !== null) return { stockSize };
    return {};
  }
}
