export type ChipOption = { value: string; label: string; count?: number };

/** Filtro de una lista: un chip por opción, `aria-pressed` en el elegido y, si se da, cuántos elementos tiene cada una. */
export default function Chips({
  options,
  value,
  onChange,
  label,
  className = '',
}: {
  options: ChipOption[];
  value: string;
  onChange: (next: string) => void;
  /** Nombre del grupo para el lector de pantalla («Qué salidas ver»). */
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap gap-1.5 ${className}`}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && (
            <>
              {' '}
              <span className="tabular-nums opacity-90">{o.count}</span>
            </>
          )}
        </button>
      ))}
    </div>
  );
}
