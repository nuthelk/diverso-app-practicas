/**
 * Barra de avance (cupos vendidos, progreso): `role="meter"` con su valor y su tope. `label` es el nombre que lee el lector de
 * pantalla («9 de 12 cupos vendidos»): la barra sola no dice qué mide. Al llegar al tope (cupo lleno) se pinta con el acento.
 */
export default function Meter({
  value,
  max,
  label,
  size = 'default',
  className = '',
}: {
  value: number;
  max: number;
  label: string;
  size?: 'default' | 'lg';
  className?: string;
}) {
  const ratio = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  const full = max > 0 && value >= max;

  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={`overflow-hidden rounded-pill bg-sunken ${size === 'lg' ? 'h-2' : 'h-1.5'} ${className}`}
    >
      <span className={`block h-full rounded-pill ${full ? 'bg-accent' : 'bg-ink'}`} style={{ width: `${Math.round(ratio * 100)}%` }} />
    </div>
  );
}
