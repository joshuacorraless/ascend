import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '@/app/providers/settings';
import { useToday } from '@/app/hooks/useToday';
import { formatKeyHuman, formatKeyRelative } from '@/lib/datetime';
import { formatVolume, formatWeight, round, volumeToDisplay } from '@/lib/units';
import { formatSleepDuration, macroProgress, sleepMinutes, type MacroProgress } from '@/lib/domain';
import { PALETTE } from '@/lib/palette';
import { cn } from '@/lib/cn';
import { Caret } from '@/components/ui/Caret';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useDashboard, type DashboardData, type SupplementStatus } from './useDashboard';
import { WaterQuickAddModal } from '@/features/water/WaterQuickAddModal';
import { WeightQuickAddModal } from '@/features/bodyweight/WeightQuickAddModal';
import { setSupplementCompleted } from '@/features/supplements/logActions';

export function DashboardScreen() {
  const { settings } = useSettings();
  const { dateKey, weekday } = useToday();
  const data = useDashboard(dateKey, weekday);
  const navigate = useNavigate();
  const [waterOpen, setWaterOpen] = useState(false);
  const [weightOpen, setWeightOpen] = useState(false);

  if (!data) {
    return <div className="py-24 text-center text-sm text-ink-muted">Cargando…</div>;
  }

  const waterTarget = data.goal?.waterMl ?? 0;
  const suppDone = data.supplementsToday.filter((s) => s.completed).length;

  return (
    <div className="space-y-4 pb-2">
      <header className="pb-2 pt-8">
        <p className="eyebrow">{formatKeyHuman(dateKey)}</p>
        <h1 className="mt-1 text-3xl font-bold text-ink">Resumen</h1>
      </header>

      <DailyRings data={data} volumeUnit={settings.volumeUnit} />

      <Tile title="Entrenamiento" to="/entrenamiento">
        <TrainingSummary data={data} />
      </Tile>

      <Tile
        title="Agua"
        to="/agua"
        action={<TileAction onClick={() => setWaterOpen(true)}>Añadir</TileAction>}
      >
        <Value
          main={formatVolume(data.waterMl, settings.volumeUnit)}
          detail={waterTarget ? `de ${formatVolume(waterTarget, settings.volumeUnit)}` : undefined}
        />
      </Tile>

      <Tile
        title="Sueño"
        to="/sueno"
        action={
          data.sleepToday ? undefined : (
            <TileAction onClick={() => navigate('/sueno')}>Registrar</TileAction>
          )
        }
      >
        {data.sleepToday ? (
          <Value
            main={formatSleepDuration(
              sleepMinutes(data.sleepToday.bedtime, data.sleepToday.wakeTime),
            )}
            detail={`${data.sleepToday.bedtime} – ${data.sleepToday.wakeTime}`}
          />
        ) : (
          <Empty>Sin registro de anoche</Empty>
        )}
      </Tile>

      <Tile
        title="Peso"
        to="/peso"
        action={<TileAction onClick={() => setWeightOpen(true)}>Registrar</TileAction>}
      >
        {data.latestWeight ? (
          <Value
            main={formatWeight(data.latestWeight.weightKg, settings.weightUnit)}
            detail={formatKeyRelative(data.latestWeight.localDate, settings.timeZone)}
          />
        ) : (
          <Empty>Sin registros</Empty>
        )}
      </Tile>

      {data.supplementsToday.length > 0 && (
        <Tile
          title="Suplementos"
          to="/suplementos"
          meta={`${suppDone} de ${data.supplementsToday.length}`}
        >
          <div className="-mx-1">
            {data.supplementsToday.map((s) => (
              <SupplementItem key={s.supplement.id} status={s} dateKey={dateKey} />
            ))}
          </div>
        </Tile>
      )}

      <WaterQuickAddModal open={waterOpen} onClose={() => setWaterOpen(false)} dateKey={dateKey} />
      <WeightQuickAddModal
        open={weightOpen}
        onClose={() => setWeightOpen(false)}
        dateKey={dateKey}
        {...(data.latestWeight ? { defaultKg: data.latestWeight.weightKg } : {})}
      />
    </div>
  );
}

interface RingItem {
  label: string;
  color: string;
  track: string;
  p: MacroProgress;
  unit: string;
  format?: (value: number) => string;
}

