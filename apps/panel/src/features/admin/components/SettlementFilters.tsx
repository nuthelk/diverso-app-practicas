import Chips from '@/shared/ui/Chips';
import type { SettlementsFilter } from '@/features/settlements/model/settlements';

const FILTERS: { value: SettlementsFilter; label: string }[] = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'paid', label: 'Pagadas (prueba)' },
  { value: 'all', label: 'Todas' },
];

export default function SettlementFilters({
  filter,
  counts,
  onChoose,
}: {
  filter: SettlementsFilter;
  counts: Record<SettlementsFilter, number>;
  onChoose: (filter: SettlementsFilter) => void;
}) {
  const options = FILTERS.map((f) => ({ ...f, count: counts[f.value] }));

  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <h2 className="text-section">Liquidaciones</h2>
      <Chips label="Qué liquidaciones ver" options={options} value={filter} onChange={(v) => onChoose(v as SettlementsFilter)} />
    </div>
  );
}
