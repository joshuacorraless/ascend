import type { SleepEntry } from '@/lib/schema';

const DAY = 24 * 60;
/** Rango de sueño recomendado para adultos (horas). */
export const SLEEP_RECOMMENDED_HOURS = { min: 7, max: 9 } as const;

function toMinutes(clock: string): number {
  const [h = 0, m = 0] = clock.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToClock(minutes: number): string {
  const m = ((Math.round(minutes) % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** "7 h 05 min" */
export function formatSleepDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** Minutos dormidos; si la hora de despertar es menor, la noche cruzó la medianoche. */
export function sleepMinutes(bedtime: string, wakeTime: string): number {
  return (toMinutes(wakeTime) - toMinutes(bedtime) + DAY) % DAY;
}

// Las horas de dormir se promedian alrededor de la medianoche: 23:30 cuenta como -30, no como 1410.
function bedtimeOffset(clock: string): number {
  const m = toMinutes(clock);
  return m >= 12 * 60 ? m - DAY : m;
}

export interface SleepStats {
  nights: number;
  averageMinutes: number;
  averageBedtime: string;
  averageWakeTime: string;
  /** Desviación media de la hora de dormir respecto a su promedio, en minutos. */
  bedtimeVariation: number;
  /** Noches dentro del rango recomendado. */
  nightsInRange: number;
}

export function sleepStats(entries: SleepEntry[]): SleepStats | undefined {
  if (entries.length === 0) return undefined;
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  const durations = entries.map((e) => sleepMinutes(e.bedtime, e.wakeTime));
  const bedtimes = entries.map((e) => bedtimeOffset(e.bedtime));
  const avgBed = mean(bedtimes);
  const { min, max } = SLEEP_RECOMMENDED_HOURS;
  return {
    nights: entries.length,
    averageMinutes: Math.round(mean(durations)),
    averageBedtime: minutesToClock(avgBed),
    averageWakeTime: minutesToClock(mean(entries.map((e) => toMinutes(e.wakeTime)))),
    bedtimeVariation: Math.round(mean(bedtimes.map((b) => Math.abs(b - avgBed)))),
    nightsInRange: durations.filter((d) => d >= min * 60 && d <= max * 60).length,
  };
}
