import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  Component,
  computed,
  Directive,
  ElementRef,
  inject,
  InjectionToken,
  Injector,
  input,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { FriendsService, PersonInfo } from '../../../services/friends.service';
import { SessionService } from '../../../services/session.service';
import { ActionResult } from '../../../services/supabase-errors';
import { AvatarColorPipe, InitialsPipe } from '../../../ui/avatar.pipes';
import { openFriendCompare } from '../../profile/friend-compare-sheet';
import { botLevelLabel, botLevelOf } from '../bots/bots';

export interface PlayerRef {
  user_id: string;
  name: string;
}

interface PlayerCardData {
  player: PlayerRef;
  close(): void;
}

const PLAYER_CARD_DATA = new InjectionToken<PlayerCardData>('PLAYER_CARD_DATA');

// Kleine Karte neben einem Profilbild: wer das ist und als Freund hinzufügen
@Component({
  selector: 'app-player-card',
  imports: [AvatarColorPipe, InitialsPipe],
  template: `
    @let who = person();
    <div class="head">
      <span
        class="avatar"
        [attr.data-bot]="bot"
        [style.--avatar]="who?.profile?.username ?? name | avatarColor"
        >{{ name | initials }}</span
      >
      <span class="who">
        <strong>{{ name }}</strong>
        <span>
          @if (bot) {
            Bot · {{ botLabel(bot) }}
          } @else if (who) {
            {{ who.profile.is_guest ? 'Gast' : '@' + who.profile.username }}
          } @else if (!failed()) {
            <span class="ui-skeleton line" aria-label="Wird geladen"></span>
          }
        </span>
      </span>
    </div>
    @if (bot) {
      <p>Computergegner. Sieht nur, was du an diesem Platz auch sehen würdest.</p>
    } @else if (who) {
      @if (who.profile.is_guest) {
        <p>Gäste kann man nicht als Freund hinzufügen.</p>
      } @else if (!who.relation) {
        <button type="button" class="ui-pill-btn" [disabled]="busy()" (click)="add()">
          Als Freund hinzufügen
        </button>
      } @else if (who.relation.status === 'accepted') {
        <p class="ok">Ihr seid Freunde</p>
        <button type="button" class="ui-pill-btn" (click)="compare(who)">
          Vergleichen &amp; schenken
        </button>
      } @else if (who.relation.status !== 'pending') {
        <p>Eine Anfrage ist gerade nicht möglich.</p>
      } @else if (who.relation.outgoing) {
        <p class="ok" role="status">Anfrage gesendet</p>
      } @else {
        <p>Möchte dein Freund sein</p>
        <button type="button" class="ui-pill-btn" [disabled]="busy()" (click)="accept(who)">
          Annehmen
        </button>
      }
    } @else if (failed()) {
      <p role="alert">Konnte nicht geladen werden.</p>
    }
    @if (error(); as message) {
      <p class="error" role="alert">{{ message }}</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 236px;
      box-sizing: border-box;
      padding: 14px;
      border-radius: var(--radius-large);
      background: var(--color-dialog-surface);
      box-shadow:
        var(--shadow-overlay),
        0 0 0 1px var(--color-border);
      color: var(--color-text);
      font-size: 14px;
      outline: none;
      animation: player-card-in 300ms var(--ease-spring) both;
    }

    @keyframes player-card-in {
      from {
        opacity: 0;
        transform: scale(0.85);
      }
    }

    .head {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .avatar {
      display: grid;
      flex: none;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--avatar);
      color: #fff;
      font-size: 16px;
      font-weight: 700;
    }

    .who {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      line-height: 1.35;
    }

    .who > * {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .who strong {
      font-size: 16px;
    }

    .who > span,
    p {
      color: var(--color-text-muted);
    }

    .line {
      display: inline-block;
      width: 90px;
      height: 11px;
    }

    .ui-pill-btn {
      min-height: 44px;
    }

    p {
      margin: 0;
      line-height: 1.4;
    }

    .ok {
      color: var(--color-success-light);
      font-weight: 600;
    }

    .error {
      color: var(--color-danger-light);
      font-weight: 600;
    }
  `,
  host: { role: 'dialog', tabindex: '-1', '[attr.aria-label]': "'Profil von ' + name" },
})
export class PlayerCard {
  private readonly data = inject(PLAYER_CARD_DATA);
  private readonly friends = inject(FriendsService);
  private readonly session = inject(SessionService);
  private readonly sheet = inject(MatBottomSheet);
  readonly name = this.data.player.name;
  readonly bot = botLevelOf(this.data.player.user_id);
  readonly botLabel = botLevelLabel;
  readonly person = signal<PersonInfo | null>(null);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    if (!this.bot) void this.load();
  }

  add(): Promise<void> {
    return this.run((userId) => this.friends.addFriend(userId, this.data.player.user_id));
  }

  accept(person: PersonInfo): Promise<void> {
    return this.run(() => this.friends.answerRequest(person.relation!.friendshipId, true));
  }

  compare(person: PersonInfo): void {
    const me = this.session.profile();
    this.data.close();
    openFriendCompare(this.sheet, {
      friendId: person.profile.id,
      name: this.name,
      username: person.profile.username,
      myName: me?.display_name || me?.username || 'Du',
    });
  }

  private async run(action: (userId: string) => Promise<ActionResult>): Promise<void> {
    const userId = this.session.user()?.id;
    if (!userId || this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    const result = await action(userId);
    // Auch nach einem Fehler: vielleicht hat die andere Person gerade selbst angefragt
    await this.load();
    if (!result.ok && !this.person()?.relation) this.error.set(result.message);
    this.busy.set(false);
  }

  private async load(): Promise<void> {
    const userId = this.session.user()?.id;
    if (!userId) return;
    const person = await this.friends.getPerson(userId, this.data.player.user_id);
    if (person) this.person.set(person);
    else this.failed.set(!this.person());
  }
}

