import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SimpleLineChart } from '@/components/ui/SimpleLineChart';
import { EmptyState } from '@/components/ui/EmptyState';
import { BackButton } from '@/components/ui/BackButton';
import { useExerciseProgress } from './useExerciseProgress';
import { useSettings } from '@/app/providers/settings';
import { useToday } from '@/app/hooks/useToday';
import { getRepositories } from '@/lib/repositories';
import { addDaysToKey, formatKeyRelative, formatKeyShort, localTime } from '@/lib/datetime';
import { formatWeight } from '@/lib/units';
import { exerciseSessionSummaries } from '@/lib/domain';
import { sideLabels } from '@/features/training/constants';
import { changeColor, formatChange, overloadSummary, type OverloadSummary } from './progressData';
import {
  buildSetSessions,
  compareSessionSets,
  setChartData,
  type SetChange,
  type SetSession,
} from './setPerformance';
import type { SetLog, WeightUnit } from '@/lib/schema';

type Side = NonNullable<SetLog['side']>;

const COLORS = ['#FF8C42', '#4DA3FF', '#FFD055', '#3FD4B6', '#FF5C8A', '#A1A1A6'];
const RANGES = [
  { value: '28', label: '4 sem' },
  { value: '84', label: '12 sem' },
  { value: 'all', label: 'Todo' },
] as const;
const CHANGES: Record<SetChange, { label: string; style: string }> = {
  progress: { label: 'Avance', style: 'text-success' },
  regress: { label: 'Retroceso', style: 'text-danger-400' },
  same: { label: 'Igual', style: 'text-ink-muted' },
  mixed: { label: 'Mixto', style: 'text-macro-carbs' },
  harder: { label: 'Más esfuerzo', style: 'text-macro-carbs' },
  new: { label: 'Nueva', style: 'text-ink-muted' },
  missing: { label: 'Sin registro', style: 'text-ink-muted' },
  ambiguous: { label: 'Revisar', style: 'text-macro-carbs' },
};

