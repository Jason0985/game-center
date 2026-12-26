import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import changelog from '../../../../CHANGELOG.md' with { loader: 'text' };
import { BackLink } from '../../ui/back-link';
import { groupReleases, parseChangelog } from './changelog.model';

// Alle Minor-Versionen aus CHANGELOG.md: oben zum Durchwischen, darunter die gewählte (anfangs die
// neueste) als Kurzfassung und ihre einzelnen Updates zum Aufklappen
@Component({
  selector: 'app-changelog',
  imports: [BackLink, MatIconModule, NgTemplateOutlet],
  templateUrl: './changelog.html',
  styleUrl: './changelog.scss',
})
export class Changelog {
  private readonly injector = inject(Injector);
  private readonly strip = viewChild.required<ElementRef<HTMLElement>>('strip');
  readonly groups = groupReleases(parseChangelog(changelog));
  readonly index = signal(0);
  readonly group = computed(() => this.groups[this.index()]);

  // Sprungmarken, damit man nicht über hundert Karten wischen muss
  readonly eras = [
    { label: 'Version 6', from: 0 },
    { label: 'Version 5', from: this.firstOf('5.') },
    { label: 'Anfänge', from: this.firstOf('3.') },
  ];
  readonly era = computed(() => this.eras.filter((era) => this.index() >= era.from).length - 1);

  select(index: number): void {
    if (!this.groups[index]) return;
    this.index.set(index);
    afterNextRender(() => this.center(index), { injector: this.injector });
  }

  // Nur die Leiste bewegen; scrollIntoView würde auch die Seite verschieben
  private center(index: number): void {
    const strip = this.strip().nativeElement;
    const card = strip.children[index] as HTMLElement;
    strip.scrollTo?.({
      left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }

  private firstOf(prefix: string): number {
    return this.groups.findIndex((group) => group.version.startsWith(prefix));
  }
}
