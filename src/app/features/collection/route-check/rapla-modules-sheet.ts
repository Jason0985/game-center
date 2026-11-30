import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MAT_BOTTOM_SHEET_DATA, MatBottomSheetRef } from '@angular/material/bottom-sheet';
import { MatIcon } from '@angular/material/icon';
import {
  lectureChecks,
  lectureCounts,
  SKIP_LECTURE,
} from '../../../../../supabase/functions/route-traffic/route-logic';
import { RaplaLecture, RouteCheckService } from './route-check.service';

export interface RaplaModulesSheetData {
  url: string;
  hidden: string[] | null;
  lead: number;
  // Jede Änderung sofort melden (Entwurf im Editor oder direkt an der Route speichern)
  change: (hidden: string[]) => void;
}

const dayFormat = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Sheet von unten: Module aus dem Rapla-Stundenplan (diese und nächste Woche) an- und
 * abhaken. Nur angehakte zählen für die Meldungen vor und nach der Vorlesung; darunter die
 * nächsten Tage, wie sich der Routen-Check dann meldet.
 */
@Component({
  selector: 'app-rapla-modules-sheet',
  imports: [MatIcon],
  templateUrl: './rapla-modules-sheet.html',
  styleUrl: './rapla-modules-sheet.scss',
})
export class RaplaModulesSheet implements OnInit {
  private readonly service = inject(RouteCheckService);
  readonly data = inject<RaplaModulesSheetData>(MAT_BOTTOM_SHEET_DATA);
  readonly sheet = inject(MatBottomSheetRef);

  readonly loading = signal(true);
  readonly error = signal('');
  private readonly lectures = signal<RaplaLecture[]>([]);
  // null = Standard (Freie Zeit, Selbststudium usw. aus)
  readonly hidden = signal<string[] | null>(this.data.hidden);

  private readonly today = todayIso();

  readonly modules = computed(() => {
    const byTitle = new Map<string, RaplaLecture[]>();
    for (const lecture of this.lectures()) {
      const list = byTitle.get(lecture.title) ?? [];
      list.push(lecture);
      byTitle.set(lecture.title, list);
    }
    const hidden = this.hidden();
    return [...byTitle.entries()]
      .map(([title, list]) => {
        const upcoming = list.filter((l) => l.date >= this.today);
        const next = upcoming[0] ?? list[list.length - 1];
        return {
          title,
          on: lectureCounts(title, hidden),
          count: list.length,
          next: `${upcoming.length ? 'nächste' : 'zuletzt'} ${dayFormat.format(new Date(`${next.date}T12:00:00`))} ${next.start}`,
          sort: upcoming.length ? `0${next.date}${next.start}` : `1${next.date}${next.start}`,
        };
      })
      .sort((a, b) => a.sort.localeCompare(b.sort));
  });

  readonly activeCount = computed(() => this.modules().filter((m) => m.on).length);

  // Nächste Tage mit Vorlesung: wann die Meldungen kommen
  readonly days = computed(() => {
    const hidden = this.hidden();
    const dates = [...new Set(this.lectures().map((l) => l.date))]
      .filter((d) => d >= this.today)
      .sort();
    return dates
      .map((date) => {
        const weekday = ((new Date(`${date}T12:00:00`).getDay() + 6) % 7) + 1;
        const checks = lectureChecks(this.lectures(), date, weekday, hidden, this.data.lead);
        const there = checks.find((c) => !c.schedule.reverse);
        const back = checks.find((c) => c.schedule.reverse);
        if (!back) return null;
        const first = there?.lecture ?? back.lecture;
        return {
          date,
          label: dayFormat.format(new Date(`${date}T12:00:00`)),
          there: there ? there.schedule.time : null,
          first: `${first.start} ${first.title}`,
          back: back.schedule.time,
        };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null)
      .slice(0, 8);
  });

  ngOnInit(): void {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set('');
    const result = await this.service.rapla(this.data.url);
    this.loading.set(false);
    if (result.ok) this.lectures.set(result.value);
    else this.error.set(result.message);
  }

  toggle(title: string): void {
    // Erste eigene Auswahl: vom Standard ausgehen (was er ausblendet, bleibt aus)
    const titles = [...new Set(this.lectures().map((l) => l.title))];
    const current = this.hidden() ?? titles.filter((t) => SKIP_LECTURE.test(t));
    const next = current.includes(title) ? current.filter((t) => t !== title) : [...current, title];
    this.set(next);
  }

  all(on: boolean): void {
    this.set(on ? [] : [...new Set(this.lectures().map((l) => l.title))]);
  }

  private set(hidden: string[]): void {
    this.hidden.set(hidden);
    this.data.change(hidden);
  }
}
