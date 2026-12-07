import { Component, computed, effect, inject, signal } from '@angular/core';
import { MatBottomSheet } from '@angular/material/bottom-sheet';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import trackData from '../tracks.json';
import { SessionService } from '../../../../services/session.service';
import { AppErrorService } from '../../../../services/app-error.service';
import {
  F1StrategyOverridesService,
  TrackEditValues,
  TrackOverrides,
} from '../f1-strategy-overrides.service';
import { baseRaceSetup, compareSetups, SetupKind, TrackSetups } from '../setup.model';
import { EditTrackDialog } from './edit-track-dialog';
import { SetupPasteResult, SetupPasteSheet, SetupPasteSheetData } from './setup-paste-sheet';
import { TrackInfoSheet, TrackInfoSheetData } from './track-info-sheet';

interface Track {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  circuit: string;
  aero: string;
  differential: string;
  suspension_geometry: string;
  suspension: string;
  brakes: string;
  tires_quali: string;
  tires_race: string;
  compounds: string;
  strategy_50: string[];
  fuel_50: string | null;
  laps_50: number;
  good_quali_time: string | null;
  notes: string;
  creation_date: string;
}

interface TrackData {
  tracks: Track[];
}

@Component({
  selector: 'app-detailed-view',
  imports: [MatDialogModule, MatIcon, RouterLink],
  templateUrl: './detailed-view.html',
  styleUrl: './detailed-view.scss',
})
export class DetailedView {
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly bottomSheet = inject(MatBottomSheet);
  private readonly appErrors = inject(AppErrorService);
  readonly session = inject(SessionService);
  private readonly overridesService = inject(F1StrategyOverridesService);
  private readonly overrides = signal<TrackOverrides>({});
  readonly baseTrack = (trackData as TrackData).tracks.find(
    (item) => item.id === this.route.snapshot.paramMap.get('trackId'),
  );
  readonly track = computed(() => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { setups, ...values } = this.overrides();
    return this.baseTrack ? { ...this.baseTrack, ...values } : undefined;
  });
  // Persönliche Setups aus Discord: jeder Angemeldete hat eigene (RLS: nur die eigene Zeile)
  // Ohne eigenes Renn-Setup steht dort das Basis-Setup der Strecke
  private readonly ownSetups = computed<TrackSetups>(() => this.overrides().setups ?? {});
  readonly setups = computed<TrackSetups>(() => ({
    race: this.baseTrack ? baseRaceSetup(this.baseTrack) : undefined,
    ...this.ownSetups(),
  }));
  readonly setupRows = computed(() => compareSetups(this.setups()));
  readonly setupKinds: { key: SetupKind; label: string }[] = [
    { key: 'quali', label: 'Qualifying' },
    { key: 'race', label: 'Rennen' },
  ];

  stand(updatedAt: string): string {
    return new Date(updatedAt).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  }

  constructor() {
    effect((onCleanup) => {
      if (!this.session.initialized()) {
        return;
      }

      const userId = this.session.user()?.id;
      const trackId = this.baseTrack?.id;
      if (!userId || !trackId) {
        this.overrides.set({});
        return;
      }

      let active = true;
      onCleanup(() => (active = false));
      void this.overridesService.getOverrides(userId, trackId).then((overrides) => {
        if (active) {
          this.overrides.set(overrides);
        }
      });
    });
  }

  isOverridden(field: keyof TrackEditValues): boolean {
    return Object.hasOwn(this.overrides(), field);
  }

  openEditDialog(track: Track): void {
    const userId = this.session.user()?.id ?? null;
    const baseValues: TrackEditValues = {
      fuel_50: this.baseTrack?.fuel_50 ?? null,
      good_quali_time: this.baseTrack?.good_quali_time ?? null,
      notes: this.baseTrack?.notes ?? '',
    };
    const dialogRef = this.dialog.open(EditTrackDialog, {
      width: 'min(92vw, 440px)',
      data: {
        trackId: track.id,
        country: track.country,
        countryCode: track.countryCode,
        userId,
        baseValues,
        values: {
          ...baseValues,
          ...this.overrides(),
        },
        setups: this.overrides().setups,
      },
    });

    dialogRef.afterClosed().subscribe((overrides: TrackOverrides | undefined) => {
      if (overrides) {
        this.overrides.set(overrides);
      }
    });
  }

  openSetupSheet(
    kind: SetupKind = this.ownSetups().quali && !this.ownSetups().race ? 'race' : 'quali',
  ): void {
    const userId = this.session.user()?.id;
    const trackId = this.baseTrack?.id;
    if (!userId || !trackId) return;

    this.bottomSheet
      .open<SetupPasteSheet, SetupPasteSheetData, SetupPasteResult>(SetupPasteSheet, {
        data: {
          country: this.baseTrack?.country ?? '',
          kind,
          existing: { quali: !!this.ownSetups().quali, race: !!this.ownSetups().race },
        },
        panelClass: 'app-sheet-panel',
        backdropClass: 'app-sheet-backdrop',
        ariaLabel: 'Setup einfügen',
      })
      .afterDismissed()
      .subscribe((result) => {
        if (result) void this.saveSetup(userId, trackId, result);
      });
  }

  // Optimistisch anzeigen, bei Fehler zurück
  private async saveSetup(
    userId: string,
    trackId: string,
    result: SetupPasteResult,
  ): Promise<void> {
    const previous = this.overrides();
    const setups: TrackSetups = { ...previous.setups };
    if (result.setup) setups[result.kind] = result.setup;
    else delete setups[result.kind];
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { setups: _old, ...rest } = previous;
    const next: TrackOverrides = Object.keys(setups).length ? { ...rest, setups } : rest;

    this.overrides.set(next);
    try {
      await this.overridesService.saveOverrides(userId, trackId, next);
    } catch (error) {
      console.error('Setup konnte nicht gespeichert werden.', error);
      this.overrides.set(previous);
      this.appErrors.report(
        'Das Setup konnte nicht gespeichert werden. Bitte versuche es erneut.',
        {
          title: 'Setup nicht gespeichert',
        },
      );
    }
  }

  openInfoSheet(track: Track): void {
    this.bottomSheet.open<TrackInfoSheet, TrackInfoSheetData>(TrackInfoSheet, {
      data: {
        country: track.country,
        laps: track.laps_50,
        qualiTime: track.good_quali_time,
        qualiTimeOwn: this.isOverridden('good_quali_time'),
        compounds: track.compounds,
      },
      panelClass: 'app-sheet-panel',
      backdropClass: 'app-sheet-backdrop',
      ariaLabel: 'Allgemeine Infos',
    });
  }

  formatStrategy(strategy: string): string {
    const compounds = strategy.match(/^[MHS]+(?:\/[MHS]+)*/)?.[0];
    return compounds
      ? compounds
          .split('/')
          .map((compound) => this.formatCompounds(compound))
          .join(' / ')
      : strategy;
  }

  formatStops(strategy: string): string[] {
    const stops = strategy.match(/^[MHS]+(?:\/[MHS]+)*\s+(.+)$/)?.[1];
    if (!stops || stops.includes('for ')) {
      return stops ? [stops] : [];
    }

    return stops.split(',').map((stop) => stop.trim().replace(/-/g, '–'));
  }

  private formatCompounds(compounds: string): string {
    const tireNames: Record<string, string> = {
      S: 'Soft',
      M: 'Medium',
      H: 'Hard',
    };

    return compounds
      .split('')
      .map((tire) => tireNames[tire])
      .join(' → ');
  }
}