// Macht ein Profilbild antippbar, Bots bekommen dort ihr Robotergesicht (data-bot). Beim eigenen Bild und für Gäste passiert nichts. Liegt das
// Bild in einem Knopf (Ziel wählen, abstimmen), gehört der Tipp dem Knopf, außer mit cardInButton.
@Directive({
  selector: '[appPlayerCard]',
  host: {
    '[class.ui-hit]': 'active()',
    '[class.player-card-trigger]': 'active()',
    '[attr.data-bot]': 'bot()',
    '[attr.role]': "focusable() ? 'button' : null",
    '[attr.tabindex]': 'focusable() ? 0 : null',
    '[attr.aria-label]': "focusable() ? 'Profil von ' + appPlayerCard()!.name : null",
    '[attr.aria-hidden]': "focusable() ? null : 'true'",
    '(click)': 'open($event)',
    '(keydown.enter)': 'open($event)',
    '(keydown.space)': 'open($event)',
  },
})
export class PlayerCardTrigger implements OnInit, OnDestroy {
  readonly appPlayerCard = input.required<PlayerRef | null>();
  readonly cardInButton = input(false);
  private readonly session = inject(SessionService);
  private readonly overlay = inject(Overlay);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly inButton = signal(false);
  private ref: OverlayRef | null = null;

  readonly active = computed(() => {
    const me = this.session.user()?.id;
    const player = this.appPlayerCard();
    return !!me && !!player && player.user_id !== me && (!this.inButton() || this.cardInButton());
  });
  readonly bot = computed(() => botLevelOf(this.appPlayerCard()?.user_id));
  readonly focusable = computed(() => this.active() && !this.inButton());

  ngOnInit(): void {
    this.inButton.set(!!this.element.closest('button'));
  }

  ngOnDestroy(): void {
    this.ref?.dispose();
  }

  open(event: Event): void {
    const player = this.appPlayerCard();
    if (!this.active() || !player || this.ref) return;
    event.preventDefault();
    event.stopPropagation();

    // Rechts daneben, sonst links, darunter oder darüber
    const ref = this.overlay.create({
      hasBackdrop: true,
      backdropClass: 'cdk-overlay-transparent-backdrop',
      scrollStrategy: this.overlay.scrollStrategies.close(),
      positionStrategy: this.overlay
        .position()
        .flexibleConnectedTo(this.element)
        .withPositions([
          { originX: 'end', originY: 'center', overlayX: 'start', overlayY: 'center', offsetX: 10 },
          {
            originX: 'start',
            originY: 'center',
            overlayX: 'end',
            overlayY: 'center',
            offsetX: -10,
          },
          { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
          { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 8 },
          { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
          { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -8 },
        ])
        .withTransformOriginOn('app-player-card')
        .withViewportMargin(12)
        .withPush(true),
    });
    this.ref = ref;
    const close = (): void => ref.dispose();
    ref.backdropClick().subscribe(close);
    ref.keydownEvents().subscribe((key) => {
      if (key.key === 'Escape') close();
    });
    ref.detachments().subscribe(() => {
      this.ref = null;
      if (this.focusable()) this.element.focus({ preventScroll: true });
    });
    const data: PlayerCardData = { player, close };
    const card = ref.attach(
      new ComponentPortal(
        PlayerCard,
        null,
        Injector.create({
          parent: this.injector,
          providers: [{ provide: PLAYER_CARD_DATA, useValue: data }],
        }),
      ),
    );
    (card.location.nativeElement as HTMLElement).focus({ preventScroll: true });
  }
}
