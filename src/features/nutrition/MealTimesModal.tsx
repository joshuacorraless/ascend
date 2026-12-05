import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { SortableItem, SortableList } from '@/components/ui/Sortable';
import { justDragged, moveItem } from '@/components/ui/sortableUtils';
import { useSettings } from '@/app/providers/settings';
import { useToast } from '@/app/providers/toast';
import { mealsOf, newMealId } from './mealTypes';
import type { MealDef } from '@/lib/schema';

export function MealTimesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, update } = useSettings();
  const { success } = useToast();
  const [meals, setMeals] = useState<MealDef[]>([]);
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMeals(mealsOf(settings).map((m) => ({ ...m })));
      setNewName('');
    }
  }, [open, settings]);

  const addMeal = () => {
    const name = newName.trim();
    if (!name) return;
    setMeals((prev) => [...prev, { id: newMealId(), name }]);
    setNewName('');
  };
  const rename = (i: number, name: string) =>
    setMeals((prev) => prev.map((m, idx) => (idx === i ? { ...m, name } : m)));
  const removeMeal = (i: number) => setMeals((prev) => prev.filter((_, idx) => idx !== i));
  const move = (from: number, to: number) => setMeals((prev) => moveItem(prev, from, to));

  const save = async () => {
    const cleaned = meals.map((m) => ({ ...m, name: m.name.trim() })).filter((m) => m.name);
    if (cleaned.length === 0) return;
    await update({ meals: cleaned });
    success('Tiempos de comida guardados.');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Horarios de comida"
      footer={
        <button className="btn-primary w-full" onClick={save}>
          Guardar
        </button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-muted">
          Son los apartados de tu diario. Mantén presionado uno para cambiarlo de lugar y toca su
          nombre para renombrarlo.
        </p>

        <SortableList ids={meals.map((m) => m.id)} onMove={move}>
          <div className="divide-y divide-line overflow-hidden rounded-xl bg-inset">
            {meals.map((m, i) => (
              <SortableItem key={m.id} id={m.id} className="bg-inset">
                <div className="flex items-center gap-3 py-1 pl-4 pr-2">
                  {editing === m.id ? (
                    <input
                      autoFocus
                      className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none"
                      value={m.name}
                      onChange={(e) => rename(i, e.target.value)}
                      onBlur={() => setEditing(null)}
                      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                      aria-label="Nombre del tiempo de comida"
                    />
                  ) : (
                    <span
                      className="min-w-0 flex-1 cursor-grab select-none truncate py-2.5 text-base text-ink"
                      role="button"
                      tabIndex={0}
                      onClick={() => !justDragged() && setEditing(m.id)}
                      onKeyDown={(e) => e.key === 'Enter' && setEditing(m.id)}
                    >
                      {m.name || 'Sin nombre'}
                    </span>
                  )}
                  <button
                    className="shrink-0 rounded-full px-3 py-1.5 text-sm text-ink-faint transition hover:text-danger-600 disabled:opacity-25"
                    onClick={() => removeMeal(i)}
                    disabled={meals.length <= 1}
                  >
                    Quitar
                  </button>
                </div>
              </SortableItem>
            ))}
          </div>
        </SortableList>

        <div className="flex items-end gap-2 border-t border-line pt-4">
          <input
            className="input flex-1"
            placeholder="Nuevo horario"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addMeal();
              }
            }}
          />
          <button className="btn-secondary px-4" onClick={addMeal} disabled={!newName.trim()}>
            Añadir
          </button>
        </div>
      </div>
    </Modal>
  );
}
