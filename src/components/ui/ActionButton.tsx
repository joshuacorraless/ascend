import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

// Botón secundario para filas de acciones (Editar / Duplicar / Archivar).
export function ActionButton({
  children,
  onClick,
  className,
  'aria-pressed': ariaPressed,
}: {
  children: ReactNode;
  onClick: () => void;
  className?: string;
  'aria-pressed'?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={ariaPressed}
      className={cn(
        'rounded-full border border-white/[0.12] bg-gradient-to-b from-white/[0.14] to-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-ink-soft shadow-[inset_0_1px_0_rgb(255_255_255/0.12)]',
        'transition duration-300 ease-ascend hover:text-ink active:scale-[0.96]',
        ariaPressed && 'border-white/30 from-white/[0.28] to-white/[0.12] text-ink',
        className,
      )}
    >
      {children}
    </button>
  );
}
