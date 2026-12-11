import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { numberFromInput } from './number-input';

/**
 * El cupo total de una fecha que ya existe, compacto para la fila: «Menos cupo», el número (se puede escribir) y «Más
 * cupo». `min` es lo ya reservado y `max` el tope: en el límite el botón queda con `aria-disabled` y no hace nada.
 * Un valor fuera de los límites se marca con `aria-invalid` y `describedBy` apunta al mensaje que dice por qué.
 */
export default function DateSpotsStepper({
  label,
  value,
  min,
  max,
  invalid,
  describedBy,
  onChange,
}: {
  /** Nombre del grupo: «Cupo de la fecha del 10 de enero de 2099». */
  label: string;
  value: number | null;
  min: number;
  max: number;
  invalid: boolean;
  describedBy?: string;
  onChange: (value: number | null) => void;
}) {
  const atMin = value != null && value <= min;
  const atMax = value != null && value >= max;
  const step = 'icon-button size-8 border-transparent bg-transparent aria-disabled:cursor-not-allowed aria-disabled:opacity-45';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-0.5">
      <button
        type="button"
        className={step}
        aria-label="Menos cupo"
        aria-disabled={atMin || undefined}
        onClick={() => !atMin && onChange((value ?? min + 1) - 1)}
      >
        <Icon path={ICONS.minus} className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label="Cupo total"
        aria-invalid={invalid ? 'true' : undefined}
        aria-describedby={describedBy}
        min={min}
        max={max}
        step={1}
        value={value ?? ''}
        onChange={(e) => onChange(numberFromInput(e.target.value))}
        className="field figure min-h-8 w-12 [appearance:textfield] px-1 text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        className={step}
        aria-label="Más cupo"
        aria-disabled={atMax || undefined}
        onClick={() => !atMax && onChange((value ?? min - 1) + 1)}
      >
        <Icon path={ICONS.plus} className="size-4" />
      </button>
    </div>
  );
}
