import { useMemo, useRef, useState } from 'react';
import { Caret } from '@/components/ui/Caret';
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

      <section className="card-flush divide-y divide-line">
        <StartRow
          title="Importar tu plan"
          onClick={() => setImporting(true)}
          description="Sube las capturas o fotos de tu plan, un PDF o pega el texto. La app arma una rutina por día con sus ejercicios y series, reconoce los que se hacen a un brazo o una pierna, y antes de guardar puedes revisar y corregir cada detalle."
        />
        <StartRow
          title="Crear desde cero"
          onClick={() => setCreating(true)}
          description="Elige ejercicios de tu biblioteca y define series, repeticiones y días."
        />
      </section>

      <div className="flex items-center justify-between px-1 pt-2">
        <h2 className="text-base font-semibold text-ink">Tus rutinas</h2>
        <button
          className={cn('chip', showArchived && 'chip-active')}
          aria-pressed={showArchived}
          onClick={() => setShowArchived((v) => !v)}
        >
          Archivadas
        </button>
      </div>

      {(routines ?? []).length === 0 ? (
        <EmptyState
          title="Todavía no hay rutinas"
          description="Importa tu plan o crea la primera desde cero."
        />
      ) : (
        <ul className="space-y-2.5">
          {orderedRoutines.map((r) => (
            <li key={r.id} className={cn('card space-y-3', r.archived && 'opacity-60')}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-start gap-2">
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

function StartRow({
  title,
  description,
  onClick,
}: {
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition active:bg-white/[0.04]"
    >
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-ink">{title}</p>
        <p className="mt-0.5 text-sm leading-snug text-ink-muted">{description}</p>
      </div>
      <Caret dir="right" className="shrink-0 text-ink-faint" />
    </button>
  );
}
