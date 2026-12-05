import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Modal } from '@/components/ui/Modal';
import { Caret } from '@/components/ui/Caret';
import { SortableItem, SortableList } from '@/components/ui/Sortable';
import { moveItem } from '@/components/ui/sortableUtils';
import { useSettings } from '@/app/providers/settings';
import { useToast } from '@/app/providers/toast';
import { useConfirm } from '@/app/providers/confirm';
import { getRepositories } from '@/lib/repositories';
import { touch } from '@/lib/factories';
import { SET_TYPE_LABELS, sideLabels } from './constants';
import {
  addExerciseToSession,
  addSet,
  cancelSession,
  finishSession,
  previousExerciseSets,
} from './sessionActions';
import { formatDuration } from '@/lib/datetime';
import { compareSetOrder, formatSetsShort, groupSets } from '@/lib/domain';
import { round, weightToDisplay, weightToKg } from '@/lib/units';
import { cn } from '@/lib/cn';
import { parseDecimalInput } from '@/lib/numberInput';
import type { Exercise, ExerciseLog, SetLog, SetType, WeightUnit } from '@/lib/schema';

const SET_TYPE_CYCLE: SetType[] = ['efectiva', 'calentamiento', 'dropset', 'fallo'];

export function SessionScreen() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const { success } = useToast();
  const confirm = useConfirm();
  const repos = getRepositories();

  const session = useLiveQuery(
    async () => (await repos.workout.getSession(sessionId)) ?? null,
    [sessionId],
  );
  const logs = useLiveQuery(
    () => repos.workout.listExerciseLogs(sessionId),
    [sessionId],
    [] as ExerciseLog[],
  );
  const sets = useLiveQuery(
    () => repos.workout.listSetLogs(sessionId),
    [sessionId],
    [] as SetLog[],
  );
  const [addOpen, setAddOpen] = useState(false);
  const pendingSaves = useRef(new Set<Promise<unknown>>());
  const finishingRef = useRef(false);
  const [finishing, setFinishing] = useState(false);

  const elapsed = useElapsed(session?.startedAt);

  if (session === undefined) {
    return <p className="py-20 text-center text-sm text-ink-muted">Cargando sesión…</p>;
  }
  if (session === null) {
    return (
      <div className="py-20 text-center">
        <p className="text-ink-muted">Esta sesión ya no existe.</p>
        <button className="btn-primary mt-4" onClick={() => navigate('/entrenamiento')}>
          Volver
        </button>
      </div>
    );
  }

  const readOnly = session.status !== 'active';
  const orderedLogs = [...(logs ?? [])].sort((a, b) => a.order - b.order);
  const allSets = sets ?? [];
  // Una serie unilateral ocupa dos filas (derecha e izquierda); cuenta como una.
  const countable = allSets.filter((s) => s.side !== 'left');
  const doneSets = countable.filter((s) => s.completed).length;

  const trackSave = (save: Promise<unknown>) => {
    pendingSaves.current.add(save);
    void save.finally(() => pendingSaves.current.delete(save));
  };

  const finish = async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setFinishing(true);
    try {
      // The focused field blurs immediately before the Finalizar click. Its
      // queued write must finish while the session is still active.
      while (pendingSaves.current.size) {
        const saved = await Promise.all([...pendingSaves.current]);
        if (saved.some((result) => result === false)) return;
      }
      const latestSets = await repos.workout.listSetLogs(session.id);
      if (!latestSets.some((set) => set.completed)) {
        const ok = await confirm({
          title: 'Finalizar sin series',
          message: 'No marcaste ninguna serie como completada. ¿Finalizar igual?',
          confirmLabel: 'Finalizar',
        });
        if (!ok) return;
      }
      await finishSession(session);
      success('Sesión finalizada. ¡Buen trabajo!');
      navigate('/entrenamiento');
    } finally {
      finishingRef.current = false;
      setFinishing(false);
    }
  };

  const cancel = async () => {
    const ok = await confirm({
      title: 'Descartar sesión',
      message: 'Se eliminará esta sesión y sus series registradas. ¿Continuar?',
      danger: true,
      confirmLabel: 'Descartar',
    });
    if (!ok) return;
    await cancelSession(session.id);
    navigate('/entrenamiento');
  };

  const removeExercise = async (log: ExerciseLog) => {
    const ok = await confirm({
      title: 'Quitar ejercicio',
      message: `¿Quitar ${log.exerciseName} de la sesión?`,
      danger: true,
      confirmLabel: 'Quitar',
    });
    if (ok) await repos.workout.removeExerciseLog(log.id);
  };

  const moveExercise = async (from: number, to: number) => {
    const next = moveItem(orderedLogs, from, to);
    await Promise.all(
      next.map((log, order) =>
        log.order === order ? null : repos.workout.putExerciseLog(touch({ ...log, order })),
      ),
    );
  };

  return (
    <div className="space-y-4">
      {/* Barra de navegación fija con las acciones; el título grande va debajo, como en iOS. */}
      <nav className="sticky top-0 z-10 -mx-5 flex min-h-[3.25rem] items-center justify-between gap-3 border-b border-white/10 bg-black/70 px-5 py-2 pt-safe backdrop-blur-2xl backdrop-saturate-150">
        <button
          onClick={() => navigate('/entrenamiento')}
          className="-ml-1 flex items-center gap-1.5 text-base text-brand-500 transition active:opacity-50"
        >
          <Caret dir="left" size={9} />
          Gym
        </button>
        {!readOnly && (
          <div className="flex items-center gap-1">
            <button
              className="rounded-lg px-2.5 py-2 text-sm font-medium text-ink-muted transition hover:text-danger-600"
              onClick={cancel}
            >
              Descartar
            </button>
            <button
              className="btn-primary !min-h-0 px-4 py-2 text-sm"
              onClick={finish}
              disabled={finishing}
            >
              {finishing ? 'Guardando…' : 'Finalizar'}
            </button>
          </div>
        )}
      </nav>
      <header className="pt-2">
        <h1 className="text-2xl font-bold text-ink">{session.name}</h1>
        <p className="nums mt-0.5 text-sm text-ink-muted">
          {readOnly ? 'Completada' : formatDuration(elapsed)} · {doneSets} de {countable.length}{' '}
          series completadas
        </p>
      </header>

      {orderedLogs.length === 0 && (
        <p className="py-8 text-center text-sm text-ink-muted">
          Esta sesión no tiene ejercicios. Agrega uno para empezar.
        </p>
      )}

      <SortableList ids={orderedLogs.map((log) => log.id)} onMove={moveExercise}>
        <div className="space-y-4">
          {orderedLogs.map((log) => (
            <SortableItem key={log.id} id={log.id} disabled={readOnly || finishing}>
              <ExerciseCard
                log={log}
                sets={allSets.filter((s) => s.exerciseLogId === log.id)}
                readOnly={readOnly || finishing}
                onRemove={() => removeExercise(log)}
                onPendingSave={trackSave}
              />
            </SortableItem>
          ))}
        </div>
      </SortableList>

      {!readOnly && (
        <button className="btn-secondary w-full" onClick={() => setAddOpen(true)}>
          Agregar ejercicio
        </button>
      )}

      <AddExerciseModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onPick={async (ex, options) => {
          await addExerciseToSession(session.id, ex, orderedLogs.length, options);
          setAddOpen(false);
        }}
      />
    </div>
  );
}

