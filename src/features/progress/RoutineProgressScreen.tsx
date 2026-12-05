import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { EmptyState } from '@/components/ui/EmptyState';
import { BackButton } from '@/components/ui/BackButton';
import { Caret } from '@/components/ui/Caret';
import { Sparkline } from '@/components/ui/Sparkline';
import { exerciseSessionSummaries } from '@/lib/domain';
import { useRoutineProgress } from './useRoutineProgress';
import { changeColor, formatChange, overloadSummary, type OverloadSummary } from './progressData';
import { MUSCLE_LABELS } from '@/features/training/constants';
import { useSettings } from '@/app/providers/settings';
import { getRepositories } from '@/lib/repositories';
import { WEEKDAY_LABELS, formatKeyRelative } from '@/lib/datetime';
import { round, weightToDisplay } from '@/lib/units';
import { PALETTE } from '@/lib/palette';
import type { Exercise } from '@/lib/schema';

export function RoutineProgressScreen() {
  const { routineId = '' } = useParams();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const unit = settings.weightUnit;

  const data = useRoutineProgress(routineId);
  const exercises = useLiveQuery(
    () => getRepositories().exercises.list({ includeArchived: true }),
    [],
    [] as Exercise[],
  );
  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises]);

  const rows = useMemo(() => {
    if (!data?.routine) return [];
    const ordered = [...data.routine.exercises]
      .sort((a, b) => a.order - b.order)
      .map((e) => e.exerciseId);
    // Ejercicios que ya no están en el plan pero sí en el historial de esta rutina.
    for (const set of data.sessions.flatMap((s) => s.sets)) {
      if (set.completed && set.setType !== 'calentamiento' && !ordered.includes(set.exerciseId)) {
        ordered.push(set.exerciseId);
      }
    }
    const dates = new Map(data.sessions.map((s) => [s.session.id, s.session.localDate]));
    const starts = new Map(data.sessions.map((s) => [s.session.id, s.session.startedAt]));
    const allSets = data.sessions.flatMap((s) => s.sets);
    return ordered.map((exerciseId) => {
      const history = exerciseSessionSummaries(
        allSets.filter((s) => s.exerciseId === exerciseId),
        dates,
        settings.oneRmFormula,
        starts,
      );
      return { exerciseId, last: history[0], overload: overloadSummary(history) };
    });
  }, [data, settings.oneRmFormula]);

  if (data === undefined) {
    return <p className="py-20 text-center text-sm text-ink-muted">Cargando…</p>;
  }
  if (!data.routine) {
    return (
      <div className="space-y-5">
        <BackButton to="/progreso" label="Progreso" />
        <EmptyState
          title="Rutina no encontrada"
          description="Puede que se haya archivado o eliminado."
        />
      </div>
    );
  }

  const routine = data.routine;
  const compared = rows.filter((r) => r.overload?.change !== undefined);
  const average = compared.length
    ? compared.reduce((sum, r) => sum + r.overload!.change!, 0) / compared.length
    : undefined;
  const count = (trend: OverloadSummary['trend']) =>
    rows.filter((r) => r.overload?.trend === trend).length;

  return (
    <div className="space-y-5">
      <BackButton to="/progreso" label="Progreso" />

      <header>
        <h1 className="text-3xl font-bold text-ink">{routine.name}</h1>
        {routine.daysOfWeek.length > 0 && (
          <p className="mt-1 text-base text-ink-muted">
            {routine.daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(' · ')}
          </p>
        )}
      </header>

      <section className="card space-y-5">
        <div>
          <p className="text-sm text-ink-muted">Sobrecarga progresiva</p>
          {average === undefined ? (
            <p className="mt-1 text-base text-ink">
              Con dos sesiones de esta rutina verás cuánto subió cada ejercicio.
            </p>
          ) : (
            <>
              <p
                className={`nums mt-1 text-[2rem] font-semibold leading-tight ${changeColor(average)}`}
              >
                {formatChange(average)}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                Fuerza estimada desde la primera sesión, promedio de {compared.length} ejercicio
                {compared.length === 1 ? '' : 's'}.
              </p>
            </>
          )}
        </div>
        {average !== undefined && (
          <div className="grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
            <Stat label="Subieron" value={count('up')} className="text-success" />
            <Stat label="Igual" value={count('same')} className="text-ink" />
            <Stat label="Bajaron" value={count('down')} className="text-danger-400" />
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
          <Stat label="Sesiones" value={data.sessionCount} />
          <Stat label="Por semana" value={data.perWeek} />
          <Stat
            label="Última"
            value={data.lastDate ? formatKeyRelative(data.lastDate, settings.timeZone) : '—'}
          />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-base font-semibold text-ink">Ejercicios</h2>
        {rows.length === 0 ? (
          <p className="px-1 text-sm text-ink-muted">Esta rutina no tiene ejercicios.</p>
        ) : (
          <ul className="card-flush divide-y divide-line">
            {rows.map(({ exerciseId, last, overload }) => {
              const ex = exById.get(exerciseId);
              const change = overload?.change;
              return (
                <li key={exerciseId}>
                  <button
                    onClick={() =>
                      navigate(`/progreso/rutina/${routineId}/ejercicio/${exerciseId}`)
                    }
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition active:bg-white/[0.04]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-medium text-ink">
                        {ex?.name ?? 'Ejercicio anterior'}
                      </p>
                      <p className="nums truncate text-sm text-ink-muted">
                        {last
                          ? `${last.sets
                              .map(
                                (s) => `${round(weightToDisplay(s.weightKg, unit), 1)}×${s.reps}`,
                              )
                              .join(' · ')} ${unit}`
                          : ex
                            ? `${MUSCLE_LABELS[ex.primaryMuscle]} · sin registros`
                            : 'Sin registros'}
                      </p>
                    </div>
                    {overload && overload.series.length > 1 && (
                      <div className="flex shrink-0 flex-col items-end gap-0.5">
                        <Sparkline
                          values={overload.series}
                          color={
                            change !== undefined && change < -0.005
                              ? PALETTE.negative
                              : PALETTE.positive
                          }
                        />
                        {change !== undefined && (
                          <span className={`nums text-xs font-semibold ${changeColor(change)}`}>
                            {formatChange(change)}
                          </span>
                        )}
                      </div>
                    )}
                    <Caret dir="right" className="shrink-0 text-ink-faint" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  className = 'text-ink',
}: {
  label: string;
  value: string | number;
  className?: string;
}) {
  return (
    <div>
      <p className={`nums text-xl font-semibold ${className}`}>{value}</p>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  );
}
