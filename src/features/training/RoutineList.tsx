import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { EmptyState } from '@/components/ui/EmptyState';
import { ActionButton } from '@/components/ui/ActionButton';
import { RoutineEditorModal } from './RoutineEditorModal';
import { RoutineImportModal } from './RoutineImportModal';
import { startSessionFromRoutine } from './sessionActions';
import { useToday } from '@/app/hooks/useToday';
import { useToast } from '@/app/providers/toast';
import { useConfirm } from '@/app/providers/confirm';
import { getRepositories } from '@/lib/repositories';
import { newEntity } from '@/lib/factories';
import { WEEKDAY_LABELS } from '@/lib/datetime';
import { cn } from '@/lib/cn';
import type { Exercise, WorkoutRoutine } from '@/lib/schema';

export function RoutineList() {
  const repos = getRepositories();
  const navigate = useNavigate();
  const { dateKey } = useToday();
  const { success, error } = useToast();
  const confirm = useConfirm();
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [edit, setEdit] = useState<WorkoutRoutine | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const startLocked = useRef(false);

  const routines = useLiveQuery(
    () => repos.routines.list({ includeArchived: showArchived }),
    [showArchived],
    [] as WorkoutRoutine[],
  );
  const exercises = useLiveQuery(
    () => repos.exercises.list({ includeArchived: true }),
    [],
    [] as Exercise[],
  );
  const exById = useMemo(() => new Map((exercises ?? []).map((e) => [e.id, e])), [exercises]);
  const activeSession = useLiveQuery(() => repos.workout.getActiveSession(), []);
  const todayWeekday = new Date(`${dateKey}T12:00:00Z`).getUTCDay();
  const orderedRoutines = useMemo(
    () =>
      [...(routines ?? [])].sort((a, b) => {
        const dayOrder = (routine: WorkoutRoutine) =>
          routine.daysOfWeek.length
            ? Math.min(...routine.daysOfWeek.map((day) => (day + 6) % 7))
            : 7;
        return (
          Number(a.archived) - Number(b.archived) ||
          dayOrder(a) - dayOrder(b) ||
          a.name.localeCompare(b.name, 'es')
        );
      }),
    [routines],
  );

  const start = async (routine: WorkoutRoutine) => {
    if (startLocked.current) return;
    startLocked.current = true;
    setStarting(routine.id);
    try {
      const active = await repos.workout.getActiveSession();
      if (active) {
        const ok = await confirm({
          title: 'Ya tienes una sesión activa',
          message: `"${active.name}" está en curso. ¿Descartarla y empezar "${routine.name}"?`,
          danger: true,
          confirmLabel: 'Descartar y empezar',
          cancelLabel: 'Seguir la actual',
        });
        if (!ok) {
          navigate(`/entrenamiento/sesion/${active.id}`);
          return;
        }
      }
      const id = await startSessionFromRoutine(
        routine,
        exById,
        dateKey,
        active ? { replaceSessionId: active.id } : undefined,
      );
      navigate(`/entrenamiento/sesion/${id}`);
    } catch (caught) {
      error(
        caught instanceof Error
          ? caught.message
          : 'No se pudo iniciar la sesión. Volvé a intentar.',
      );
    } finally {
      startLocked.current = false;
      setStarting(null);
    }
  };

  const duplicate = async (routine: WorkoutRoutine) => {
    await repos.routines.put(
      newEntity<WorkoutRoutine>({
        name: `${routine.name} (copia)`,
        ...(routine.description ? { description: routine.description } : {}),
        daysOfWeek: routine.daysOfWeek,
        exercises: routine.exercises,
        active: false,
        archived: false,
      }),
    );
    success('Rutina duplicada.');
  };

  return (
    <div className="space-y-3">
      {activeSession && (
        <button
          onClick={() => navigate(`/entrenamiento/sesion/${activeSession.id}`)}
          className="card flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <p className="eyebrow text-brand-600">Sesión en curso</p>
            <p className="mt-1 truncate font-semibold text-ink">{activeSession.name}</p>
          </div>
          <span className="btn-primary !min-h-0 shrink-0 px-3.5 py-2 text-sm">Continuar</span>
        </button>
      )}

      <button
        onClick={() => setImporting(true)}
        className="card flex w-full items-center justify-between gap-4 text-left transition hover:border-brand-400"
      >
        <div>
          <p className="eyebrow text-brand-600">Tu plan, listo para entrenar</p>
          <p className="mt-1 font-semibold">Importar una rutina</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted">
            PDF, foto o texto. Revisá los días, ejercicios y series antes de guardar.
          </p>
        </div>
        <span aria-hidden className="text-2xl text-brand-600">
          ↗
        </span>
      </button>

      <div className="flex items-center justify-between">
        <button
          className="btn-primary !min-h-0 px-3.5 py-2 text-sm"
          onClick={() => setCreating(true)}
        >
          Nueva rutina
        </button>
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            className="accent-ink"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Ver archivadas
        </label>
      </div>

      {(routines ?? []).length === 0 ? (
        <EmptyState
          title="Sin rutinas"
          description="Crea tu primera rutina (Push, Pull, Pierna…)."
        />
      ) : (
        <ul className="space-y-2.5">
          {orderedRoutines.map((r) => (
            <li key={r.id} className={cn('card space-y-3', r.archived && 'opacity-60')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-start gap-2">
                    {r.active && !r.archived && (
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                        aria-hidden
                      />
                    )}
                    <p className="font-semibold leading-snug text-ink">{r.name}</p>
                    {r.active && !r.archived && r.daysOfWeek.includes(todayWeekday) && (
                      <span className="shrink-0 rounded-full bg-brand-500/20 px-2 py-0.5 text-xs font-semibold text-brand-600">
                        Hoy
                      </span>
                    )}
                  </div>
                  <p className="nums mt-0.5 text-xs text-ink-muted">
                    {r.exercises.length} ejercicios
                    {r.daysOfWeek.length > 0
                      ? ` · ${r.daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(' ')}`
                      : ''}
                  </p>
                </div>
                {!r.archived && (
                  <button
                    className="btn-primary !min-h-0 shrink-0 px-3.5 py-2 text-sm"
                    onClick={() => start(r)}
                    disabled={starting !== null}
                  >
                    {starting === r.id ? 'Preparando…' : 'Empezar'}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <ActionButton onClick={() => setEdit(r)}>Editar</ActionButton>
                <ActionButton onClick={() => duplicate(r)}>Duplicar</ActionButton>
                {!r.archived && (
                  <ActionButton
                    aria-pressed={r.active}
                    onClick={() =>
                      repos.routines.put({
                        ...r,
                        active: !r.active,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                  >
                    {r.active ? 'Activa' : 'Activar'}
                  </ActionButton>
                )}
                <ActionButton onClick={() => repos.routines.setArchived(r.id, !r.archived)}>
                  {r.archived ? 'Restaurar' : 'Archivar'}
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      )}

      <RoutineEditorModal open={creating} onClose={() => setCreating(false)} />
      {edit && <RoutineEditorModal open onClose={() => setEdit(null)} initial={edit} />}
      {importing && <RoutineImportModal onClose={() => setImporting(false)} />}
    </div>
  );
}
