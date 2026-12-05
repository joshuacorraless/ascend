import type { ExerciseSessionSummary } from '@/lib/domain';
import type { SetLog, WorkoutSession } from '@/lib/schema';

/** Scope before calculating records: the same exercise can belong to several routines. */
export function selectExerciseProgress(
  sets: SetLog[],
  sessions: WorkoutSession[],
  exerciseId: string,
  routineId?: string,
) {
  const eligible = sessions
    .filter(
      (session) =>
        session.status === 'completed' && (!routineId || session.routineId === routineId),
    )
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  const ids = new Set(eligible.map((session) => session.id));
  const scoped = sets.filter((set) => set.exerciseId === exerciseId && ids.has(set.sessionId));
  const recorded = new Set(
    scoped
      .filter((set) => set.completed && set.setType !== 'calentamiento')
      .map((set) => set.sessionId),
  );
  return {
    sets: scoped,
    sessionDates: new Map(
      eligible
        .filter((session) => recorded.has(session.id))
        .map((session) => [session.id, session.localDate]),
    ),
    sessionStarts: new Map(
      eligible
        .filter((session) => recorded.has(session.id))
        .map((session) => [session.id, session.startedAt]),
    ),
    sessionCount: recorded.size,
  };
}

export type OverloadTrend = 'up' | 'down' | 'same';

export interface OverloadSummary {
  /** Fuerza estimada (1RM) si hay peso; si es con peso corporal, mejor serie en reps. */
  metric: 'oneRm' | 'reps';
  /** Valor por sesión, de la más antigua a la más reciente. */
  series: number[];
  /** Cambio relativo entre la primera y la última sesión (0.12 = +12 %). */
  change: number | undefined;
  /** Última sesión frente a la anterior. */
  trend: OverloadTrend | undefined;
}

// Por debajo de este margen relativo, dos sesiones se consideran iguales.
const SAME_MARGIN = 0.005;

/** Sobrecarga progresiva de un ejercicio a partir de sus resúmenes (más reciente primero). */
export function overloadSummary(history: ExerciseSessionSummary[]): OverloadSummary | undefined {
  if (history.length === 0) return undefined;
  const ordered = [...history].reverse();
  const metric = ordered.some((s) => s.estOneRm > 0) ? 'oneRm' : 'reps';
  const series = ordered.map((s) =>
    metric === 'oneRm' ? s.estOneRm : Math.max(...s.sets.map((set) => set.reps)),
  );
  const first = series[0]!;
  const last = series.at(-1)!;
  const previous = series.at(-2);
  const relative = (a: number, b: number) => (b > 0 ? (a - b) / b : 0);
  const trendOf = (delta: number): OverloadTrend =>
    delta > SAME_MARGIN ? 'up' : delta < -SAME_MARGIN ? 'down' : 'same';
  return {
    metric,
    series,
    change: series.length > 1 && first > 0 ? relative(last, first) : undefined,
    trend: previous === undefined ? undefined : trendOf(relative(last, previous)),
  };
}

export const formatChange = (change: number) => {
  const pct = Math.round(change * 100);
  return `${pct > 0 ? '+' : ''}${pct} %`;
};

export const changeColor = (change: number | undefined) =>
  change === undefined || Math.abs(change) < SAME_MARGIN
    ? 'text-ink-muted'
    : change > 0
      ? 'text-brand-500'
      : 'text-danger-400';
