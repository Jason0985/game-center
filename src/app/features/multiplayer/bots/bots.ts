import { computed, Directive, input, signal } from '@angular/core';

// Computergegner: Ein Bot ist ein Gastkonto mit Spielstärke (profiles.bot_level). Was er zieht,
// überlegt die Edge Function bot-move; die App stößt sie nur an (bot-driver.ts).
export type BotLevel = 'leicht' | 'mittel' | 'schwer';

export const BOT_LEVELS: readonly {
  key: BotLevel;
  label: string;
  text: string;
  tile: string;
}[] = [
  {
    key: 'leicht',
    label: 'Leicht',
    text: 'Macht noch Fehler',
    tile: 'var(--tile-green)',
  },
  { key: 'mittel', label: 'Mittel', text: 'Spielt solide mit', tile: 'var(--tile-blue)' },
  { key: 'schwer', label: 'Schwer', text: 'Plant und zählt mit', tile: 'var(--tile-red)' },
];

export const botLevelLabel = (level: BotLevel): string =>
  BOT_LEVELS.find((entry) => entry.key === level)?.label ?? '';

// Wer ein Bot ist, weiß die App aus den geladenen Profilen; Spiele und Chat kennen nur die ID
const levels = signal<ReadonlyMap<string, BotLevel>>(new Map());

export function rememberBots(profiles: Iterable<{ id: string; bot_level?: BotLevel | null }>) {
  const next = new Map(levels());
  let changed = false;
  for (const { id, bot_level } of profiles) {
    if (!bot_level || next.get(id) === bot_level) continue;
    next.set(id, bot_level);
    changed = true;
  }
  if (changed) levels.set(next);
}

export const botLevelOf = (userId: string | null | undefined): BotLevel | null =>
  (userId && levels().get(userId)) || null;

// Robotergesicht statt Initialen, solange der Spieler ein Bot ist (Aussehen in styles.scss)
@Directive({ selector: '[appBotFace]', host: { '[attr.data-bot]': 'level()' } })
export class BotFace {
  readonly appBotFace = input<string | null>();
  readonly level = computed(() => botLevelOf(this.appBotFace()));
}
