export interface ArrivalPlannerSettings {
  travelMinutes: number;
  trafficBufferMinutes: number;
  preparationMinutes: number;
  // Zeile „Ins Bett gehen“ (Wecker minus Schlafdauer); fehlt es, an und 8 h
  showBedtime?: boolean;
  sleepHours?: number;
  // Nur Admins: Rapla-Link (DHBW) für die Ansicht „Uni“ und wie früh man vor der Vorlesung da sein will
  raplaUrl?: string;
  lectureEarlyMinutes?: number;
  // Titel, die nicht als Vorlesung zählen (z. B. „Freie Zeit …“); fehlt die Liste, gilt SKIP_LECTURE
  raplaIgnore?: string[];
}

// Rapla-Einträge, die standardmäßig nicht als Vorlesung zählen
export const SKIP_LECTURE =
  /freie zeit|selbststudium|tech caf|langer abend|vorlesungsfrei|feiertag|ferien|urlaub|reserviert/i;

export const DEFAULT_ARRIVAL_PLANNER_SETTINGS: ArrivalPlannerSettings = {
  travelMinutes: 30,
  trafficBufferMinutes: 15,
  preparationMinutes: 30,
  showBedtime: true,
  sleepHours: 8,
};

export const DEFAULT_SLEEP_HOURS = 8;

export const validSleepHours = (value: unknown): value is number =>
  typeof value === 'number' && value >= 1 && value <= 14 && Number.isInteger(value * 4);

// „8 h“, „7,5 h“
export const formatSleepHours = (hours: number) => `${String(hours).replace('.', ',')} h`;
