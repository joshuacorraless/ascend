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
          <div className="-mx-1 mt-1">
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

// Anillos concéntricos de las tres metas del día, con la leyenda al lado.
function DailyRings({ data, volumeUnit }: { data: DashboardData; volumeUnit: 'ml' | 'l' }) {
  const navigate = useNavigate();
  const goal = data.goal;
  if (!goal) {
    return (
      <section className="card">
        <p className="text-base text-ink-muted">Sin metas diarias.</p>
        <button className="mt-3 text-base text-brand-500" onClick={() => navigate('/ajustes')}>
          Definir metas
        </button>
      </section>
    );
  }
  const cal = macroProgress(data.macros.calories, goal.calories);
  const protein = macroProgress(data.macros.protein, goal.protein);
  const water = macroProgress(data.waterMl, goal.waterMl);
  const carbs = macroProgress(data.macros.carbs, goal.carbs);
  const fat = macroProgress(data.macros.fat, goal.fat);

  return (
    <button
      onClick={() => navigate('/alimentacion')}
      className="card block w-full text-left transition duration-300 ease-ascend active:scale-[0.98]"
    >
      <div className="flex items-center gap-6">
        <div className="relative grid h-[140px] w-[140px] shrink-0 place-items-center">
          <Ring p={cal} size={140} color={PALETTE.calories} track="stroke-macro-cal/25" />
          <Ring p={protein} size={110} color={PALETTE.protein} track="stroke-macro-protein/25" />
          <Ring p={water} size={80} color={PALETTE.water} track="stroke-macro-water/25" />
        </div>
        <div className="min-w-0 space-y-2.5">
          <Legend label="Calorías" color={PALETTE.calories} p={cal} unit="kcal" />
          <Legend label="Proteína" color={PALETTE.protein} p={protein} unit="g" />
          <Legend
            label="Agua"
            color={PALETTE.water}
            p={water}
            unit={volumeUnit === 'l' ? 'L' : 'ml'}
            format={(ml) => `${round(volumeToDisplay(ml, volumeUnit), 2)}`}
          />
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4">
        <MacroLine label="Carbohidratos" p={carbs} />
        <MacroLine label="Grasas" p={fat} />
      </div>
    </button>
  );
}

function Ring({
  p,
  size,
  color,
  track,
}: {
  p: MacroProgress;
  size: number;
  color: string;
  track: string;
}) {
  return (
    <ProgressRing
      percent={p.percent}
      size={size}
      strokeWidth={13}
      color={color}
      trackClassName={track}
      className="!absolute"
      ariaLabel={`${Math.round(p.percent)} por ciento`}
    />
  );
}

function Legend({
  label,
  color,
  p,
  unit,
  format,
}: {
  label: string;
  color: string;
  p: MacroProgress;
  unit?: string;
  format?: (value: number) => string;
}) {
  const show = format ?? ((v: number) => `${round(v)}`);
  return (
    <div>
      <p className="text-sm font-medium text-ink">{label}</p>
      <p className="nums text-xl font-semibold leading-6" style={{ color }}>
        {show(p.consumed)}
        <span className="text-sm font-medium">
          /{show(p.target)}
          {unit ? ` ${unit}` : ''}
        </span>
      </p>
    </div>
  );
}

function MacroLine({ label, p }: { label: string; p: MacroProgress }) {
  return (
    <div>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="nums text-base font-semibold text-ink">
        {round(p.consumed)}
        <span className="font-normal text-ink-muted"> / {round(p.target)} g</span>
      </p>
    </div>
  );
}

// Tarjeta de resumen al estilo de Salud: título, metadato con chevron y el valor grande debajo.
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
        <span className="text-base font-semibold text-ink">{title}</span>
        <span className="flex items-center gap-2 text-sm text-ink-faint">
          {meta}
          <Caret dir="right" />
        </span>
      </button>
      <div className="mt-2 flex items-end justify-between gap-3">
        <div className="min-w-0">{children}</div>
        {action}
      </div>
    </section>
  );
}

function TileAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 rounded-full bg-white/[0.08] px-4 py-1.5 text-sm font-semibold text-brand-500 transition active:scale-95"
    >
      {children}
    </button>
  );
}

function Value({ main, detail }: { main: string; detail?: string | undefined }) {
  return (
    <p className="nums truncate">
      <span className="text-2xl font-semibold text-ink">{main}</span>
      {detail && <span className="ml-2 text-base text-ink-muted">{detail}</span>}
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
          <p className="truncate text-2xl font-semibold text-ink">{data.activeSession.name}</p>
          <p className="text-sm text-brand-500">En curso</p>
        </div>
        <button
          className="btn-primary shrink-0"
          onClick={() => navigate(`/entrenamiento/sesion/${id}`)}
        >
          Continuar
        </button>
      </div>
    );
  }
  if (data.routinesToday.length > 0) {
    return (
      <p className="truncate text-2xl font-semibold text-ink">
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
