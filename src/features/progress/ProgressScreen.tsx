import { useMemo, useState } from 'react';
import { PALETTE } from '@/lib/palette';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SimpleLineChart } from '@/components/ui/SimpleLineChart';
import { EmptyState } from '@/components/ui/EmptyState';
import { Caret } from '@/components/ui/Caret';
import { ProgressCalendar } from './ProgressCalendar';
import { useSettings } from '@/app/providers/settings';
import { useToday } from '@/app/hooks/useToday';
import { getRepositories } from '@/lib/repositories';
import { bodyWeightStats, withMovingAverage } from '@/lib/domain';
import { WEEKDAY_LABELS, formatKeyRelative, formatKeyShort, diffDaysKeys } from '@/lib/datetime';
import { round, weightToDisplay } from '@/lib/units';
import { cn } from '@/lib/cn';
import type { BodyWeightEntry } from '@/lib/schema';

interface RoutineStat {
  count: number;
  last?: string;
}

export function ProgressScreen() {
  const [tab, setTab] = useState<'entreno' | 'peso' | 'dias'>('entreno');
  return (
    <div className="space-y-5">
      <PageHeader
        title="Progreso"
        subtitle="Basado en sobrecarga progresiva: más peso o más repeticiones."
      />
      <SegmentedControl
        stretch
        value={tab}
        onChange={setTab}
        options={[
          { value: 'entreno', label: 'Entreno' },
          { value: 'peso', label: 'Peso' },
          { value: 'dias', label: 'Calendario' },
        ]}
      />
      {tab === 'entreno' && <TrainingProgress />}
      {tab === 'peso' && <BodyWeightProgress />}
      {tab === 'dias' && <ProgressCalendar />}
    </div>
  );
}

function TrainingProgress() {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { dateKey, weekday } = useToday();

  const data = useLiveQuery(async () => {
    const repos = getRepositories();
    const routines = await repos.routines.list();
    const sessions = await repos.workout.listSessions();
    const byRoutine = new Map<string, RoutineStat>();
    for (const s of sessions) {
      if (!s.routineId) continue;
      const cur = byRoutine.get(s.routineId) ?? { count: 0 };
      cur.count += 1;
      if (!cur.last) cur.last = s.localDate; // sessions vienen descendentes
      byRoutine.set(s.routineId, cur);
    }
    const recent = sessions.filter((s) => {
      const age = diffDaysKeys(dateKey, s.localDate);
      return age >= 0 && age < 28;
    });
    return {
      routines: [...routines].sort((a, b) => {
        const firstDay = (days: number[]) => Math.min(...days.map((day) => (day + 6) % 7), 7);
        return (
          firstDay(a.daysOfWeek) - firstDay(b.daysOfWeek) || a.name.localeCompare(b.name, 'es')
        );
      }),
      byRoutine,
      recentCount: recent.length,
    };
  }, [dateKey]);

  const routines = data?.routines ?? [];

  if (data && routines.length === 0) {
    return (
      <EmptyState
        title="Sin rutinas todavía"
        description="Crea o importa una rutina en Gym para ver su progreso aquí."
        action={
          <Link to="/entrenamiento" className="btn-primary">
            Ir a Gym
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <section className="card">
        <p className="text-sm text-ink-muted">Últimas 4 semanas</p>
        <p className="nums mt-1 text-3xl font-bold text-ink">
          {data?.recentCount ?? 0}
          <span className="ml-2 text-base font-medium text-ink-muted">
            entrenamiento{data?.recentCount === 1 ? '' : 's'}
          </span>
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="px-1 text-base font-semibold text-ink">Rutinas</h2>
        <ul className="card-flush divide-y divide-line">
          {routines.map((r) => {
            const stat = data?.byRoutine.get(r.id);
            const today = r.daysOfWeek.includes(weekday);
            const days = [...r.daysOfWeek].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
            return (
              <li key={r.id}>
                <button
                  onClick={() => navigate(`/progreso/rutina/${r.id}`)}
                  className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition active:bg-white/[0.04]"
                >
                  <span
                    className={cn(
                      'w-9 shrink-0 text-sm font-semibold',
                      today ? 'text-brand-500' : 'text-ink-muted',
                    )}
                  >
                    {today
                      ? WEEKDAY_LABELS[weekday]
                      : days.length > 0
                        ? WEEKDAY_LABELS[days[0]!]
                        : '—'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium text-ink">{r.name}</p>
                    <p className="nums truncate text-sm text-ink-muted">
                      {today
                        ? 'Hoy · '
                        : days.length > 1
                          ? `${days.map((d) => WEEKDAY_LABELS[d]).join(' ')} · `
                          : ''}
                      {stat
                        ? `${stat.count} ${stat.count === 1 ? 'sesión' : 'sesiones'} · última ${formatKeyRelative(stat.last ?? '', settings.timeZone).toLowerCase()}`
                        : `${r.exercises.length} ejercicios · sin sesiones`}
                    </p>
                  </div>
                  <Caret dir="right" className="shrink-0 text-ink-faint" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function BodyWeightProgress() {
  const { settings } = useSettings();
  const entries = useLiveQuery(
    () => getRepositories().bodyWeight.list(),
    [],
    [] as BodyWeightEntry[],
  );
  const list = useMemo(() => entries ?? [], [entries]);
  const unit = settings.weightUnit;

  const stats = useMemo(() => bodyWeightStats(list), [list]);
  const dataPoints = useMemo(
    () =>
      withMovingAverage(list).map((p) => ({
        date: p.date,
        peso: round(weightToDisplay(p.weightKg, unit), 1),
        media: round(weightToDisplay(p.averageKg, unit), 1),
      })),
    [list, unit],
  );

  if (list.length === 0) {
    return (
      <EmptyState
        title="Sin registros de peso"
        description="Registra tu peso para ver tu tendencia."
        action={
          <Link to="/peso" className="btn-primary">
            Ir a peso corporal
          </Link>
        }
      />
    );
  }

  const fmtDelta = (kg: number) =>
    `${kg > 0 ? '+' : ''}${round(weightToDisplay(kg, unit), 1)} ${unit}`;

  return (
    <div className="space-y-3">
      <section className="card grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="eyebrow">Actual</p>
          <p className="nums mt-1 font-semibold text-ink">
            {stats.current !== undefined
              ? `${round(weightToDisplay(stats.current, unit), 1)} ${unit}`
              : '—'}
          </p>
        </div>
        <div>
          <p className="eyebrow">7 días</p>
          <p className="nums mt-1 font-semibold text-ink">{fmtDelta(stats.weeklyChange)}</p>
        </div>
        <div>
          <p className="eyebrow">Total</p>
          <p className="nums mt-1 font-semibold text-ink">{fmtDelta(stats.totalChange)}</p>
        </div>
      </section>

      {dataPoints.length >= 2 && (
        <section className="card">
          <SimpleLineChart
            data={dataPoints}
            xKey="date"
            xFormatter={formatKeyShort}
            unit={` ${unit}`}
            lines={[
              { key: 'peso', name: 'Peso', color: PALETTE.weight },
              { key: 'media', name: 'Media 7d', color: PALETTE.neutral, dashed: true },
            ]}
          />
        </section>
      )}

      <Link to="/peso" className="btn-secondary w-full">
        Ver historial completo
      </Link>
    </div>
  );
}
