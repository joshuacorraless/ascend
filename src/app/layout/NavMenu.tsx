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

// Menú desplegable de iOS: reemplaza la barra de pestañas para que nada tape el contenido.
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
    setAnchor({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
  };

  return (
    <>
      <button
        ref={trigger}
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        className="h-[34px] rounded-full bg-white/[0.1] px-4 text-sm font-semibold text-ink transition duration-300 ease-ascend active:scale-95"
      >
        Menú
      </button>
      {anchor &&
        createPortal(
          <div className="fixed inset-0 z-40">
            <div className="absolute inset-0 animate-fade-in bg-black/30" onClick={close} />
            <div
              ref={menu}
              role="menu"
              aria-label="Secciones"
              className="absolute w-60 origin-top-right animate-menu overflow-hidden rounded-[14px] bg-[rgb(40_40_42/0.78)] shadow-lift ring-1 ring-white/[0.06] backdrop-blur-2xl backdrop-saturate-150"
              style={{ top: anchor.top, right: anchor.right }}
            >
              {GROUPS.map((group, g) => (
                <div
                  key={g}
                  role="group"
                  className={
                    g > 0
                      ? 'divide-y divide-white/[0.08] border-t-[6px] border-black/25'
                      : 'divide-y divide-white/[0.08]'
                  }
                >
                  {group.map(({ to, label }) => (
                    <button
                      key={to}
                      role="menuitem"
                      onClick={() => {
                        setAnchor(null);
                        navigate(to);
                      }}
                      className="flex h-11 w-full items-center px-4 text-left text-base text-ink outline-none transition-colors focus-visible:bg-white/[0.1] active:bg-white/[0.12]"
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
