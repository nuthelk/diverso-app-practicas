import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { PRESETS, type StatsPeriodKind, type StatsPreset } from '../model/period';

/**
 * El período de la cabecera: «30 días», «3 meses», «6 meses» y «Personalizado» (abre los campos de fecha debajo).
 * `aria-pressed` marca el elegido; con «Personalizado» abierto, ese es el elegido aunque todavía no se haya aplicado.
 */
export default function PeriodChips({
  value,
  onPreset,
  onCustom,
}: {
  value: StatsPeriodKind;
  onPreset: (kind: StatsPreset) => void;
  onCustom: () => void;
}) {
  return (
    // En el celular, dos por fila: la cabecera no deja que la acción se encoja y los cuatro en fila no caben.
    <div role="group" aria-label="Período" className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {PRESETS.map((p) => (
        <button key={p.kind} type="button" className="chip min-h-11 justify-center" aria-pressed={value === p.kind} onClick={() => onPreset(p.kind)}>
          {p.text}
        </button>
      ))}
      <button type="button" className="chip min-h-11 justify-center" aria-pressed={value === 'custom'} onClick={onCustom}>
        <Icon path={ICONS.calendar} className="size-4" />
        Personalizado
      </button>
    </div>
  );
}
