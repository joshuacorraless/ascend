import { describe, expect, it } from 'vitest';
import { newEntity } from '@/lib/factories';
import { personalRecords, totalVolume } from '@/lib/domain';
import type { SetLog, WorkoutSession } from '@/lib/schema';
import { overloadSummary, selectExerciseProgress } from './progressData';

const session = (
  id: string,
  routineId: string,
  status: WorkoutSession['status'] = 'completed',
) => ({
  ...newEntity<WorkoutSession>({
    routineId,
    name: routineId,
    status,
    localDate: '2026-09-22',
    startedAt: '2026-09-22T12:00:00.000Z',
  }),
  id,
});
const set = (sessionId: string, weightKg: number, patch: Partial<SetLog> = {}) =>
  newEntity<SetLog>({
    sessionId,
    exerciseId: 'pec-deck',
    exerciseLogId: sessionId,
    setNumber: 1,
    completed: true,
    setType: 'efectiva',
    weightKg,
    reps: 8,
    ...patch,
  });

describe('exercise progress scope', () => {
  it('keeps the same exercise in two routines separate for charts and records', () => {
    const sets = [
      set('push', 60),
      set('upper', 80),
      set('active', 100),
      set('push', 200, { exerciseId: 'other' }),
    ];
    const sessions = [
      session('push', 'tuesday'),
      session('upper', 'friday'),
      session('active', 'tuesday', 'active'),
    ];
    const scoped = selectExerciseProgress(sets, sessions, 'pec-deck', 'tuesday');
    expect(scoped.sessionCount).toBe(1);
    expect(personalRecords(scoped.sets).maxWeightKg).toBe(60);
    expect(totalVolume(scoped.sets)).toBe(480);
    expect([...scoped.sessionDates.keys()]).toEqual(['push']);
    expect([...scoped.sessionStarts.entries()]).toEqual([['push', '2026-09-22T12:00:00.000Z']]);
    expect(selectExerciseProgress(sets, sessions, 'pec-deck').sessionCount).toBe(2);
  });
  it('does not count empty sessions, warmups, unfinished sets or orphaned logs', () => {
    const sessions = [session('warmup', 'a'), session('unfinished', 'a'), session('empty', 'a')];
    const result = selectExerciseProgress(
      [
        set('warmup', 100, { setType: 'calentamiento' }),
        set('unfinished', 100, { completed: false }),
        set('missing', 200),
      ],
      sessions,
      'pec-deck',
      'a',
    );
    expect(result.sessionCount).toBe(0);
    expect(result.sessionDates.size).toBe(0);
    expect(result.sessionStarts.size).toBe(0);
    expect(totalVolume(result.sets)).toBe(0);
  });
});

describe('overloadSummary', () => {
  const summary = (sessionId: string, estOneRm: number, reps: number[] = [8]) => ({
    sessionId,
    date: sessionId,
    sets: reps.map((r) => set(sessionId, estOneRm ? 60 : 0, { reps: r })),
    maxWeightKg: 60,
    totalReps: reps.reduce((a, b) => a + b, 0),
    workingSets: reps.length,
    volume: 0,
    estOneRm,
  });

  it('compara la última sesión con la anterior y con la primera', () => {
    const result = overloadSummary([summary('c', 110), summary('b', 100), summary('a', 100)])!;
    expect(result.metric).toBe('oneRm');
    expect(result.series).toEqual([100, 100, 110]);
    expect(result.change).toBeCloseTo(0.1);
    expect(result.trend).toBe('up');
  });

  it('usa repeticiones cuando el ejercicio es con peso corporal', () => {
    const result = overloadSummary([summary('b', 0, [10, 12]), summary('a', 0, [12, 9])])!;
    expect(result.metric).toBe('reps');
    expect(result.series).toEqual([12, 12]);
    expect(result.trend).toBe('same');
  });

  it('no inventa tendencia con una sola sesión', () => {
    const result = overloadSummary([summary('a', 90)])!;
    expect(result.change).toBeUndefined();
    expect(result.trend).toBeUndefined();
    expect(overloadSummary([])).toBeUndefined();
  });
});
