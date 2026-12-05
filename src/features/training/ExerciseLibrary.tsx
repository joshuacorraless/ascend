import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ExerciseFormModal } from './ExerciseFormModal';
import { EQUIPMENT_LABELS, MUSCLE_LABELS, MUSCLE_ORDER } from './constants';
import { ensureSeedExercises } from './exerciseSeed';
import { getRepositories } from '@/lib/repositories';
import { cn } from '@/lib/cn';
import type { Exercise } from '@/lib/schema';

// Biblioteca completa: tus ejercicios más el catálogo base, agrupados por músculo principal.
export function ExerciseLibrary() {
  const repos = getRepositories();
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const [edit, setEdit] = useState<Exercise | null>(null);

  useEffect(() => {
    void ensureSeedExercises(repos.exercises);
  }, [repos.exercises]);

  const exercises = useLiveQuery(
    () => repos.exercises.list({ includeArchived: showArchived }),
    [showArchived],
    [] as Exercise[],
  );

  const term = search.trim().toLowerCase();
  const filtered = (exercises ?? []).filter(
    (e) =>
      !term ||
      e.name.toLowerCase().includes(term) ||
      MUSCLE_LABELS[e.primaryMuscle].toLowerCase().includes(term),
  );
  const groups = MUSCLE_ORDER.map((muscle) => ({
    muscle,
    items: filtered.filter((e) => e.primaryMuscle === muscle),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-4">
      <input
        className="input"
        placeholder="Buscar"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="flex items-center justify-between">
        <p className="nums text-sm text-ink-muted">{filtered.length} ejercicios</p>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-ink-muted">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            Archivados
          </label>
          <button
            className="text-base font-medium text-brand-500"
            onClick={() => setCreating(true)}
          >
            Nuevo
          </button>
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-muted">Sin resultados.</p>
      ) : (
        groups.map(({ muscle, items }) => (
          <section key={muscle} className="space-y-2">
            <h3 className="eyebrow px-1">{MUSCLE_LABELS[muscle]}</h3>
            <ul className="card-flush divide-y divide-line">
              {items.map((e) => (
                <li key={e.id} className={cn('flex items-center', e.archived && 'opacity-50')}>
                  <button
                    className="min-w-0 flex-1 px-5 py-3 text-left transition active:bg-white/[0.04]"
                    onClick={() => setEdit(e)}
                  >
                    <p className="text-base leading-snug text-ink">{e.name}</p>
                    <p className="text-sm text-ink-muted">
                      {EQUIPMENT_LABELS[e.equipment]}
                      {e.unilateral ? ' · unilateral' : ''}
                    </p>
                  </button>
                  <button
                    className="shrink-0 px-5 py-3 text-sm text-ink-faint transition hover:text-ink"
                    onClick={() => repos.exercises.setArchived(e.id, !e.archived)}
                  >
                    {e.archived ? 'Restaurar' : 'Archivar'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <ExerciseFormModal open={creating} onClose={() => setCreating(false)} />
      {edit && <ExerciseFormModal open onClose={() => setEdit(null)} initial={edit} />}
    </div>
  );
}
