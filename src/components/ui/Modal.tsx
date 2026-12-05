import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Ancho máximo del panel en escritorio. */
  size?: 'md' | 'lg';
}

/**
 * Hoja inferior en móvil / diálogo centrado en escritorio.
 * Cierra con Escape o tocando el fondo. Bloquea el scroll del body.
 * Se monta en <body> para que ningún ancestro animado altere su posición fija.
 */
export function Modal({ open, onClose, title, children, footer, size = 'md' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 animate-fade-in bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div
        className={cn(
          'relative flex max-h-[92dvh] w-full animate-sheet-up flex-col rounded-t-3xl bg-paper shadow-lift',
          'sm:animate-pop sm:rounded-3xl',
          size === 'md' ? 'sm:max-w-md' : 'sm:max-w-2xl',
        )}
      >
        {/* Asidero de la hoja en móvil */}
        <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-white/25 sm:hidden" aria-hidden />
        <div className="grid grid-cols-[4.5rem_1fr_4.5rem] items-center px-3 pb-2 pt-2.5 sm:pt-4">
          <h2 className="col-start-2 text-center text-base font-semibold leading-tight text-ink">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="justify-self-end rounded-full px-2.5 py-1.5 text-base text-brand-600 transition active:opacity-50"
          >
            Cerrar
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3">{children}</div>
        {footer && <div className="border-t border-line px-5 py-4 pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
