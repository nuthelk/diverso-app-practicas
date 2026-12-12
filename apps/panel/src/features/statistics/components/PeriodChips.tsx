import SegmentedControl from '@/shared/ui/SegmentedControl';
import { ICONS } from '@/shared/ui/icons';
import { PRESETS, type StatsPeriodKind, type StatsPreset } from '../model/period';

const OPTIONS = [
  ...PRESETS.map((p) => ({ value: p.kind, label: p.text })),
  { value: 'custom', label: 'Personalizado', icon: ICONS.calendar },
];

/**
 * El período de la cabecera, en un control segmentado: «30 días», «3 meses», «6 meses» y «Personalizado» (abre los
 * campos de fecha debajo). Con «Personalizado» abierto, ese es el elegido aunque todavía no se haya aplicado.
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
    <SegmentedControl
      label="Período"
      options={OPTIONS}
      value={value}
      onChange={(next) => (next === 'custom' ? onCustom() : onPreset(next as StatsPreset))}
    />
  );
}
