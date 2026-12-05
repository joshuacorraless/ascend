import { useNavigate } from 'react-router-dom';
import { Caret } from './Caret';

// Botón "atrás" de barra de navegación iOS: chevron y título de la pantalla anterior en el acento.
export function BackButton({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => navigate(to)}
      className="-ml-1 flex max-w-full items-center gap-1.5 pt-4 text-base text-brand-500 transition active:opacity-50"
    >
      <Caret dir="left" size={9} className="shrink-0" />
      <span className="truncate leading-6">{label}</span>
    </button>
  );
}
