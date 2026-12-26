export type NotificationType =
  | 'friend_request'
  | 'friend_accepted'
  | 'game_invite'
  // Jemand möchte in die eigene Lobby (related_id = Lobby)
  | 'lobby_request'
  | 'system_info'
  | 'system_alert'
  // Routen-Check: Stau, Sperrung oder Lage zur Check-Zeit
  | 'route_alert'
  // Selbst gestellte Erinnerung oder „Jetzt losfahren“ (related_id = Erinnerung)
  | 'reminder'
  // Chips für die Glücksspiele (related_id = Betrag)
  | 'chip_gift'
  | 'chip_request'
  // Nur lokal auf dem Gerät (Fehler beim Benutzen der App), nie in der DB
  | 'app_error';

export type SystemNotificationType = Extract<NotificationType, 'system_info' | 'system_alert'>;

export interface NotificationItem {
  id: string;
  recipient_id: string;
  sender_id: string | null;
  sender_name: string;
  type: NotificationType;
  title: string;
  message: string;
  related_id: string | null;
  created_at: string;
  read_at: string | null;
}
