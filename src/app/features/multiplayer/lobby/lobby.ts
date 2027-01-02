import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
  ViewContainerRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SessionService } from '../../../services/session.service';
import { HeaderChatService } from '../../../services/header-chat.service';
import { NotificationsService } from '../../../services/notifications.service';
import { ToastService } from '../../../services/toast.service';
import { AppErrorService } from '../../../services/app-error.service';
import { ActionResult } from '../../../services/supabase-errors';
import { ConfirmationDialog, ConfirmationDialogData } from '../../../confirmation-dialog';
import { NotificationItem } from '../../notifications/notification.model';
import { LobbyRequests } from '../lobby-requests';
import { LobbySwitch } from '../lobby-switch';
import { MultiplayerLobbyService } from '../multiplayer-lobby.service';
import {
  canStartLobby,
  eveningWinners,
  gameOf,
  LOBBY_MAX_MEMBERS,
  LobbyDetail,
  LobbyMember,
  rulesOf,
  hasGameSettings,
  isChipGame,
  imposterSettingsOf,
  settingsLabel,
  startBlocker,
} from '../lobby.model';
import { formatMoney } from '../blackjack/blackjack.model';
import { ImpSettings } from '../imposter/imposter.model';
import { BOT_LEVELS, BotLevel, botLevelLabel } from '../bots/bots';
import { injectBotDriver } from '../bots/bot-driver';
import { RulesDialog, RulesDialogData } from '../table/rules-dialog';
import { LobbyInviteSheet, LobbyInviteSheetData } from './lobby-invite-sheet';
import { LobbyGameSheet, LobbyGameSheetData } from './lobby-game-sheet';
import { LobbyChatSheet, LobbyChatSheetData } from './lobby-chat-sheet';
import { LobbyChatStore } from './lobby-chat.store';
import { GameReactions } from '../table/game-reactions';
import { LobbySuggestSheet, LobbySuggestSheetData } from './lobby-suggest-sheet';
import { Flip7GameView } from '../flip7/flip7-game';
import { SkipboGameView } from '../skipbo/skipbo-game';
import { UnoGameView } from '../uno/uno-game';
import { BlackjackGameView } from '../blackjack/blackjack-game';
import { Nimm6GameView } from '../nimm6/nimm6-game';
import { SkyjoGameView } from '../skyjo/skyjo-game';
import { KniffelGameView } from '../kniffel/kniffel-game';
import { SchiffeGameView } from '../schiffe/schiffe-game';
import { MenschGameView } from '../mensch/mensch-game';
import { ImposterGameView } from '../imposter/imposter-game';
import { WerwolfGameView } from '../werwolf/werwolf-game';
import { GameLoadError } from './game-load-error';
import { DurakGameView } from '../durak/durak-game';
import { RouletteGameView } from '../roulette/roulette-game';
import { openChipRanking } from '../table/chip-ranking';
import { openChipShare } from '../table/chip-share';
import { CHIP_MIN, injectChipRefill, refillClock } from '../table/chip-refill';
import { supabase } from '../../../supabase.client';

import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { PlayerCardTrigger } from '../table/player-card';

@Component({
  selector: 'app-lobby',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    RouterLink,
    Flip7GameView,
    SkipboGameView,
    UnoGameView,
    BlackjackGameView,
    Nimm6GameView,
    SkyjoGameView,
    KniffelGameView,
    MenschGameView,
    SchiffeGameView,
    ImposterGameView,
    WerwolfGameView,
    DurakGameView,
    RouletteGameView,
    InitialsPipe,
    AvatarColorPipe,
    PlayerCardTrigger,
    GameLoadError,
  ],
  // Chat gilt für Warte-Lobby und Spieltisch (Chat-Sheet im Spiel), Reaktionen fürs Spiel
  providers: [LobbyChatStore, GameReactions],
  templateUrl: './lobby.html',
  styleUrl: './lobby.scss',
})
export class Lobby {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly lobbyService = inject(MultiplayerLobbyService);
  private readonly lobbySwitch = inject(LobbySwitch);
  private readonly toastService = inject(ToastService);
  private readonly appErrors = inject(AppErrorService);
  private readonly session = inject(SessionService);
  private readonly viewContainer = inject(ViewContainerRef);
  readonly chat = inject(LobbyChatStore);
  private readonly headerChat = inject(HeaderChatService);
  private readonly reactions = inject(GameReactions);

