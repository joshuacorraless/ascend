import { RingGroup, type RingItem } from '@/components/ui/RingGroup';
import { macroProgress, type MacroProgress } from '@/lib/domain';
import { PALETTE } from '@/lib/palette';
import { round } from '@/lib/units';
import type { Macros, NutritionGoal } from '@/lib/schema';

function note(p: MacroProgress, unit: string): Pick<RingItem, 'note' | 'noteTone'> {
  return p.over > 0
    ? { note: `${round(p.over)} ${unit} de más`, noteTone: 'danger' }
    : { note: `Faltan ${round(p.remaining)} ${unit}` };
}

// Mismo lenguaje visual que el resumen de Inicio: calorías a la izquierda, macros a la derecha.
export function MacrosOverview({ goal, consumed }: { goal: NutritionGoal; consumed: Macros }) {
  const cal = macroProgress(consumed.calories, goal.calories);
  const protein = macroProgress(consumed.protein, goal.protein);
  const carbs = macroProgress(consumed.carbs, goal.carbs);
  const fat = macroProgress(consumed.fat, goal.fat);

  return (
    <section className="card grid grid-cols-2 gap-4 p-5">
      <RingGroup
        items={[
          {
            label: 'Calorías',
            color: PALETTE.calories,
            track: 'stroke-macro-cal/20',
            p: cal,
            unit: 'kcal',
            ...note(cal, 'kcal'),
          },
        ]}
      />
      <RingGroup
        items={[
          {
            label: 'Proteína',
            color: PALETTE.protein,
            track: 'stroke-macro-protein/20',
            p: protein,
            unit: 'g',
            ...note(protein, 'g'),
          },
          {
            label: 'Carbohidratos',
            color: PALETTE.carbs,
            track: 'stroke-macro-carbs/20',
            p: carbs,
            unit: 'g',
            ...note(carbs, 'g'),
          },
          {
            label: 'Grasas',
            color: PALETTE.fat,
            track: 'stroke-macro-fat/20',
            p: fat,
            unit: 'g',
            ...note(fat, 'g'),
          },
        ]}
      />
    </section>
  );
}
