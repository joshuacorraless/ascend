import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';

const GROUPS = [
  [
    { to: '/alimentacion', label: 'Comida' },
    { to: '/entrenamiento', label: 'Gym' },
    { to: '/progreso', label: 'Progreso' },
  ],
  [
    { to: '/agua', label: 'Agua' },
    { to: '/sueno', label: 'Sueño' },
    { to: '/peso', label: 'Peso' },
    { to: '/suplementos', label: 'Suplementos' },
  ],
  [{ to: '/ajustes', label: 'Ajustes' }],
] as const;

// Menú desplegable al estilo de iOS actual: nace del botón y lo cubre, panel de vidrio con
// esquinas amplias y filas sin separadores. Reemplaza la barra de pestañas.
export function NavMenu() {
  const navigate = useNavigate();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null);
  const open = anchor !== null;

  const close = () => {
    setAnchor(null);
    trigger.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const items = [
        ...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []),
      ];
      const current = items.indexOf(document.activeElement as HTMLButtonElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(current + step + items.length) % items.length]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const toggle = () => {
    if (open) return close();
    const rect = trigger.current!.getBoundingClientRect();
    setAnchor({ top: rect.top, right: window.innerWidth - rect.right });
  };

  return (
    <>
      <button
        ref={trigger}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-8 rounded-full bg-white/[0.1] px-3.5 text-sm font-semibold text-ink ring-1 ring-inset ring-white/[0.06] transition duration-300 ease-ascend active:scale-95"
      >
        Menú
      </button>
      {anchor &&
        createPortal(
          <div className="fixed inset-0 z-40">
            <div className="absolute inset-0" onClick={close} />
            <div
              ref={menu}
              role="menu"
              aria-label="Secciones"
              className="absolute w-[15.5rem] origin-top-right animate-menu rounded-[26px] bg-[rgb(38_38_40/0.66)] p-1.5 shadow-[0_24px_60px_-10px_rgb(0_0_0/0.75)] ring-1 ring-inset ring-white/[0.1] backdrop-blur-[30px] backdrop-saturate-[1.8]"
              style={{ top: anchor.top, right: anchor.right }}
            >
              {GROUPS.map((group, g) => (
                <div key={g} role="group">
                  {g > 0 && <div role="separator" className="mx-3.5 my-1.5 h-px bg-white/[0.12]" />}
                  {group.map(({ to, label }) => (
                    <button
                      key={to}
                      role="menuitem"
                      onClick={() => {
                        setAnchor(null);
                        navigate(to);
                      }}
                      className="flex h-11 w-full items-center rounded-[18px] px-3.5 text-left text-base text-ink outline-none transition-colors duration-150 focus-visible:bg-white/[0.1] active:bg-white/[0.14]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
