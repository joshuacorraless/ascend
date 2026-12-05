import { round } from '@/lib/units';
import { cn } from '@/lib/cn';
import type { Macros } from '@/lib/schema';

// Macros en línea: calorías destacadas y la inicial de cada macro en su color de datos.
export function MacroChips({ macros, className }: { macros: Macros; className?: string }) {
  return (
    <div className={cn('nums flex flex-wrap items-baseline gap-x-3 text-sm', className)}>
      <span className="font-semibold text-ink">{round(macros.calories)} kcal</span>
      <span className="text-ink-muted">
        <span className="font-semibold text-macro-protein">P</span> {round(macros.protein)}
      </span>
      <span className="text-ink-muted">
        <span className="font-semibold text-macro-carbs">C</span> {round(macros.carbs)}
      </span>
      <span className="text-ink-muted">
        <span className="font-semibold text-macro-fat">G</span> {round(macros.fat)}
      </span>
    </div>
  );
}
