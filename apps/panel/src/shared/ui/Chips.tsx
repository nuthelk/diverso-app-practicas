export type ChipOption = { value: string; label: string; count?: number };

/** Filtro de una lista: un botón por opción en una pista segmentada, `aria-pressed` en el elegido y, si se da, cuántos elementos tiene cada una. */
export default function Chips({
  options,
  value,
  onChange,
  label,
  size = 'default',
  className = '',
}: {
  options: ChipOption[];
  value: string;
  onChange: (next: string) => void;
  /** Nombre del grupo para el lector de pantalla («Qué salidas ver»). */
  label: string;
  /** `sm` para un filtro dentro de la cabecera de una tarjeta. */
  size?: 'default' | 'sm';
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`seg ${size === 'sm' ? 'seg-sm' : ''} ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && (
            <>
              {' '}
              <span className="text-note font-semibold text-ink-3 tabular-nums">{o.count}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
