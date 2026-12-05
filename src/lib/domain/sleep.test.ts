import { describe, expect, it } from 'vitest';
import { formatSleepDuration, minutesToClock, sleepMinutes, sleepStats } from './sleep';
import type { SleepEntry } from '@/lib/schema';

const night = (localDate: string, bedtime: string, wakeTime: string): SleepEntry => ({
  id: localDate,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  localDate,
  bedtime,
  wakeTime,
});

describe('sueño', () => {
  it('calcula la duración cruzando la medianoche', () => {
    expect(sleepMinutes('23:30', '07:00')).toBe(450);
    expect(sleepMinutes('01:15', '08:45')).toBe(450);
    expect(sleepMinutes('14:00', '15:30')).toBe(90);
  });

  it('promedia la hora de dormir alrededor de la medianoche', () => {
    const stats = sleepStats([
      night('2026-12-01', '23:30', '07:00'),
      night('2026-12-02', '00:30', '07:30'),
    ])!;
    expect(stats.averageBedtime).toBe('00:00');
    expect(stats.averageWakeTime).toBe('07:15');
    expect(stats.averageMinutes).toBe(435);
    expect(stats.bedtimeVariation).toBe(30);
    expect(stats.nightsInRange).toBe(2);
  });

  it('cuenta solo las noches dentro de 7 a 9 horas', () => {
    const stats = sleepStats([
      night('2026-12-01', '01:00', '06:00'),
      night('2026-12-02', '22:00', '06:30'),
    ])!;
    expect(stats.nightsInRange).toBe(1);
  });

  it('formatea duraciones y horas', () => {
    expect(formatSleepDuration(425)).toBe('7 h 05 min');
    expect(minutesToClock(-30)).toBe('23:30');
    expect(sleepStats([])).toBeUndefined();
  });
});
