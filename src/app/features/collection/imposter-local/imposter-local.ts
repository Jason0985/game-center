import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { supabase } from '../../../supabase.client';
import { FeedbackService } from '../../../services/feedback.service';
import { UserStateService } from '../../../services/user-state.service';
import { categoryLabel, IMPOSTER_CATEGORIES } from '../../multiplayer/imposter/imposter.model';
import {
  dealRound,
  imposterCount,
  LocalSettings,
  LocalState,
  LocalWord,
  LOCAL_MAX_PLAYERS,
  LOCAL_MIN_PLAYERS,
  LOCAL_NAME_MAX,
  parseWordList,
  rememberWord,
  restoreLocalState,
  accountStateOf,
  applyAccountState,
  LocalAccountState,
  turnOrder,
  settingsFromLobby,
} from './imposter-local.model';

const STATE_KEY = 'imposter-local';
const WORDS_KEY = 'imposter-local-words';

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Privater Modus o. Ä.: dann eben ohne Speichern
  }
}

// Imposter an einem Handy: Namen eintragen, Handy reihum weitergeben, jeder deckt seine Karte
// auf und verdeckt sie wieder, dann wird am Tisch gespielt und am Ende aufgelöst.
@Component({
  selector: 'app-imposter-local',
  imports: [MatIconModule, RouterLink],
  templateUrl: './imposter-local.html',
  styleUrls: ['../../multiplayer/social/_social-ui.scss', './imposter-local.scss'],
})
export class ImposterLocal {
  private readonly feedback = inject(FeedbackService);
  private readonly userState = inject(UserStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly categories = IMPOSTER_CATEGORIES;
  readonly categoryLabel = categoryLabel;
  readonly minPlayers = LOCAL_MIN_PLAYERS;
  readonly maxPlayers = LOCAL_MAX_PLAYERS;
  readonly nameMax = LOCAL_NAME_MAX;

  readonly state = signal<LocalState>(restoreLocalState(readJson(STATE_KEY)));
  readonly words = signal<LocalWord[]>(parseWordList(readJson(WORDS_KEY)));
  readonly wordsError = signal(false);
  readonly nameDraft = signal('');
  // Gerade aus einer Lobby gewechselt: kurzer Hinweis über der Spielerliste
  readonly fromLobby = signal(false);

  readonly players = computed(() => this.state().players);
  readonly settings = computed(() => this.state().settings);
  readonly phase = computed(() => this.state().phase);
  readonly round = computed(() => this.state().round);
  readonly effectiveImposters = computed(() =>
    imposterCount(this.players().length, this.settings().imposters),
  );
  readonly canStart = computed(
    () => this.players().length >= LOCAL_MIN_PLAYERS && this.words().length > 0,
  );
  readonly order = computed(() => {
    const round = this.round();
    return round ? turnOrder(this.players(), round.starter) : [];
  });
  readonly imposterNames = computed(() =>
    (this.round()?.imposters ?? []).map((index) => this.players()[index]),
  );

  // Für die Karte auf dem Weitergabe-Bildschirm
  readonly current = computed(() => {
    const phase = this.phase();
    const round = this.round();
    if (phase.kind !== 'pass' || !round) return null;
    return {
      name: this.players()[phase.index],
      imposter: round.imposters.includes(phase.index),
      next: phase.again ? null : (this.players()[phase.index + 1] ?? null),
    };
  });

  // Nur Spieler, Einstellungen und gespielte Wörter gehen ins Konto; ändert sich nur die
  // Runde, wird nichts hochgeladen
  private readonly accountState = computed(() => accountStateOf(this.state()), {
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b),
  });

  constructor() {
    effect(() => writeJson(STATE_KEY, this.state()));
    // Mit Konto: Spielerliste und Einstellungen auf allen Geräten
    this.userState.connect<LocalAccountState>(
      'imposter-local',
      () => (this.players().length ? this.accountState() : null),
      (value) => this.state.update((state) => applyAccountState(state, value)),
    );
    // Erster Lauf ist das Laden selbst: nicht gleich ins Konto schreiben
    let loaded = false;
    effect(() => {
      const account = this.accountState();
      if (loaded) this.userState.save('imposter-local', account);
      loaded = true;
    });
    void this.loadWords();
    this.takeLobbySettings();
  }

