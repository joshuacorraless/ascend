import type { ReactNode } from 'react';
import { BackButton } from './BackButton';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Rótulo pequeño sobre el título. */
  eyebrow?: string;
  right?: ReactNode;
}

// Encabezado de sección: sin barra de pestañas, cada sección regresa a Inicio.
export function PageHeader({ title, subtitle, eyebrow, right }: PageHeaderProps) {
  return (
    <div>
      <BackButton to="/" label="Inicio" />
      <header className="mt-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-3xl font-bold text-ink">{title}</h1>
          {subtitle && <p className="mt-1.5 text-base text-ink-muted">{subtitle}</p>}
        </div>
        {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
      </header>
    </div>
  );
}
