import Field from '@/shared/ui/Field';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { MAX_SPOTS, MIN_SPOTS, stepSpots } from '../model/plan-dates';
import { numberFromInput } from './number-input';

/** El trazo de «−» (el «+» es `ICONS.plus`). */
const MINUS = 'M5 12h14';

/**
 * El cupo de una salida: «−», el número (se puede escribir; con el teclado, las flechas también lo cambian) y «+».
 * En el tope los botones quedan con `aria-disabled` y no hacen nada, pero conservan el foco de quien los usa.
 */
export default function SpotsStepper({
  label,
  value,
  onChange,
  decrementLabel = 'Quitar un cupo',
  incrementLabel = 'Sumar un cupo',
  className = '',
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  decrementLabel?: string;
  incrementLabel?: string;
  className?: string;
}) {
  const atMin = value != null && value <= MIN_SPOTS;
  const atMax = value != null && value >= MAX_SPOTS;
  const stepButton =
    'grid size-11 shrink-0 place-items-center rounded-field text-ink-2 transition-colors hover:bg-sunken hover:text-ink ' +
    'aria-disabled:cursor-not-allowed aria-disabled:opacity-55 aria-disabled:hover:bg-transparent motion-reduce:transition-none';

  return (
    <Field
      label={label}
      className={className}
      control={(attrs) => (
        // El anillo de foco es el global (`:focus-visible` de app.css) sobre el número o el botón que tenga el foco.
        <div className="flex h-11 w-fit items-center rounded-field border border-edge bg-surface">
          <button
            type="button"
            className={stepButton}
            aria-label={decrementLabel}
            aria-disabled={atMin || undefined}
            onClick={() => !atMin && onChange(stepSpots(value, -1))}
          >
            <Icon path={MINUS} className="size-4" />
          </button>
          <input
            {...attrs}
            type="number"
            inputMode="numeric"
            required
            min={MIN_SPOTS}
            max={MAX_SPOTS}
            step={1}
            value={value ?? ''}
            onChange={(e) => onChange(numberFromInput(e.target.value))}
            className="figure h-full w-14 min-w-0 border-0 bg-transparent text-center text-ink [appearance:textfield]
            [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <button
            type="button"
            className={stepButton}
            aria-label={incrementLabel}
            aria-disabled={atMax || undefined}
            onClick={() => !atMax && onChange(stepSpots(value, 1))}
          >
            <Icon path={ICONS.plus} className="size-4" />
          </button>
        </div>
      )}
    />
  );
}