function ExerciseCard({
  log,
  sets,
  readOnly,
  onRemove,
  onPendingSave,
}: {
  log: ExerciseLog;
  sets: SetLog[];
  readOnly: boolean;
  onRemove: () => void;
  onPendingSave: (save: Promise<unknown>) => void;
}) {
  const { settings } = useSettings();
  const { error: showError } = useToast();
  const repos = getRepositories();
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const unit = log.weightUnit ?? settings.weightUnit;
  const ordered = [...sets].sort(compareSetOrder);
  const groups = groupSets(sets);
  const sided = groups.some((group) => group.length > 1);
  const prev = useLiveQuery(
    () => previousExerciseSets(log.exerciseId, log.sessionId),
    [log.exerciseId, log.sessionId],
    [] as SetLog[],
  );
  const exercise = useLiveQuery(() => repos.exercises.get(log.exerciseId), [log.exerciseId]);

  const labels = sideLabels(exercise?.primaryMuscle);

  const setUnit = (u: WeightUnit) => repos.workout.putExerciseLog(touch({ ...log, weightUnit: u }));

  // Blur and completion can fire before the live query refreshes, and a set's two
  // sides are written together. Queue every change of this exercise and merge it
  // into the latest saved rows, never into a stale render.
  const persist = (ids: string[], patch: (current: SetLog) => Partial<SetLog>) => {
    const next = saveQueue.current
      .then(async () => {
        const session = await repos.workout.getSession(log.sessionId);
        const rows = await repos.workout.listSetLogs(log.sessionId);
        const first = rows.find((row) => row.id === ids[0]);
        if (session?.status !== 'active' || !first) return false;
        const changes = patch(first);
        for (const row of rows.filter((r) => ids.includes(r.id)))
          await repos.workout.putSetLog(touch({ ...row, ...changes }));
        return true;
      })
      .catch(() => {
        showError('No se pudo guardar la serie. Revisa los valores y vuelve a intentarlo.');
        return false;
      });
    saveQueue.current = next;
    onPendingSave(next);
    return next;
  };

  // Al fijar el peso de la primera serie, lo replica en las series vacías
  // siguientes (sin pisar las ya editadas ni completadas). Siguen siendo editables.
  const propagateWeight = async (weightKg: number) => {
    if (weightKg <= 0) return;
    const current = await repos.workout.listSetLogs(log.sessionId);
    await Promise.all(
      current
        .filter((s) => s.exerciseLogId === log.id && s.weightKg === 0 && !s.completed)
        .map((s) => repos.workout.putSetLog(touch({ ...s, weightKg }))),
    );
  };

  const copyPrevious = async () => {
    const previous = prev ?? [];
    if (previous.length === 0) return;
    for (let i = 0; i < previous.length; i++) {
      const p = previous[i]!;
      const current = ordered[i];
      if (current) {
        await repos.workout.putSetLog(touch({ ...current, weightKg: p.weightKg, reps: p.reps }));
      } else {
        await repos.workout.putSetLog(
          touch({
            ...p,
            id: crypto.randomUUID(),
            sessionId: log.sessionId,
            exerciseLogId: log.id,
            completed: false,
            createdAt: new Date().toISOString(),
          }),
        );
      }
    }
  };

  return (
    <section className="card">
      <div className="mb-3 flex items-start gap-1.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug text-ink">{log.exerciseName}</h3>
          {exercise?.description && (
            <p className="mt-0.5 text-xs text-ink-muted">{exercise.description}</p>
          )}
          {log.notes && (
            <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-muted">
              {log.notes}
            </p>
          )}
        </div>
        {!readOnly && (
          <>
            <UnitToggle unit={unit} onChange={setUnit} />
            <button
              className="rounded-lg px-2 py-1 text-xs font-medium text-ink-muted transition hover:text-danger-600"
              onClick={onRemove}
            >
              Quitar
            </button>
          </>
        )}
      </div>

      {prev && prev.length > 0 && (
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-lg bg-inset px-2.5 py-1.5 text-xs text-ink-muted">
          <span className="nums truncate">Anterior: {formatSetsShort(prev, unit)}</span>
          {!readOnly && (
            <button
              className="shrink-0 font-medium text-brand-600 transition hover:text-brand-700"
              onClick={copyPrevious}
            >
              Copiar
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_3rem_2rem] items-center gap-1.5 px-1 pb-1.5 text-2xs font-medium text-ink-faint">
        <span>#</span>
        <span>{unit}</span>
        <span>Reps</span>
        <span title="Repeticiones en reserva · opcional">RIR</span>
        <span></span>
      </div>

      <div className={sided ? 'space-y-3' : 'space-y-1.5'}>
        {groups.map((group, g) => (
          <div key={group[0]!.id} className="space-y-1">
            {group.map((s, i) => (
              <SetRow
                key={s.id}
                set={s}
                unit={unit}
                readOnly={readOnly}
                primary={i === 0}
                caption={group.length > 1 ? labels[s.side ?? 'right'] : undefined}
                save={(patch) => persist([s.id], () => patch)}
                saveSet={(patch) =>
                  persist(
                    group.map((row) => row.id),
                    patch,
                  )
                }
                onWeightCommit={g === 0 && i === 0 ? propagateWeight : undefined}
              />
            ))}
          </div>
        ))}
      </div>

      {!readOnly && (
        <button
          className="mt-2.5 w-full rounded-full bg-white/[0.06] py-2.5 text-sm font-medium text-brand-600 transition active:scale-[0.98]"
          onClick={() => addSet(log, sets)}
        >
          Agregar serie
        </button>
      )}
    </section>
  );
}

// Cada fila guarda sus cambios al momento, sin botón de confirmar. En una serie
// unilateral la fila derecha lleva el número y la marca de completada de ambos lados.
function SetRow({
  set,
  unit,
  readOnly,
  primary,
  caption,
  save,
  saveSet,
  onWeightCommit,
}: {
  set: SetLog;
  unit: WeightUnit;
  readOnly: boolean;
  primary: boolean;
  /** Lado de la serie ("Brazo derecho"), solo en ejercicios unilaterales. */
  caption?: string | undefined;
  /** Guarda un cambio en esta fila. */
  save: (patch: Partial<SetLog>) => Promise<boolean>;
  /** Guarda un cambio en todas las filas de la serie (ambos lados). */
  saveSet: (patch: (current: SetLog) => Partial<SetLog>) => Promise<boolean>;
  /** Notifica el peso confirmado (la primera serie lo replica en las demás). */
  onWeightCommit?: ((weightKg: number) => void) | undefined;
}) {
  const [weight, setWeight] = useState(() =>
    set.weightKg ? String(round(weightToDisplay(set.weightKg, unit), 2)) : '',
  );
  const [reps, setReps] = useState(() => (set.reps ? String(set.reps) : ''));
  const [rir, setRir] = useState(() => (set.rir === undefined ? '' : String(set.rir)));
  const [rirError, setRirError] = useState('');
  const where = `la serie ${set.setNumber}${caption ? `, ${caption.toLowerCase()}` : ''}`;

  // Resincroniza si el set o la unidad cambian desde fuera (p. ej. "Copiar anterior",
  // autocarga del peso, o cambiar kg/lb).
  useEffect(() => {
    setWeight(set.weightKg ? String(round(weightToDisplay(set.weightKg, unit), 2)) : '');
  }, [set.weightKg, unit]);
  useEffect(() => {
    setReps(set.reps ? String(set.reps) : '');
  }, [set.reps]);
  useEffect(() => {
    setRir(set.rir === undefined ? '' : String(set.rir));
  }, [set.rir]);

  const persistWeight = async () => {
    const v = parseDecimalInput(weight);
    const kg = Number.isFinite(v) && v > 0 ? weightToKg(v, unit) : 0;
    const saved = await save({ weightKg: kg });
    if (saved && kg > 0) onWeightCommit?.(kg);
  };
  const persistReps = () => {
    const v = Number(reps);
    save({ reps: Number.isFinite(v) && v > 0 ? Math.round(v) : 0 });
  };
  const persistRir = () => {
    const value = rir.trim() === '' ? undefined : parseDecimalInput(rir);
    if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 10)) {
      setRirError('RIR debe estar entre 0 y 10, o quedar vacío.');
      return;
    }
    setRirError('');
    save({ rir: value });
  };

  const cycleType = () => {
    saveSet((current) => {
      const idx = SET_TYPE_CYCLE.indexOf(current.setType);
      return { setType: SET_TYPE_CYCLE[(idx + 1) % SET_TYPE_CYCLE.length]! };
    });
  };

  const typeBadge =
    set.setType === 'calentamiento'
      ? 'W'
      : set.setType === 'dropset'
        ? 'D'
        : set.setType === 'fallo'
          ? 'F'
          : String(set.setNumber);
  const special = set.setType !== 'efectiva';

  return (
    <div className={cn(set.completed && 'opacity-70')}>
      {caption && <p className="pb-1 pl-[2.375rem] text-2xs text-ink-faint">{caption}</p>}
      <div className="grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_3rem_2rem] items-center gap-1.5">
        {primary ? (
          <button
            onClick={cycleType}
            disabled={readOnly}
            title={SET_TYPE_LABELS[set.setType]}
            className={cn(
              'nums grid h-8 w-8 place-items-center rounded-lg text-xs font-semibold transition',
              special ? 'border border-ink bg-paper text-ink' : 'bg-inset text-ink-soft',
            )}
          >
            {typeBadge}
          </button>
        ) : (
          <span aria-hidden />
        )}
        <input
          type="text"
          inputMode="decimal"
          aria-label={`Peso de ${where} en ${unit}`}
          disabled={readOnly}
          className="input nums !px-2 !py-1.5 text-center"
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          onBlur={persistWeight}
          placeholder="0"
        />
        <input
          type="number"
          inputMode="numeric"
          aria-label={`Repeticiones de ${where}`}
          disabled={readOnly}
          className="input nums !px-2 !py-1.5 text-center"
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          onBlur={persistReps}
          placeholder="0"
        />
        <input
          type="text"
          inputMode="decimal"
          aria-label={`RIR de ${where} (opcional)`}
          aria-invalid={!!rirError}
          aria-describedby={rirError ? `rir-error-${set.id}` : undefined}
          title="Repeticiones en reserva · opcional, de 0 a 10"
          disabled={readOnly}
          className="input nums !px-1 !py-1.5 text-center"
          value={rir}
          onChange={(event) => {
            setRir(event.target.value);
            setRirError('');
          }}
          onBlur={persistRir}
          placeholder="—"
        />
        {primary ? (
          <button
            onClick={() => saveSet((current) => ({ completed: !current.completed }))}
            disabled={readOnly}
            aria-label={`Serie ${set.setNumber} completada`}
            aria-pressed={set.completed}
            className={cn(
              'grid h-8 w-8 place-items-center rounded-lg border transition duration-200 ease-ascend',
              set.completed ? 'border-brand-500 bg-brand-500' : 'border-line',
            )}
          >
            {set.completed && <span className="h-2 w-2 rounded-full bg-black" />}
          </button>
        ) : (
          <span aria-hidden />
        )}
        {rirError && (
          <p id={`rir-error-${set.id}`} role="alert" className="col-span-5 text-xs text-danger-600">
            {rirError}
          </p>
        )}
        {set.rpe !== undefined && (
          <span className="col-span-5 -mt-1 pl-10 text-2xs text-ink-muted">
            RPE {set.rpe} · esfuerzo percibido
          </span>
        )}
      </div>
    </div>
  );
}

function AddExerciseModal({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (e: Exercise, options?: { toFailure?: boolean }) => void;
}) {
  const [search, setSearch] = useState('');
  const [toFailure, setToFailure] = useState(false);
  const exercises = useLiveQuery(() => getRepositories().exercises.list(), [], [] as Exercise[]);
  const term = search.trim().toLowerCase();
  const filtered = (exercises ?? []).filter((e) => !term || e.name.toLowerCase().includes(term));

  useEffect(() => {
    if (open) {
      setSearch('');
      setToFailure(false);
    }
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title="Agregar ejercicio">
      <div className="space-y-3">
        <input
          className="input"
          placeholder="Buscar…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
        />
        <button
          type="button"
          onClick={() => setToFailure((v) => !v)}
          aria-pressed={toFailure}
          className={cn('chip', toFailure && 'chip-active')}
        >
          Al fallo
        </button>
        <div className="divide-y divide-line">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-muted">
              Sin ejercicios. Créalos en la pestaña Ejercicios.
            </p>
          ) : (
            filtered.map((e) => (
              <button
                key={e.id}
                onClick={() => onPick(e, { toFailure })}
                className="flex w-full items-center gap-2 py-3 text-left"
              >
                <span className="flex-1 font-medium text-ink">{e.name}</span>
                <Caret dir="right" className="text-ink-faint" />
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

function UnitToggle({ unit, onChange }: { unit: WeightUnit; onChange: (u: WeightUnit) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border border-line text-2xs font-semibold">
      {(['kg', 'lb'] as const).map((u) => (
        <button
          key={u}
          onClick={() => onChange(u)}
          aria-pressed={unit === u}
          className={cn(
            'px-2 py-1 transition',
            unit === u ? 'bg-ink text-canvas' : 'text-ink-muted hover:bg-inset',
          )}
        >
          {u}
        </button>
      ))}
    </div>
  );
}

function useElapsed(startedAt?: string): number {
  const start = useMemo(() => (startedAt ? Date.parse(startedAt) : Date.now()), [startedAt]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return Math.max(0, (now - start) / 1000);
}
