import { useId } from 'react';
import { cn } from '@/lib/cn';

// Emblema de la marca: dos chevrones ascendentes sobre negro (mismo dibujo que el ícono de la app).
export function AscendMark({ className }: { className?: string }) {
  const gradient = `mark-${useId().replace(/:/g, '')}`;
  return (
    <div className={cn('overflow-hidden rounded-[22%]', className)} aria-hidden>
      <svg viewBox="0 0 512 512" className="h-full w-full">
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2C2C2E" />
            <stop offset="1" stopColor="#0A0A0B" />
          </linearGradient>
        </defs>
        <rect width="512" height="512" fill={`url(#${gradient})`} />
        <g fill="none" strokeWidth="41" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="161,361 256,266 351,361" stroke="#6E6E73" />
          <polyline points="161,247 256,151 351,247" stroke="#F5F5F7" />
        </g>
      </svg>
    </div>
  );
}