  readonly lobbyId = this.route.snapshot.paramMap.get('lobbyId') ?? '';
  readonly maxMembers = LOBBY_MAX_MEMBERS;
  readonly lobby = signal<LobbyDetail | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);

  // Nur die ID: Beim Token-Refresh kommt ein neues User-Objekt, das soll nicht neu abonnieren.
  // authUser, weil auch Gäste (Beitritt per Code ohne Konto) in Lobbys sind
  readonly userId = computed(() => this.session.authUser()?.id ?? null);
  readonly members = computed(() => this.lobby()?.members ?? []);
  readonly code = computed(() => this.lobby()?.code ?? null);
  readonly isHost = computed(() => {
    const lobby = this.lobby();
    return !!lobby && lobby.host_user_id === this.userId();
  });
  readonly started = computed(() => this.lobby()?.status === 'started');
  private readonly lobbyRequests = inject(LobbyRequests);
  private readonly notificationItems = inject(NotificationsService).notifications;
  readonly answering = signal(false);
  // Wer beim Host um Einlass bittet: je Person die neueste Anfrage
  readonly joinRequests = computed(() => {
    const lobby = this.lobby();
    if (!lobby || !this.isHost() || this.started()) return [];
    const seen = new Set<string | null>(lobby.members.map((member) => member.user_id));
    return this.notificationItems().filter((item) => {
      if (item.type !== 'lobby_request' || item.related_id !== lobby.id) return false;
      if (seen.has(item.sender_id)) return false;
      seen.add(item.sender_id);
      return true;
    });
  });
  // Pleite aus dem laufenden Spiel zurück in die Lobby: nur diese Ansicht, der Platz bleibt
  readonly away = signal(false);
  readonly atTable = computed(() => this.started() && !this.away());
  readonly hostName = computed(
    () =>
      this.members().find((member) => member.user_id === this.lobby()?.host_user_id)?.name ?? '',
  );
  readonly me = computed(() => this.members().find((member) => member.user_id === this.userId()));
  // Computergegner: Sie sind immer bereit und ziehen über die Edge Function
  readonly bots = computed(() => this.members().filter((member) => member.profile?.bot_level));
  readonly botLevels = BOT_LEVELS;
  readonly botLabel = botLevelLabel;
  // Allein mit Bots: Dann muss man sich nicht erst selbst bereit melden
  readonly onlyBots = computed(
    () => this.bots().length > 0 && this.bots().length === this.members().length - 1,
  );
  // Auf wen es noch ankommt, für den Host
  private readonly waitingFor = computed(() => {
    const others = this.members().filter((m) => !m.ready && m.user_id !== this.userId());
    if (others.length > 1) return `${others.length} Spieler sind noch nicht bereit`;
    if (others.length) return `${others[0].name} ist noch nicht bereit`;
    return this.me()?.ready ? null : 'Nur du fehlst noch – tippe auf „Bereit?“';
  });
  // Starten braucht zusätzlich ein gewähltes, startbares Spiel für diese Spielerzahl
  readonly startBlocker = computed(() =>
    startBlocker(this.lobby()?.game_key, this.members().length),
  );
  readonly canStart = computed(
    () => (this.onlyBots() || canStartLobby(this.members())) && !this.startBlocker(),
  );
  // Eine Zeile über den Knöpfen: was dem Start noch fehlt; unter der Mindestzahl des
  // Spiels (allein in der Lobby) keine
  readonly status = computed(() => {
    const count = this.members().length;
    if (count < (this.game()?.minPlayers ?? 2)) return null;
    return this.startBlocker() ?? this.waitingFor();
  });

  // Gast: was er tun kann bzw. worauf er wartet
  readonly guestStatus = computed(() =>
    this.me()?.ready
      ? (this.startBlocker() ?? 'Du bist bereit – der Host startet das Spiel.')
      : 'Tippe auf „Bereit“, sobald du loslegen willst.',
  );

  readonly game = computed(() => gameOf(this.lobby()?.game_key));
  // Glücksspiel gewählt: Hinweis oben mit den eigenen Konto-Chips (Gäste: nicht gespeichert)
  readonly chipGame = computed(() => isChipGame(this.lobby()?.game_key));
  readonly isGuest = this.session.isGuest;
  readonly myChips = signal<number | null>(null);
  // Pleite: wann es 500 neue Chips gibt
  readonly refillAt = signal<string | null>(null);
  private readonly now = signal(Date.now());
  readonly refillIn = computed(() => {
    const at = this.refillAt();
    return at ? refillClock(at, this.now()) : null;
  });
  readonly formatMoney = formatMoney;
  // „Einstellungen“ nur, wenn es etwas einzustellen gibt
  readonly hasSettings = computed(() => hasGameSettings(this.lobby()?.game_key));
  // Kurzbeschreibung und Einstellungen in einer Zeile
  readonly gameSummary = computed(() => {
    const lobby = this.lobby();
    const settings = settingsLabel(lobby?.game_key, lobby?.game_settings);
    return [this.game()?.tagline, settings].filter(Boolean).join(' · ');
  });
  private readonly recentGames = signal<readonly string[]>([]);
  readonly rules = computed(() => rulesOf(this.lobby()?.game_key, this.lobby()?.game_settings));

  // Abend-Wertung: Siege seit Eröffnen der Lobby, Spieler danach sortiert (sonst Beitritt)
  readonly wins = computed(() => this.lobby()?.wins ?? {});
  readonly ranking = computed(() =>
    [...this.members()].sort(
      (a, b) => (this.wins()[b.user_id] ?? 0) - (this.wins()[a.user_id] ?? 0),
    ),
  );
  readonly leaderWins = computed(() => {
    const lobby = this.lobby();
    return (lobby && eveningWinners(lobby)?.wins) || 0;
  });

  // Nach eigenem Verlassen/Schließen (oder Weg-Navigieren) keine Meldungen und Umleitungen mehr
  private leaving = false;
  private loadSequence = 0;

  constructor() {
    // Chips neu laden, wenn ein Glücksspiel gewählt wird oder ein Spiel endet
    effect(() => {
      const load = this.chipGame() && !this.isGuest() && !this.started();
      if (!load) return;
      void this.loadChips();
    });
    // Spiel vorbei oder neu gestartet: wieder ganz normal an den Tisch
    effect(() => {
      if (!this.started()) {
        this.away.set(false);
        if (this.isGuest()) this.refillAt.set(null);
      }
    });
    effect((onCleanup) => {
      if (!this.refillAt()) return;
      this.now.set(Date.now());
      const clock = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(clock));
    });
    // Chips geschenkt bekommen: neues Guthaben anzeigen
    inject(NotificationsService)
      .incoming.pipe(takeUntilDestroyed())
      .subscribe((item) => {
        if (item.type === 'chip_gift' && this.chipGame()) void this.loadChips();
      });
    // Läuft das Spiel noch, füllt erst der Tisch auf – sonst warten dort alle auf einen, der
    // gar nicht da ist
    injectChipRefill({
      refillAt: computed(() => (this.started() ? null : this.refillAt())),
      now: this.now,
      refilled: () => void this.loadChips(),
    });
    injectBotDriver(
      this.lobbyId,
      computed(() =>
        this.started() && this.bots().length ? (this.lobby()?.game_key ?? null) : null,
      ),
      this.isHost,
    );
    effect((onCleanup) => {
      // Der Guard lässt nur mit Sitzung hierher: ohne Nutzer ist sie gerade abgelaufen oder in
      // einem anderen Tab beendet worden
      if (!this.userId()) {
        untracked(() => {
          if (!this.leaving) this.leaveView('Du bist nicht mehr angemeldet.');
        });
        return;
      }

      void this.load();
      onCleanup(
        this.lobbyService.subscribeToChanges(`lobby-${this.lobbyId}`, () => void this.load()),
      );
    });

    // Lobby-Chat: Namen bleiben auch für Leute, die gegangen sind; nur der Host übernimmt
    // Vorschläge, und das nur in der Warte-Lobby
    effect(() => {
      const userId = this.userId();
      const members = this.members();
      const canAdopt = this.isHost() && !this.started();
      untracked(() => {
        this.chat.start(this.lobbyId, userId);
        this.reactions.start(this.lobbyId, userId);
        this.reactions.bots = this.bots().map((bot) => bot.user_id);
        this.chat.names.update((names) => ({
          ...names,
          ...Object.fromEntries(members.map((member) => [member.user_id, member.name])),
        }));
        this.chat.usernames.update((usernames) => ({
          ...usernames,
          ...Object.fromEntries(
            members.flatMap((member) =>
              member.profile?.username ? [[member.user_id, member.profile.username]] : [],
            ),
          ),
        }));
        this.chat.canAdopt.set(canAdopt);
      });
    });
    this.chat.adopt = (gameKey) => void this.adoptGame(gameKey);
    this.chat.suggest = () => this.openSuggestions(true);

    // Chat-Knopf im App-Kopf nur in der Warte-Lobby; im Spiel hat der Spielkopf seinen eigenen
    effect(() => {
      const waiting = !!this.lobby() && !this.atTable();
      untracked(() =>
        this.headerChat.chat.set(
          waiting ? { unread: this.chat.unread, open: () => this.openChat() } : null,
        ),
      );
    });
    inject(DestroyRef).onDestroy(() => this.headerChat.chat.set(null));

    // „Zuletzt gespielt“ für die Spielauswahl, nach jedem Spiel neu
    effect(() => {
      const userId = this.userId();
      if (!userId || this.atTable()) return;
      void this.lobbyService.recentGames(userId).then((games) => this.recentGames.set(games));
    });

    inject(DestroyRef).onDestroy(() => (this.leaving = true));

    // Einladung in eine andere Lobby angenommen, während diese offen ist: Angular würde dieselbe
    // Ansicht weiterbenutzen, deshalb einmal über die Übersicht neu öffnen
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const next = params.get('lobbyId');
      if (!next || next === this.lobbyId) return;
      this.leaving = true;
      void this.router
        .navigateByUrl('/multiplayer', { skipLocationChange: true })
        .then(() => this.router.navigate(['/multiplayer', next], { replaceUrl: true }));
    });
  }

  goAway(refillAt: string | null): void {
    this.refillAt.set(refillAt);
    this.away.set(true);
  }

  showRanking(): void {
    openChipRanking(this.dialog);
  }

  shareChips(): void {
    openChipShare(this.dialog, { mode: this.refillIn() ? 'ask' : 'give' })
      .afterClosed()
      .subscribe((done) => {
        if (done) void this.loadChips();
      });
  }

  private async loadChips(): Promise<void> {
    const { data, error } = await supabase.rpc('my_chips');
    if (error || typeof data !== 'number') return;
    this.myChips.set(data);
    if (data >= CHIP_MIN) {
      this.refillAt.set(null);
      return;
    }
    const { data: row } = await supabase.from('user_chips').select('refill_at').maybeSingle();
    this.refillAt.set((row?.['refill_at'] as string | null | undefined) ?? null);
  }

  // Vorschlag aus dem Chat übernehmen: Spiel mit seinen Standard-Einstellungen
  private async adoptGame(gameKey: string): Promise<void> {
    const game = gameOf(gameKey);
    if (!game || !this.isHost() || this.started()) return;
    const settings = gameKey === 'flip-7' ? { targetScore: 200 } : {};
    if (await this.run(() => this.lobbyService.setGame(this.lobbyId, gameKey, settings))) {
      this.toastService.success('Spiel übernommen', `Ihr spielt jetzt ${game.name}.`);
    }
  }

  openChat(): void {
    this.bottomSheet.open<LobbyChatSheet, LobbyChatSheetData>(LobbyChatSheet, {
      viewContainerRef: this.viewContainer,
      data: { currentGame: this.lobby()?.game_key ?? null, canSuggest: !this.isHost() },
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel: 'Lobby-Chat',
      autoFocus: 'dialog',
    });
  }

  // Aus dem Chat heraus: Es ist immer nur ein Sheet offen, danach geht es zurück in den Chat
  openSuggestions(fromChat = false): void {
    const ref = this.bottomSheet.open<LobbySuggestSheet, LobbySuggestSheetData>(LobbySuggestSheet, {
      viewContainerRef: this.viewContainer,
      data: { lobby: this.lobby, recent: this.recentGames },
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel: 'Spiel vorschlagen',
      autoFocus: 'dialog',
    });
    if (fromChat) {
      ref.afterDismissed().subscribe(() => {
        if (!this.atTable()) this.openChat();
      });
    }
  }

  async toggleReady(): Promise<void> {
    const me = this.me();
    if (!me) return;

    await this.run(() => this.lobbyService.setReady(this.lobbyId, !me.ready));
  }

  async start(): Promise<void> {
    if (!this.canStart()) return;

    await this.run(async () => {
      if (this.onlyBots() && !this.me()?.ready) {
        const ready = await this.lobbyService.setReady(this.lobbyId, true);
        if (!ready.ok) return ready;
      }
      return this.lobbyService.start(this.lobbyId);
    });
  }

  async setBotLevel(bot: LobbyMember, level: BotLevel): Promise<void> {
    if (bot.profile?.bot_level === level) return;
    await this.run(() => this.lobbyService.setBotLevel(this.lobbyId, bot.user_id, level));
  }

  // Nach Änderungen aus Spiel oder Spielauswahl sofort neu laden, nicht erst per Realtime
  reload(): void {
    void this.load();
  }

  openInvite(): void {
    const userId = this.userId();
    const code = this.code();
    if (!userId || !code) return;

    this.bottomSheet.open<LobbyInviteSheet, LobbyInviteSheetData>(LobbyInviteSheet, {
      data: {
        lobbyId: this.lobbyId,
        userId,
        code,
        memberIds: this.members().map((member) => member.user_id),
        lobby: this.lobby,
        changed: (lobby) => {
          // Neuer als alles, was gerade noch lädt
          this.loadSequence++;
          this.lobby.set(lobby);
        },
      },
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel: 'Spieler hinzufügen',
      autoFocus: 'dialog',
    });
  }

  async copyCode(code: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(code);
      this.toastService.success('Code kopiert');
    } catch (error) {
      console.error('Code konnte nicht kopiert werden.', error);
      this.appErrors.report('Der Code konnte nicht kopiert werden.');
    }
  }

  openGameSheet(): void {
    this.openSheet('game', 'Spiel wählen');
  }

  openSettingsSheet(): void {
    this.openSheet('settings', 'Einstellungen');
  }

  private openSheet(mode: 'game' | 'settings', ariaLabel: string): void {
    this.bottomSheet.open<LobbyGameSheet, LobbyGameSheetData>(LobbyGameSheet, {
      data: {
        lobbyId: this.lobbyId,
        lobby: this.lobby,
        busy: this.busy,
        changed: () => this.reload(),
        recent: this.recentGames,
        mode,
        playLocal:
          this.isHost() && !this.started()
            ? (settings) => void this.playLocal(settings)
            : undefined,
      },
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel,
      autoFocus: 'dialog',
    });
  }

  // Imposter mit einem Handy: Lobby verlassen (als Host schließen) und lokal weiterspielen.
  // Die Einstellungen gehen per Adresse mit, lokal gibt es keine Ranking-Punkte.
  async playLocal(settings?: ImpSettings): Promise<void> {
    if (this.busy()) return;
    const others = this.members().length - 1 - this.bots().length;
    const confirmed = await this.confirm({
      title: 'Lokal spielen?',
      message:
        (others > 0
          ? `Die Lobby wird geschlossen, ${others === 1 ? 'dein Mitspieler wird' : `${others} Mitspieler werden`} entfernt. `
          : 'Die Lobby wird geschlossen. ') +
        'Ihr spielt an einem Handy weiter, ohne Ranking-Punkte.',
      confirmLabel: 'Lokal spielen',
    });
    if (!confirmed) return;

    const current = settings ?? imposterSettingsOf(this.lobby()?.game_settings ?? null);
    this.leaving = true;
    if (await this.run(() => this.lobbyService.leave(this.lobbyId))) {
      void this.router.navigate(['/collection/imposter'], {
        queryParams: {
          kategorie: current.category,
          imposter: current.imposters,
          tipp: current.hints ? 1 : 0,
          zeigen: current.showCategory ? 1 : 0,
        },
      });
    } else {
      this.leaving = false;
      await this.load();
    }
  }

  openRules(): void {
    const game = this.game();
    if (!game) return;

    this.dialog.open<RulesDialog, RulesDialogData>(RulesDialog, {
      data: { title: `${game.name} – Regeln`, rules: [...this.rules()] },
    });
  }

  async kick(member: LobbyMember): Promise<void> {
    if (member.profile?.bot_level) {
      await this.run(() => this.lobbyService.kick(this.lobbyId, member.user_id));
      return;
    }
    const confirmed = await this.confirm({
      title: 'Spieler entfernen?',
      message: `${member.name} wird aus der Lobby entfernt. Mit dem Code kann ${member.name} erneut beitreten.`,
      confirmLabel: 'Entfernen',
    });

    if (confirmed && (await this.run(() => this.lobbyService.kick(this.lobbyId, member.user_id)))) {
      this.toastService.success('Spieler entfernt', `${member.name} ist nicht mehr in der Lobby.`);
    }
  }

  async transferHost(member: LobbyMember): Promise<void> {
    const confirmed = await this.confirm({
      title: 'Host abgeben?',
      message: `${member.name} wird Host, sieht den Lobby-Code und startet das Spiel. Du bleibst als Spieler in der Lobby.`,
      confirmLabel: 'Host abgeben',
    });

    if (
      confirmed &&
      (await this.run(() => this.lobbyService.transferHost(this.lobbyId, member.user_id)))
    ) {
      this.toastService.success('Host abgegeben', `${member.name} ist jetzt Host.`);
    }
  }

  // Bestätigt werden: Schließen (Host, wirft alle raus) und Verlassen eines gestarteten
  // Spiels (endgültig, Rückkehr erst in der Warte-Lobby). Verlassen der Warte-Lobby nicht.
  async leave(gameOver = false): Promise<void> {
    if (this.busy()) return;
    const winner = this.isHost() ? this.winnerLine() : undefined;
    const everyone = this.onlyBots()
      ? 'Damit ist die Runde gegen die Bots vorbei.'
      : 'Alle Spieler werden entfernt.';
    const confirmation: ConfirmationDialogData | null = this.isHost()
      ? {
          title: 'Lobby schließen?',
          message: winner ? `${everyone} ${winner}.` : everyone,
          confirmLabel: 'Schließen',
        }
      : this.started()
        ? {
            title: gameOver ? 'Lobby verlassen?' : 'Spiel verlassen?',
            message: gameOver
              ? 'Spielt der Host weiter, bist du nicht mehr dabei.'
              : 'Du verlässt das laufende Spiel endgültig.',
            confirmLabel: 'Verlassen',
          }
        : null;
    if (confirmation && !(await this.confirm(confirmation))) {
      return;
    }

    this.leaving = true;
    if (await this.run(() => this.lobbyService.leave(this.lobbyId))) {
      if (winner) {
        this.toastService.show(
          { tone: 'success', icon: 'emoji_events', title: 'Lobby geschlossen', message: winner },
          8000,
        );
      }
      void this.router.navigateByUrl('/multiplayer');
    } else {
      this.leaving = false;
      await this.load();
    }
  }

  private async confirm(data: ConfirmationDialogData): Promise<boolean> {
    const dialogRef = this.dialog.open<ConfirmationDialog, ConfirmationDialogData, boolean>(
      ConfirmationDialog,
      { data },
    );
    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  // Aktion ausführen und danach neu laden – auch bei Fehlern, sonst bleibt die Ansicht veraltet
  async answerRequest(request: NotificationItem, accept: boolean): Promise<void> {
    if (this.answering()) return;
    this.answering.set(true);
    await this.lobbyRequests.respond(request, accept);
    this.answering.set(false);
  }

  private async run(action: () => Promise<ActionResult>): Promise<boolean> {
    if (this.busy()) return false;

    this.busy.set(true);
    const result = await action();
    this.busy.set(false);

    if (!result.ok) {
      this.appErrors.report(result.message, { title: 'Lobby' });
    }
    await this.load();
    return result.ok;
  }

  private async load(): Promise<void> {
    if (this.leaving || this.lobbySwitch.leavingId === this.lobbyId) return;

    // Nur das Ergebnis des neuesten Ladevorgangs übernehmen
    const sequence = ++this.loadSequence;
    const result = await this.lobbyService.getLobby(this.lobbyId);
    if (
      sequence !== this.loadSequence ||
      this.leaving ||
      this.lobbySwitch.leavingId === this.lobbyId
    ) {
      return;
    }

    if (!result.ok) {
      // Im Hintergrund (Handy gesperrt) nichts melden: beim Zurückkommen lädt die Lobby neu
      if (document.visibilityState === 'hidden') return;
      this.loading.set(false);
      this.appErrors.report(result.message, { title: 'Lobby' });
      return;
    }

    const lobby = result.value;
    if (!lobby) {
      this.leaveView('Die Lobby wurde geschlossen.', this.winnerLine());
    } else if (!lobby.members.some((member) => member.user_id === this.userId())) {
      this.leaveView('Du bist nicht (mehr) in dieser Lobby.');
    } else {
      const previousHost = this.lobby()?.host_user_id;
      if (
        previousHost &&
        previousHost !== lobby.host_user_id &&
        lobby.host_user_id === this.userId()
      ) {
        this.toastService.show({
          tone: 'info',
          icon: 'workspace_premium',
          title: 'Du bist jetzt Host',
        });
      }
      this.lobby.set(lobby);
      this.loading.set(false);
    }
  }

  // z. B. „Abend-Gewinner: Anna mit 4 Siegen“ aus dem zuletzt geladenen Stand; ohne Siege leer
  private winnerLine(): string | undefined {
    const lobby = this.lobby();
    const winners = lobby && eveningWinners(lobby);
    if (!winners) return undefined;
    const wins = winners.wins === 1 ? '1 Sieg' : `${winners.wins} Siegen`;
    const each = winners.names.length > 1 ? 'je ' : '';
    return `Abend-Gewinner: ${winners.names.join(' & ')} mit ${each}${wins}`;
  }

  private leaveView(title: string, winner?: string): void {
    this.leaving = true;
    if (winner) {
      this.toastService.show({ tone: 'info', icon: 'emoji_events', title, message: winner }, 8000);
    } else {
      this.toastService.show({ tone: 'info', icon: 'info', title });
    }
    void this.router.navigateByUrl('/multiplayer');
  }
}
