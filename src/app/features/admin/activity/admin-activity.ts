import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { supabase } from '../../../supabase.client';
import { AppErrorService } from '../../../services/app-error.service';
import { describeSupabaseError } from '../../../services/supabase-errors';
import { gameOf } from '../../multiplayer/lobby.model';
import { SkeletonRows } from '../../../ui/skeleton-rows';

// Antwort von admin_activity_stats(): nur Zahlen, keine Namen oder IDs
export interface ActivityStats {
  generated_at: string;
  excluded?: number;
  accounts: { total: number; guests: number; new_7d: number; new_30d: number };
  active: {
    online_now: number;
    signed_in_7d: number;
    signed_in_30d: number;
    players_7d: number;
    players_30d: number;
  };
  online: {
    lobbies_7d: number;
    lobbies_30d: number;
    games_7d: number;
    games_30d: number;
    chat_7d: number;
    friendships: number;
  };
  top_games: { game_key: string; games: number }[];
  days: { day: string; games: number; accounts: number }[];
  tools: Record<string, number>;
}

const TOOLS: [string, string, string][] = [
  ['arrival_planner', 'Ankunftsplaner', 'schedule'],
  ['route_check', 'Routen-Check', 'route'],
  ['f1', 'F1-Strecken', 'sports_motorsports'],
  ['build_plans', 'Bauplaner', 'construction'],
  ['ranking', 'Brettspiel-Ranking', 'leaderboard'],
  ['paddle', 'Paddle Tabelle', 'sports_tennis'],
  ['table_tennis', 'Tischtennis', 'sports_tennis'],
  ['imposter_local', 'Imposter lokal', 'theater_comedy'],
  ['push', 'Push-Nachrichten an', 'notifications_active'],
];

const dayFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('de-DE', { timeStyle: 'short' });

// Admin: anonyme Übersicht, wie die App genutzt wird (nur Zahlen aus vorhandenen Daten)
@Component({
  selector: 'app-admin-activity',
  imports: [MatIconModule, SkeletonRows],
  templateUrl: './admin-activity.html',
  styleUrl: './admin-activity.scss',
})
export class AdminActivity {
  private readonly appError = inject(AppErrorService);
  readonly stats = signal<ActivityStats | null>(null);
  readonly failed = signal(false);
  readonly loading = signal(false);
  // Eigene Admin-Konten aus allen Zahlen herausrechnen (Wahl merkt sich das Gerät)
  private request = 0;
  readonly excludeAdmins = signal(readExclude());

  readonly tiles = computed(() => {
    const s = this.stats();
    if (!s) return [];
    return [
      {
        icon: 'group',
        label: 'Konten',
        value: s.accounts.total,
        sub: `+${s.accounts.new_30d} in 30 Tagen`,
      },
      {
        icon: 'wifi_tethering',
        label: 'Gerade online',
        value: s.active.online_now,
        sub: 'in der App',
      },
      {
        icon: 'login',
        label: 'Angemeldet',
        value: s.active.signed_in_7d,
        sub: `7 Tage · ${s.active.signed_in_30d} in 30`,
      },
      {
        icon: 'sports_esports',
        label: 'Haben gespielt',
        value: s.active.players_7d,
        sub: `7 Tage · ${s.active.players_30d} in 30`,
      },
      {
        icon: 'casino',
        label: 'Partien',
        value: s.online.games_7d,
        sub: `7 Tage · ${s.online.games_30d} in 30`,
      },
      {
        icon: 'meeting_room',
        label: 'Lobbys',
        value: s.online.lobbies_7d,
        sub: `7 Tage · ${s.online.lobbies_30d} in 30`,
      },
      { icon: 'chat', label: 'Chat', value: s.online.chat_7d, sub: 'Nachrichten, 7 Tage' },
      { icon: 'handshake', label: 'Freundschaften', value: s.online.friendships, sub: 'bestätigt' },
    ];
  });

  // Partien je Tag, Balkenhöhe relativ zum stärksten Tag
  readonly days = computed(() => {
    const days = this.stats()?.days ?? [];
    const max = Math.max(1, ...days.map((d) => d.games));
    return days.map((d, i) => ({
      ...d,
      height: (d.games / max) * 100,
      label: dayFormat.format(new Date(`${d.day}T12:00:00`)),
      // Beschriftung nur an jedem zweiten Tag, sonst wird es eng
      showLabel: (days.length - 1 - i) % 2 === 0,
    }));
  });
  readonly maxDay = computed(() => Math.max(0, ...this.days().map((d) => d.games)));

  readonly topGames = computed(() => {
    const games = this.stats()?.top_games ?? [];
    const max = Math.max(1, ...games.map((g) => g.games));
    return games.map((g) => ({
      name: gameOf(g.game_key)?.name ?? g.game_key,
      games: g.games,
      width: (g.games / max) * 100,
    }));
  });

  readonly tools = computed(() => {
    const tools = this.stats()?.tools ?? {};
    return TOOLS.map(([key, label, icon]) => ({ label, icon, users: tools[key] ?? 0 })).sort(
      (a, b) => b.users - a.users,
    );
  });

  readonly updated = computed(() => {
    const at = this.stats()?.generated_at;
    return at ? timeFormat.format(new Date(at)) : '';
  });

  constructor() {
    void this.load();
  }

  async load(force = false): Promise<void> {
    if (this.loading() && !force) return;
    const request = ++this.request;
    this.loading.set(true);
    const { data, error } = await supabase.rpc('admin_activity_stats', {
      p_exclude_admins: this.excludeAdmins(),
    });
    if (request !== this.request) return;
    this.loading.set(false);
    if (error) {
      this.failed.set(true);
      this.appError.report(describeSupabaseError(error));
      return;
    }
    this.failed.set(false);
    this.stats.set(data as ActivityStats);
  }

  toggleExclude(): void {
    const next = !this.excludeAdmins();
    this.excludeAdmins.set(next);
    try {
      localStorage.setItem(EXCLUDE_KEY, next ? '1' : '0');
    } catch {
      // Speicher gesperrt: gilt dann nur für diese Sitzung
    }
    void this.load(true);
  }
}

const EXCLUDE_KEY = 'admin-activity-exclude-admins';

function readExclude(): boolean {
  try {
    return localStorage.getItem(EXCLUDE_KEY) !== '0';
  } catch {
    return true;
  }
}