export function ExerciseDetailScreen() {
  const { exerciseId = '', routineId } = useParams();
  const { settings } = useSettings();
  const { dateKey } = useToday();
  const unit = settings.weightUnit;
  const exercise = useLiveQuery(
    () => (exerciseId ? getRepositories().exercises.get(exerciseId) : Promise.resolve(undefined)),
    [exerciseId],
  );
  const routine = useLiveQuery(
    () => (routineId ? getRepositories().routines.get(routineId) : Promise.resolve(undefined)),
    [routineId],
  );
  const progress = useExerciseProgress(exerciseId, routineId);
  const [metric, setMetric] = useState<'weight' | 'reps' | 'rir'>('weight');
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('84');
  const [selectedSet, setSelectedSet] = useState<number | 'all'>('all');
  const [side, setSide] = useState<Side>('right');
  const sided = !!progress?.sets.some((set) => set.side);
  const labels = sideLabels(exercise?.primaryMuscle);
  // In unilateral exercises each side keeps its own set numbers, so per-set views show one side.
  const sessions = useMemo(
    () =>
      progress
        ? buildSetSessions(
            sided ? progress.sets.filter((set) => set.side === side) : progress.sets,
            progress.sessionDates,
            progress.sessionStarts,
          )
        : [],
    [progress, sided, side],
  );
  const filtered = useMemo(
    () =>
      sessions.filter(
        (session) => range === 'all' || session.date >= addDaysToKey(dateKey, -Number(range) + 1),
      ),
    [sessions, range, dateKey],
  );
  const chart = useMemo(() => setChartData(filtered, metric, unit), [filtered, metric, unit]);
  const visibleNumbers =
    selectedSet === 'all'
      ? chart.numbers
      : chart.numbers.filter((number) => number === selectedSet);
  const overloadOf = useMemo(
    () => (sets: SetLog[]) =>
      progress
        ? overloadSummary(
            exerciseSessionSummaries(
              sets,
              progress.sessionDates,
              settings.oneRmFormula,
              progress.sessionStarts,
            ),
          )
        : undefined,
    [progress, settings.oneRmFormula],
  );
  const overload = useMemo(() => overloadOf(progress?.sets ?? []), [overloadOf, progress]);
  const bySide = useMemo(
    () =>
      sided && progress
        ? {
            right: overloadOf(progress.sets.filter((set) => set.side === 'right')),
            left: overloadOf(progress.sets.filter((set) => set.side === 'left')),
          }
        : undefined,
    [sided, progress, overloadOf],
  );
  const latest = sessions.at(-1);
  const previous = sessions.at(-2);
  const sessionLabel = (id: string) => {
    const session = sessions.find((entry) => entry.sessionId === id);
    return session
      ? `${formatKeyShort(session.date)}${session.startedAt ? ` · ${localTime(new Date(session.startedAt), settings.timeZone)}` : ''}`
      : '';
  };

  return (
    <div className="space-y-5">
      <BackButton
        to={routineId ? `/progreso/rutina/${routineId}` : '/progreso'}
        label={routine?.name ?? 'Progreso'}
      />
      <header>
        <h1 className="text-3xl font-bold text-ink">{exercise?.name ?? 'Ejercicio anterior'}</h1>
        <p className="mt-1 text-base text-ink-muted">
          {routineId ? (
            <>
              Solo {routine?.name ?? 'esta rutina'} ·{' '}
              <Link className="font-semibold text-ink" to={`/progreso/ejercicio/${exerciseId}`}>
                Todas las rutinas
              </Link>
            </>
          ) : (
            'Todas las rutinas'
          )}
        </p>
      </header>
      {overload && <OverloadCard overload={overload} unit={unit} />}
      {bySide && <SidesCard sides={bySide} labels={labels} unit={unit} />}
      {sided && (
        <SegmentedControl
          stretch
          value={side}
          onChange={(value) => {
            setSide(value);
            setSelectedSet('all');
          }}
          options={[
            { value: 'right', label: labels.right },
            { value: 'left', label: labels.left },
          ]}
        />
      )}
      {!progress ? (
        <p className="py-12 text-center text-sm text-ink-muted">Cargando tus series…</p>
      ) : !latest ? (
        <EmptyState
          title="Aún sin series registradas"
          description="Completa las series de este ejercicio y termina el entrenamiento para compararlas aquí."
        />
      ) : (
        <>
          <section className="card space-y-4">
            <h2 className="text-base font-semibold text-ink">Por serie</h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SegmentedControl
                size="sm"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'weight', label: `Peso (${unit})` },
                  { value: 'reps', label: 'Reps' },
                  { value: 'rir', label: 'RIR' },
                ]}
              />
              <SegmentedControl
                size="sm"
                value={range}
                onChange={(value) => {
                  setRange(value);
                  setSelectedSet('all');
                }}
                options={RANGES.map((entry) => ({ ...entry }))}
              />
            </div>
            {chart.data.length ? (
              <>
                {chart.data.some((point) =>
                  visibleNumbers.some((number) => typeof point[`set_${number}`] === 'number'),
                ) ? (
                  <SimpleLineChart
                    data={chart.data}
                    xKey="sessionId"
                    xFormatter={sessionLabel}
                    integer={metric === 'reps'}
                    unit={metric === 'weight' ? ` ${unit}` : metric === 'reps' ? ' reps' : ' RIR'}
                    connectNulls={false}
                    showDots
                    lines={visibleNumbers.map((number) => ({
                      key: `set_${number}`,
                      name: `Serie ${number}`,
                      color: COLORS[(number - 1) % COLORS.length]!,
                      dashed: number > COLORS.length,
                    }))}
                    tooltipValueFormatter={(_value, key, point) =>
                      `${point[`${key}_weight`]} ${unit} × ${point[`${key}_reps`]} reps${point[`${key}_effort`] ? ` · ${point[`${key}_effort`]}` : ''}`
                    }
                  />
                ) : (
                  <p className="py-10 text-center text-sm text-ink-muted">
                    {metric === 'rir'
                      ? 'Aún no hay RIR registrado para estas series.'
                      : 'Sin valores comparables para estas series.'}
                  </p>
                )}
                <div className="flex flex-wrap gap-2" aria-label="Series del gráfico">
                  <button
                    className={`chip ${selectedSet === 'all' ? 'chip-active' : ''}`}
                    aria-pressed={selectedSet === 'all'}
                    onClick={() => setSelectedSet('all')}
                  >
                    Todas
                  </button>
                  {chart.numbers.map((number) => (
                    <button
                      key={number}
                      className={`chip gap-2 ${selectedSet === number ? 'chip-active' : ''}`}
                      aria-pressed={selectedSet === number}
                      onClick={() => setSelectedSet(number)}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: COLORS[(number - 1) % COLORS.length] }}
                        aria-hidden
                      />
                      Serie {number}
                    </button>
                  ))}
                </div>
                {metric === 'rir' && (
                  <p className="text-xs text-ink-muted">
                    RIR: repeticiones que te quedaban en reserva.
                  </p>
                )}
              </>
            ) : (
              <p className="py-8 text-center text-sm text-ink-muted">Sin series en este rango.</p>
            )}
          </section>

          <Comparison
            current={latest}
            previous={previous}
            unit={unit}
            sessionLabel={sessionLabel}
          />

          <section className="space-y-2.5">
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-base font-semibold text-ink">Sesiones</h2>
              <span className="text-xs text-ink-muted">{sessions.length} registradas</span>
            </div>
            <ul className="space-y-3">
              {[...sessions].reverse().map((session) => (
                <li key={session.sessionId} className="card !p-4">
                  <p className="mb-3 text-sm font-semibold text-ink first-letter:uppercase">
                    {formatKeyRelative(session.date, settings.timeZone)}
                    {session.startedAt &&
                      ` · ${localTime(new Date(session.startedAt), settings.timeZone)}`}
                  </p>
                  <div className="divide-y divide-line">
                    {session.sets.map((set) => (
                      <div key={set.id} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="text-xs text-ink-muted">Serie {set.setNumber}</span>
                        <span className="nums text-right text-sm font-medium text-ink">
                          {formatWeight(set.weightKg, unit)} × {set.reps} reps
                          {(set.rir !== undefined || set.rpe !== undefined) && (
                            <span className="ml-2 text-xs font-normal text-ink-muted">
                              {set.rir !== undefined ? `RIR ${set.rir}` : `RPE ${set.rpe}`}
                            </span>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function SetValue({ set, unit }: { set: SetLog | undefined; unit: WeightUnit }) {
  if (!set) return <span className="text-ink-faint">—</span>;
  return (
    <span className="nums whitespace-nowrap">
      {formatWeight(set.weightKg, unit)}
      <span className="block text-ink-muted">
        × {set.reps} reps
        {set.rir !== undefined
          ? ` · RIR ${set.rir}`
          : set.rpe !== undefined
            ? ` · RPE ${set.rpe}`
            : ''}
      </span>
    </span>
  );
}

function Comparison({
  current,
  previous,
  unit,
  sessionLabel,
}: {
  current: SetSession;
  previous?: SetSession;
  unit: WeightUnit;
  sessionLabel: (id: string) => string;
}) {
  const rows = compareSessionSets(current, previous);
  return (
    <section className="card !px-4">
      <h2 className="text-base font-semibold text-ink">Última vs. anterior</h2>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {previous
          ? `${sessionLabel(previous.sessionId)} → ${sessionLabel(current.sessionId)}`
          : 'Tu primera referencia. La próxima sesión se comparará serie por serie.'}
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-ink-muted">
            <tr>
              <th className="pb-2 font-medium">Serie</th>
              <th className="pb-2 font-medium">Anterior</th>
              <th className="pb-2 font-medium">Última</th>
              <th className="pb-2 text-right font-medium">Cambio</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.setNumber}>
                <th className="py-3 pr-2 align-top font-medium">{row.setNumber}</th>
                <td className="py-3 pr-2 align-top">
                  <SetValue set={row.previous} unit={unit} />
                </td>
                <td className="py-3 pr-2 align-top">
                  <SetValue set={row.current} unit={unit} />
                </td>
                <td
                  className={`py-3 text-right align-top font-medium ${CHANGES[row.change].style}`}
                >
                  {CHANGES[row.change].label}
                  {row.current && row.previous && (
                    <span className="mt-1 block text-2xs font-normal text-ink-muted">
                      {row.reserveDelta === undefined
                        ? 'RIR sin comparar'
                        : row.reserveDelta === 0
                          ? 'Mismo RIR'
                          : `${row.reserveDelta > 0 ? '+' : ''}${row.reserveDelta} RIR`}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-muted">
        Avance: más peso o más reps sin bajar lo otro. Mixto: subiste usando menos reserva.
      </p>
      {rows.some((row) => row.change === 'ambiguous') && (
        <p className="mt-2 text-xs text-macro-carbs">
          Hay números de serie repetidos en una sesión; revisa el historial antes de compararlos.
        </p>
      )}
    </section>
  );
}

const TREND_LABEL = { up: 'Subió', same: 'Igual', down: 'Bajó' } as const;

function OverloadCard({ overload, unit }: { overload: OverloadSummary; unit: WeightUnit }) {
  const last = overload.series.at(-1)!;
  return (
    <section className="card">
      <p className="text-sm text-ink-muted">
        {overload.metric === 'oneRm' ? '1RM estimado' : 'Mejor serie'}
      </p>
      <p className="nums mt-1 text-[1.75rem] font-semibold leading-tight text-ink">
        {overload.metric === 'oneRm' ? formatWeight(last, unit) : `${last} reps`}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4">
        <div>
          <p className={`nums text-xl font-semibold ${changeColor(overload.change)}`}>
            {overload.change === undefined ? '—' : formatChange(overload.change)}
          </p>
          <p className="text-xs text-ink-muted">Desde la primera sesión</p>
        </div>
        <div>
          <p
            className={`text-xl font-semibold ${
              overload.trend === 'up'
                ? 'text-success'
                : overload.trend === 'down'
                  ? 'text-danger-400'
                  : 'text-ink'
            }`}
          >
            {overload.trend ? TREND_LABEL[overload.trend] : '—'}
          </p>
          <p className="text-xs text-ink-muted">Frente a la sesión anterior</p>
        </div>
      </div>
    </section>
  );
}

function SidesCard({
  sides,
  labels,
  unit,
}: {
  sides: Record<Side, OverloadSummary | undefined>;
  labels: Record<Side, string>;
  unit: WeightUnit;
}) {
  const latest = (side: Side) => sides[side]?.series.at(-1);
  const right = latest('right');
  const left = latest('left');
  const sameMetric = sides.right?.metric === sides.left?.metric;
  // Balance between sides on the latest session, as a share of the stronger one.
  let balance: string | undefined;
  if (right && left && sameMetric) {
    const gap = Math.abs(right - left) / Math.max(right, left);
    const weaker = right < left ? labels.right : labels.left;
    const stronger = right < left ? labels.left : labels.right;
    balance =
      gap < 0.03
        ? 'Ambos lados rinden parejo en la última sesión.'
        : `${weaker} rinde un ${Math.round(gap * 100)} % menos que ${stronger.toLowerCase()} en la última sesión.`;
  }
  return (
    <section className="card">
      <h2 className="text-base font-semibold text-ink">Por lado</h2>
      <div className="mt-3 grid grid-cols-2 gap-4">
        {(['right', 'left'] as const).map((side) => {
          const summary = sides[side];
          const value = latest(side);
          return (
            <div key={side}>
              <p className="text-xs text-ink-muted">{labels[side]}</p>
              <p className="nums mt-0.5 text-xl font-semibold text-ink">
                {value === undefined
                  ? '—'
                  : summary?.metric === 'oneRm'
                    ? formatWeight(value, unit)
                    : `${value} reps`}
              </p>
              <p className={`nums text-xs ${changeColor(summary?.change)}`}>
                {summary?.change === undefined
                  ? 'Sin comparación aún'
                  : `${formatChange(summary.change)} desde la primera`}
              </p>
            </div>
          );
        })}
      </div>
      {balance && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-ink-muted">{balance}</p>
      )}
    </section>
  );
}