// Dos grupos de anillos lado a lado: energía e hidratación, y los tres macros.
function DailyRings({ data, volumeUnit }: { data: DashboardData; volumeUnit: 'ml' | 'l' }) {
  const navigate = useNavigate();
  const goal = data.goal;
  if (!goal) {
    return (
      <section className="card">
        <p className="text-base text-ink-muted">Sin metas diarias.</p>
        <button
          className="mt-3 text-base font-semibold text-ink"
          onClick={() => navigate('/ajustes')}
        >
          Definir metas
        </button>
      </section>
    );
  }

  const energy: RingItem[] = [
    {
      label: 'Calorías',
      color: PALETTE.calories,
      track: 'stroke-macro-cal/20',
      p: macroProgress(data.macros.calories, goal.calories),
      unit: 'kcal',
    },
    {
      label: 'Agua',
      color: PALETTE.water,
      track: 'stroke-macro-water/20',
      p: macroProgress(data.waterMl, goal.waterMl),
      unit: volumeUnit === 'l' ? 'L' : 'ml',
      format: (ml) => `${round(volumeToDisplay(ml, volumeUnit), 2)}`,
    },
  ];
  const macros: RingItem[] = [
    {
      label: 'Proteína',
      color: PALETTE.protein,
      track: 'stroke-macro-protein/20',
      p: macroProgress(data.macros.protein, goal.protein),
      unit: 'g',
    },
    {
      label: 'Carbohidratos',
      color: PALETTE.carbs,
      track: 'stroke-macro-carbs/20',
      p: macroProgress(data.macros.carbs, goal.carbs),
      unit: 'g',
    },
    {
      label: 'Grasas',
      color: PALETTE.fat,
      track: 'stroke-macro-fat/20',
      p: macroProgress(data.macros.fat, goal.fat),
      unit: 'g',
    },
  ];

  return (
    <button
      onClick={() => navigate('/alimentacion')}
      className="card grid w-full grid-cols-2 gap-4 text-left transition duration-300 ease-ascend active:scale-[0.98]"
    >
      <RingGroup items={energy} />
      <RingGroup items={macros} />
    </button>
  );
}

const RING_SIZE = 116;
const RING_STROKE = 11;
const RING_GAP = 2;

function RingGroup({ items }: { items: RingItem[] }) {
  return (
    <div className="flex flex-col items-center">
      <div
        className="relative grid shrink-0 place-items-center"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      >
        {items.map((item, i) => (
          <ProgressRing
            key={item.label}
            percent={item.p.percent}
            size={RING_SIZE - i * 2 * (RING_STROKE + RING_GAP)}
            strokeWidth={RING_STROKE}
            color={item.color}
            trackClassName={item.track}
            className="!absolute"
            ariaLabel={`${item.label}: ${Math.round(item.p.percent)} por ciento`}
          />
        ))}
      </div>
      <div className="mt-4 w-full space-y-2">
        {items.map((item) => (
          <Legend key={item.label} item={item} />
        ))}
      </div>
    </div>
  );
}

function Legend({ item }: { item: RingItem }) {
  const show = item.format ?? ((v: number) => `${round(v)}`);
  return (
    <div>
      <p className="text-xs text-ink-muted">{item.label}</p>
      <p className="nums text-base font-semibold leading-5" style={{ color: item.color }}>
        {show(item.p.consumed)}
        <span className="text-xs font-medium">
          {' '}
          / {show(item.p.target)} {item.unit}
        </span>
      </p>
    </div>
  );
}

// Tarjeta de resumen al estilo de Salud: título, metadato con chevron y el valor debajo.
function Tile({
  title,
  to,
  meta,
  action,
  children,
}: {
  title: string;
  to: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <section className="card !py-4">
      <button
        onClick={() => navigate(to)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <span className="text-sm font-semibold text-ink-muted">{title}</span>
        <span className="flex items-center gap-2 text-sm text-ink-faint">
          {meta}
          <Caret dir="right" />
        </span>
      </button>
      <div className="mt-1.5 flex items-center justify-between gap-3">
        <div className="min-w-0">{children}</div>
        {action}
      </div>
    </section>
  );
}

function TileAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="btn-glass !min-h-[36px] shrink-0 !px-4 !text-sm">
      {children}
    </button>
  );
}

function Value({ main, detail }: { main: string; detail?: string | undefined }) {
  return (
    <p className="nums truncate">
      <span className="text-xl font-semibold text-ink">{main}</span>
      {detail && <span className="ml-2 text-sm text-ink-muted">{detail}</span>}
    </p>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-base text-ink-muted">{children}</p>;
}

function TrainingSummary({ data }: { data: DashboardData }) {
  const navigate = useNavigate();
  if (data.activeSession) {
    const id = data.activeSession.id;
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-ink">{data.activeSession.name}</p>
          <p className="text-sm text-success">En curso</p>
        </div>
        <TileAction onClick={() => navigate(`/entrenamiento/sesion/${id}`)}>Continuar</TileAction>
      </div>
    );
  }
  if (data.routinesToday.length > 0) {
    return (
      <p className="truncate text-lg font-semibold text-ink">
        {data.routinesToday.map((r) => r.name).join(', ')}
      </p>
    );
  }
  return <Empty>Descanso</Empty>;
}

function SupplementItem({ status, dateKey }: { status: SupplementStatus; dateKey: string }) {
  const { supplement, completed } = status;
  return (
    <button
      onClick={() => setSupplementCompleted(supplement, dateKey, !completed)}
      className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left transition active:opacity-60"
    >
      <span
        className={cn(
          'grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition duration-300 ease-ascend',
          completed ? 'border-brand-500 bg-brand-500' : 'border-ink-faint',
        )}
        aria-hidden
      >
        {completed && <span className="h-2 w-2 rounded-full bg-black" />}
      </span>
      <span className="min-w-0 flex-1 truncate">
        <span className={cn('text-base', completed ? 'text-ink-faint line-through' : 'text-ink')}>
          {supplement.name}
        </span>
        {supplement.dose && <span className="ml-2 text-sm text-ink-muted">{supplement.dose}</span>}
      </span>
    </button>
  );
}
