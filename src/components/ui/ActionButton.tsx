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
        'rounded-full border border-transparent bg-inset px-3.5 py-1.5 text-xs font-medium text-ink-soft',
        'transition duration-300 ease-ascend hover:text-ink active:scale-[0.96]',
        ariaPressed && 'bg-brand-500/20 text-brand-600',
        className,
      )}
    >
      {children}
    </button>
  );
}