  // Aus einer Imposter-Lobby gewechselt: deren Einstellungen übernehmen, Adresse aufräumen
  private takeLobbySettings(): void {
    const change = settingsFromLobby(this.route.snapshot.queryParams, IMPOSTER_CATEGORIES);
    if (!change) return;
    // Neues Spiel: eine alte lokale Runde endet, die Spielerliste bleibt
    this.update((state) => ({
      ...state,
      round: null,
      phase: { kind: 'setup' },
      settings: { ...state.settings, ...change },
    }));
    this.fromLobby.set(true);
    void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  // Liste aus Supabase; gespeicherte Liste reicht, wenn das Netz fehlt
  private async loadWords(): Promise<void> {
    const { data, error } = await supabase.rpc('imposter_word_list');
    const words = error ? [] : parseWordList(data);
    if (words.length) {
      this.words.set(words);
      writeJson(WORDS_KEY, data);
    } else if (!this.words().length) {
      this.wordsError.set(true);
    }
  }

  retryWords(): void {
    this.wordsError.set(false);
    void this.loadWords();
  }

  private update(change: (state: LocalState) => LocalState): void {
    this.state.update(change);
  }

  addPlayer(): void {
    const name = this.nameDraft().trim().slice(0, LOCAL_NAME_MAX);
    if (!name || this.players().length >= LOCAL_MAX_PLAYERS) return;
    this.update((state) => ({ ...state, players: [...state.players, name] }));
    this.nameDraft.set('');
  }

  removePlayer(index: number): void {
    this.update((state) => ({
      ...state,
      players: state.players.filter((_, i) => i !== index),
    }));
  }

  movePlayer(index: number, step: -1 | 1): void {
    const target = index + step;
    this.update((state) => {
      if (target < 0 || target >= state.players.length) return state;
      const players = [...state.players];
      [players[index], players[target]] = [players[target], players[index]];
      return { ...state, players };
    });
  }

  setSettings(change: Partial<LocalSettings>): void {
    this.update((state) => ({ ...state, settings: { ...state.settings, ...change } }));
  }

  // Neue Runde mit denselben Spielern: Handy geht an den Ersten der Liste
  start(): void {
    const state = this.state();
    const round = dealRound(state.players.length, this.words(), state.settings, state.recent);
    if (!round) return;
    this.feedback.play('tap');
    this.state.set({
      ...state,
      round,
      recent: rememberWord(state.recent, round.word.word),
      phase: { kind: 'pass', index: 0, revealed: false, again: false },
    });
  }

  reveal(): void {
    this.feedback.play('tap');
    this.update((state) =>
      state.phase.kind === 'pass' ? { ...state, phase: { ...state.phase, revealed: true } } : state,
    );
  }

  // Karte verdecken und das Handy weitergeben (bzw. nach dem Letzten spielen)
  hideAndPass(): void {
    this.feedback.play('tap');
    this.update((state) => {
      const phase = state.phase;
      if (phase.kind !== 'pass') return state;
      if (phase.again || phase.index + 1 >= state.players.length) {
        return { ...state, phase: { kind: 'play' } };
      }
      return {
        ...state,
        phase: { kind: 'pass', index: phase.index + 1, revealed: false, again: false },
      };
    });
  }

  // Wer sein Wort vergessen hat, darf nochmal schauen
  lookAgain(index: number): void {
    this.update((state) => ({
      ...state,
      phase: { kind: 'pass', index, revealed: false, again: true },
    }));
  }

  resolve(): void {
    this.feedback.play('win');
    this.update((state) => ({ ...state, phase: { kind: 'reveal' } }));
  }

  editPlayers(): void {
    this.update((state) => ({ ...state, round: null, phase: { kind: 'setup' } }));
  }
}
