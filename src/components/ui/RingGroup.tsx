import { ProgressRing } from './ProgressRing';
import { round } from '@/lib/units';
import { cn } from '@/lib/cn';
import type { MacroProgress } from '@/lib/domain';

export interface RingItem {
  label: string;
  color: string;
  /** Clase del riel, p. ej. `stroke-macro-cal/20` (literal para que Tailwind la genere). */
  track: string;
  p: MacroProgress;
  unit: string;
  format?: (value: number) => string;
  note?: string;
  noteTone?: 'muted' | 'danger';
}

const SIZE = 116;
const STROKE = 11;
const GAP = 2;

/** Anillos concéntricos con su leyenda debajo: etiqueta gris pequeña y valor en su color. */
export function RingGroup({ items }: { items: RingItem[] }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className="relative grid shrink-0 place-items-center"
        style={{ width: SIZE, height: SIZE }}
      >
        {items.map((item, i) => (
          <ProgressRing
            key={item.label}
            percent={item.p.percent}
            size={SIZE - i * 2 * (STROKE + GAP)}
            strokeWidth={STROKE}
            color={item.color}
            trackClassName={item.track}
            className="!absolute"
            ariaLabel={`${item.label}: ${Math.round(item.p.percent)} por ciento`}
          />
        ))}
      </div>
      <div className="mt-4 w-full space-y-2">
        {items.map((item) => (
          <RingLegend key={item.label} item={item} />
        ))}
      </div>
    </div>
  );
}

function RingLegend({ item }: { item: RingItem }) {
  const show = item.format ?? ((v: number) => `${round(v)}`);
  return (
    <div>
      <p className="text-xs text-ink-muted">{item.label}</p>
      <p
        className="nums text-[1.0625rem] font-semibold leading-5 tracking-[-0.022em]"
        style={{ color: item.color }}
      >
        {show(item.p.consumed)}
        <span className="text-xs font-medium">
          {' '}
          / {show(item.p.target)} {item.unit}
        </span>
      </p>
      {item.note && (
        <p
          className={cn(
            'nums text-xs',
            item.noteTone === 'danger' ? 'text-danger-400' : 'text-ink-faint',
          )}
        >
          {item.note}
        </p>
      )}
    </div>
  );
}
