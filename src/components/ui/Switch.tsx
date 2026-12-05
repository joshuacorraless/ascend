import { cn } from '@/lib/cn';

// Interruptor estilo iOS para opciones de sí o no.
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ease-ascend disabled:opacity-40',
        checked ? 'bg-success' : 'bg-[rgb(120_120_128/0.32)]',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgb(0_0_0/0.15),0_3px_1px_rgb(0_0_0/0.06)] transition-transform duration-300 ease-ascend',
          checked && 'translate-x-5',
        )}
      />
    </button>
  );
}
