import { useEffect, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useSettings } from '@/app/providers/settings';
import { useToday } from '@/app/hooks/useToday';
import { useToast } from '@/app/providers/toast';
import { getRepositories } from '@/lib/repositories';
import { newEntity, touch } from '@/lib/factories';
import {
  SLEEP_RECOMMENDED_HOURS,
  formatSleepDuration,
  sleepMinutes,
  sleepStats,
  type SleepStats,
} from '@/lib/domain';
import {
  addDaysToKey,
  formatKeyRelative,
  rangeOfKeys,
  WEEKDAY_LABELS,
  weekdayOfKey,
} from '@/lib/datetime';
import { PALETTE } from '@/lib/palette';
import { sleepEntrySchema, type SleepEntry } from '@/lib/schema';

const RANGES = [
  { value: '7', label: '7 días' },
  { value: '30', label: '30 días' },
] as const;

export function SleepScreen() {
  const { settings } = useSettings();
  const { dateKey } = useToday();
  const repos = getRepositories();
  const [range, setRange] = useState<(typeof RANGES)[number]['value']>('7');

  const from = addDaysToKey(dateKey, -29);
  const entries = useLiveQuery(
    () => repos.sleep.listRange(from, dateKey),
    [from, dateKey],
    [] as SleepEntry[],
  );
  const list = entries ?? [];
  const rangeFrom = addDaysToKey(dateKey, -Number(range) + 1);
  const inRange = list.filter((e) => e.localDate >= rangeFrom);
  const stats = sleepStats(inRange);
  const last = list.at(-1);

  return (
    <div className="space-y-5">
      <PageHeader title="Sueño" />

      <section className="card">
        <p className="eyebrow">
          {last
            ? last.localDate === dateKey
              ? 'Anoche'
              : formatKeyRelative(last.localDate, settings.timeZone)
            : 'Anoche'}
        </p>
        {last ? (
          <>
            <p className="nums mt-2 text-[1.75rem] font-semibold leading-tight text-ink">
              {formatSleepDuration(sleepMinutes(last.bedtime, last.wakeTime))}
            </p>
            <p className="nums mt-1 text-base text-ink-muted">
              {last.bedtime} – {last.wakeTime}
            </p>
          </>
        ) : (
          <p className="mt-2 text-base text-ink-muted">Sin registros todavía.</p>
        )}
      </section>

      <SleepForm dateKey={dateKey} />

      <section className="card space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">Resumen</h2>
          <SegmentedControl size="sm" value={range} onChange={setRange} options={[...RANGES]} />
        </div>
        {stats ? (
          <>
            <Assessment stats={stats} />
            <div className="grid grid-cols-2 gap-x-4 gap-y-5">
              <Metric label="Promedio" value={formatSleepDuration(stats.averageMinutes)} />
              <Metric
                label={`Entre ${SLEEP_RECOMMENDED_HOURS.min} y ${SLEEP_RECOMMENDED_HOURS.max} h`}
                value={`${stats.nightsInRange} de ${stats.nights} noches`}
              />
              <Metric label="Hora de dormir" value={stats.averageBedtime} />
              <Metric label="Hora de despertar" value={stats.averageWakeTime} />
            </div>
            <NightBars entries={inRange} from={rangeFrom} to={dateKey} />
          </>
        ) : (
          <p className="text-sm text-ink-muted">Sin noches registradas en este periodo.</p>
        )}
      </section>

      {list.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-base font-semibold text-ink">Noches</h2>
          <ul className="card-flush divide-y divide-line">
            {[...list].reverse().map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium text-ink">
                    {formatKeyRelative(e.localDate, settings.timeZone)}
                  </p>
                  <p className="nums text-sm text-ink-muted">
                    {e.bedtime} – {e.wakeTime}
                  </p>
                </div>
                <span className="nums text-base font-semibold text-ink">
                  {formatSleepDuration(sleepMinutes(e.bedtime, e.wakeTime))}
                </span>
                <button
                  className="text-sm text-ink-faint transition hover:text-danger-600"
                  onClick={() => repos.sleep.remove(e.id)}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SleepForm({ dateKey }: { dateKey: string }) {
  const repos = getRepositories();
  const { success, error } = useToast();
  const [date, setDate] = useState(dateKey);
  const [bedtime, setBedtime] = useState('23:00');
  const [wakeTime, setWakeTime] = useState('07:00');
  const existing = useLiveQuery(() => repos.sleep.getByDate(date), [date]);

  // Al elegir una fecha ya registrada, el formulario muestra esa noche para editarla.
  useEffect(() => {
    if (existing) {
      setBedtime(existing.bedtime);
      setWakeTime(existing.wakeTime);
    }
  }, [existing]);

  const valid =
    /^\d{2}:\d{2}$/.test(bedtime) && /^\d{2}:\d{2}$/.test(wakeTime) && bedtime !== wakeTime;

  const save = async () => {
    const entry = existing
      ? touch({ ...existing, bedtime, wakeTime })
      : newEntity<SleepEntry>({ localDate: date, bedtime, wakeTime });
    const parsed = sleepEntrySchema.safeParse(entry);
    if (!parsed.success) {
      error(parsed.error.issues[0]?.message ?? 'Revisa las horas.');
      return;
    }
    await repos.sleep.put(parsed.data);
    success(existing ? 'Noche actualizada.' : 'Noche registrada.');
  };

  return (
    <section className="card space-y-4">
      <h2 className="text-base font-semibold text-ink">Registrar</h2>
      <div className="divide-y divide-line overflow-hidden rounded-xl bg-inset">
        <FieldRow label="Fecha" htmlFor="sleep-date">
          <input
            id="sleep-date"
            type="date"
            className={PILL}
            value={date}
            max={dateKey}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Me dormí" htmlFor="sleep-bed">
          <input
            id="sleep-bed"
            type="time"
            className={PILL}
            value={bedtime}
            onChange={(e) => setBedtime(e.target.value)}
          />
        </FieldRow>
        <FieldRow label="Me desperté" htmlFor="sleep-wake">
          <input
            id="sleep-wake"
            type="time"
            className={PILL}
            value={wakeTime}
            onChange={(e) => setWakeTime(e.target.value)}
          />
        </FieldRow>
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="nums text-base text-ink-muted">
          {valid ? formatSleepDuration(sleepMinutes(bedtime, wakeTime)) : 'Horas incompletas'}
        </p>
        <button className="btn-primary" onClick={save} disabled={!valid}>
          {existing ? 'Actualizar' : 'Guardar'}
        </button>
      </div>
    </section>
  );
}

// Valor editable en cápsula, como las filas de "Añadir datos" de Salud.
const PILL =
  'nums w-36 shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-center text-base text-ink outline-none focus:ring-2 focus:ring-white/30';

function FieldRow({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <label htmlFor={htmlFor} className="text-base text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

function Assessment({ stats }: { stats: SleepStats }) {
  const { min, max } = SLEEP_RECOMMENDED_HOURS;
  const avg = formatSleepDuration(stats.averageMinutes);
  const duration =
    stats.averageMinutes < min * 60
      ? `Duermes ${avg} de promedio, ${formatSleepDuration(min * 60 - stats.averageMinutes)} menos que el mínimo recomendado de ${min} h.`
      : stats.averageMinutes > max * 60
        ? `Duermes ${avg} de promedio, por encima de las ${max} h recomendadas.`
        : `Duermes ${avg} de promedio, dentro de las ${min} a ${max} h recomendadas.`;
  return (
    <div className="space-y-1.5 text-base leading-snug text-ink">
      <p>{duration}</p>
      {stats.nights > 1 && (
        <p className="text-ink-muted">
          Tu hora de dormir cambia {stats.bedtimeVariation} min de una noche a otra en promedio.
        </p>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="nums mt-0.5 text-base font-semibold text-ink">{value}</p>
    </div>
  );
}

function NightBars({ entries, from, to }: { entries: SleepEntry[]; from: string; to: string }) {
  const byDate = new Map(entries.map((e) => [e.localDate, sleepMinutes(e.bedtime, e.wakeTime)]));
  const days = rangeOfKeys(from, to);
  const scale = Math.max(10 * 60, ...byDate.values());
  const { min, max } = SLEEP_RECOMMENDED_HOURS;
  return (
    <div>
      <div className="relative flex h-32 items-end gap-1">
        <div
          aria-hidden
          className="absolute inset-x-0 border-t border-dashed border-white/20"
          style={{ bottom: `${((min * 60) / scale) * 100}%` }}
        />
        {days.map((d) => {
          const minutes = byDate.get(d) ?? 0;
          const ok = minutes >= min * 60 && minutes <= max * 60;
          return (
            <div
              key={d}
              className="flex-1 rounded-t-[4px] transition-[height] duration-700 ease-ascend"
              style={{
                height: minutes ? `${(minutes / scale) * 100}%` : '2px',
                backgroundColor: minutes
                  ? ok
                    ? PALETTE.sleep
                    : 'rgb(255 255 255 / 0.22)'
                  : 'rgb(255 255 255 / 0.08)',
              }}
              title={minutes ? formatSleepDuration(minutes) : 'Sin registro'}
            />
          );
        })}
      </div>
      {days.length <= 7 ? (
        <div className="mt-2 flex gap-1">
          {days.map((d) => (
            <span key={d} className="flex-1 text-center text-xs text-ink-faint">
              {WEEKDAY_LABELS[weekdayOfKey(d)]}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-xs text-ink-faint">La línea marca {min} h.</p>
      )}
    </div>
  );
}
