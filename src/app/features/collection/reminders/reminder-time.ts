const two = (value: number) => String(value).padStart(2, '0');

// Lokales Datum und Uhrzeit wie in den Eingabefeldern (JJJJ-MM-TT, HH:MM)
export const dateValue = (date: Date) =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const timeValue = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`;

export function toDate(date: string, time: string): Date | null {
  const value = new Date(`${date}T${time}`);
  return date && time && !Number.isNaN(value.getTime()) ? value : null;
}

function dayAt(now: Date, days: number, hours: number): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hours);
}

/** Schnellauswahl; „Heute Abend“ nur, solange 18 Uhr noch kommt. */
export function quickTimes(now: Date): { label: string; due: Date }[] {
  const evening = dayAt(now, 0, 18);
  // Auf die volle Minute aufrunden, die Felder kennen keine Sekunden
  const later = (minutes: number) =>
    new Date(Math.ceil(now.getTime() / 60_000) * 60_000 + minutes * 60_000);
  return [
    { label: 'In 10 Min.', due: later(10) },
    { label: 'In 1 Std.', due: later(60) },
    ...(evening > now ? [{ label: 'Heute 18 Uhr', due: evening }] : []),
    { label: 'Morgen 8 Uhr', due: dayAt(now, 1, 8) },
    { label: 'Morgen 12 Uhr', due: dayAt(now, 1, 12) },
  ];
}

/** „heute, 12:00 Uhr“, „morgen, 08:00 Uhr“ oder „Fr., 2. Jan., 08:00 Uhr“. */
export function dueLabel(due: Date, now: Date): string {
  const days = Math.round((dayAt(due, 0, 0).getTime() - dayAt(now, 0, 0).getTime()) / 86_400_000);
  const day =
    days === 0
      ? 'heute'
      : days === 1
        ? 'morgen'
        : due.toLocaleDateString('de-DE', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            ...(due.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
          });
  return `${day}, ${timeValue(due)} Uhr`;
}

/** Nächster Termin für eine Ankunftszeit ohne Datum: heute, sonst morgen, wenn es zu spät ist. */
export function nextDeparture(
  arrival: string,
  minutesBefore: number,
  now: Date,
): { due: Date; arrival: Date } | null {
  const today = toDate(dateValue(now), arrival);
  if (!today) return null;
  for (const days of [0, 1, 2]) {
    const target = new Date(today);
    target.setDate(target.getDate() + days);
    const due = new Date(target.getTime() - minutesBefore * 60_000);
    if (due > now) return { due, arrival: target };
  }
  return null;
}
