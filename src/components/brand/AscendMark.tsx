import { cn } from '@/lib/cn';

// Emblema de la marca: cuatro barras en ascenso, una por color de la paleta.
export function AscendMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[22%] bg-paper',
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" fill="none">
        <rect x="7.2" y="27" width="6" height="12" rx="2.4" fill="#FF375F" />
        <rect x="16.4" y="20" width="6" height="19" rx="2.4" fill="#FFD60A" />
        <rect x="25.6" y="13" width="6" height="26" rx="2.4" fill="#64D2FF" />
        <rect x="34.8" y="6" width="6" height="33" rx="2.4" fill="#30D158" />
      </svg>
    </div>
  );
}
