import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';

const ITEMS = [
  { to: '/', label: 'Inicio' },
  { to: '/alimentacion', label: 'Comida' },
  { to: '/entrenamiento', label: 'Gym' },
  { to: '/progreso', label: 'Progreso' },
  { to: '/ajustes', label: 'Ajustes' },
] as const;

// Las pantallas que no están en la barra (agua, sueño, peso, suplementos) cuelgan de Inicio.
function activeIndex(pathname: string): number {
  const index = ITEMS.findIndex((item) => item.to !== '/' && pathname.startsWith(item.to));
  return Math.max(0, index);
}

// Barra de pestañas flotante de vidrio, solo texto; una cápsula se desliza hasta la pestaña activa.
export function BottomNav() {
  const active = activeIndex(useLocation().pathname);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-safe" aria-label="Navegación principal">
      <div className="glass relative mx-auto mb-3 grid max-w-md grid-cols-5 rounded-full p-1 shadow-lift">
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-full bg-white/[0.12] transition-transform duration-500 ease-ascend"
          style={{ width: 'calc((100% - 0.5rem) / 5)', transform: `translateX(${active * 100}%)` }}
        />
        {ITEMS.map(({ to, label }, index) => (
          <Link
            key={to}
            to={to}
            aria-current={index === active ? 'page' : undefined}
            className={cn(
              'relative flex h-12 items-center justify-center rounded-full text-[13px] font-semibold tracking-[-0.01em]',
              'transition duration-300 ease-ascend active:scale-95',
              index === active ? 'text-brand-500' : 'text-ink-muted',
            )}
          >
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
