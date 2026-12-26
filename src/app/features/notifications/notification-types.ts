import { NotificationItem, NotificationType, SystemNotificationType } from './notification.model';

export type NotificationCategory = 'social' | 'game' | 'system';

// Farbton von Karte und Toast, siehe src/styles/_notification-tones.scss ([data-tone])
export type NotificationTone = 'social' | 'success' | 'game' | 'info' | 'alert' | 'error';

// Welche Buttons eine Benachrichtigung hat; 'none' = nur wegklicken
export type NotificationActions =
  'friend-request' | 'game-invite' | 'lobby-request' | 'chip-request' | 'none';

export interface NotificationTypeConfig {
  category: NotificationCategory;
  label: string;
  icon: string;
  tone: NotificationTone;
  actions: NotificationActions;
}

export const NOTIFICATION_TYPES: Record<NotificationType, NotificationTypeConfig> = {
  friend_request: {
    category: 'social',
    label: 'Freunde',
    icon: 'person_add',
    tone: 'social',
    actions: 'friend-request',
  },
  friend_accepted: {
    category: 'social',
    label: 'Freunde',
    icon: 'how_to_reg',
    tone: 'success',
    actions: 'none',
  },
  game_invite: {
    category: 'game',
    label: 'Spiele',
    icon: 'sports_esports',
    tone: 'game',
    actions: 'game-invite',
  },
  lobby_request: {
    category: 'game',
    label: 'Lobby',
    icon: 'meeting_room',
    tone: 'game',
    actions: 'lobby-request',
  },
  chip_gift: {
    category: 'game',
    label: 'Chips',
    icon: 'redeem',
    tone: 'success',
    actions: 'none',
  },
  chip_request: {
    category: 'game',
    label: 'Chips',
    icon: 'toll',
    tone: 'game',
    actions: 'chip-request',
  },
  system_info: {
    category: 'system',
    label: 'System',
    icon: 'campaign',
    tone: 'info',
    actions: 'none',
  },
  system_alert: {
    category: 'system',
    label: 'Wichtig',
    icon: 'warning',
    tone: 'alert',
    actions: 'none',
  },
  route_alert: {
    category: 'system',
    label: 'Route',
    icon: 'traffic',
    tone: 'alert',
    actions: 'none',
  },
  reminder: {
    category: 'system',
    label: 'Erinnerung',
    icon: 'alarm',
    tone: 'info',
    actions: 'none',
  },
  app_error: {
    category: 'system',
    label: 'Fehler',
    icon: 'error',
    tone: 'error',
    actions: 'none',
  },
};

// Unbekannte Typen (z. B. neue DB-Typen vor einem FE-Update) als Info anzeigen
export function notificationTypeConfig(type: string): NotificationTypeConfig {
  return NOTIFICATION_TYPES[type as NotificationType] ?? NOTIFICATION_TYPES.system_info;
}

// Routen-Check: Ampel nach Inhalt statt immer orange. Die Titel schreibt die Edge Function
// route-traffic: "Name (Hinweg): frei, 25 Min.", "Name (Rückweg): +12 Min., 40 Min.",
// "Stau auf Name (Hinweg)", "Sperrung auf Name"
const ROUTE_STATE = /\((?:Hinweg|Rückweg)\):\s*(.+)$/;
const ROUTE_DELAY = /^\+(\d+) Min\./;
const ROUTE_RED_DELAY_MIN = 15;

export function routeAlertLook(
  title: string,
  message: string,
): Pick<NotificationTypeConfig, 'tone' | 'icon'> {
  const state = title.match(ROUTE_STATE)?.[1]?.trim() ?? '';
  if (/^frei\b/i.test(state)) return { tone: 'success', icon: 'check_circle' };
  if (/^Sperrung\b/.test(title)) return { tone: 'error', icon: 'block' };
  const delay = Number(state.match(ROUTE_DELAY)?.[1] ?? 0);
  // Sperrung auf dem Weg (Zeilen der Mitteilung) oder deutlich später: rot
  if (delay >= ROUTE_RED_DELAY_MIN || /\bSperrung\b|\bgesperrt\b/.test(message)) {
    return { tone: 'error', icon: 'block' };
  }
  return { tone: 'alert', icon: 'traffic' };
}

/** Darstellung einer Benachrichtigung; Routen-Meldungen je nach Lage grün, orange oder rot. */
export function notificationLook(
  item: Pick<NotificationItem, 'type' | 'title' | 'message'>,
): NotificationTypeConfig {
  const config = notificationTypeConfig(item.type);
  return item.type === 'route_alert'
    ? { ...config, ...routeAlertLook(item.title, item.message) }
    : config;
}

export const SYSTEM_NOTIFICATION_OPTIONS: { type: SystemNotificationType; label: string }[] = [
  { type: 'system_info', label: 'Info' },
  { type: 'system_alert', label: 'Wichtig' },
];
