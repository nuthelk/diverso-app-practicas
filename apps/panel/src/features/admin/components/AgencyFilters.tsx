import type { Dispatch, SetStateAction } from 'react';
import Chips from '@/shared/ui/Chips';
import Field from '@/shared/ui/Field';
import type { AgencyFilter } from '@/features/agencies/model/verification';

const FILTERS: { value: AgencyFilter; label: string }[] = [
  { value: 'pending', label: 'Por verificar' },
  { value: 'attention', label: 'RNT por renovar' },
  { value: 'verified', label: 'Verificadas' },
  { value: 'rejected', label: 'Rechazadas' },
  { value: 'all', label: 'Todas' },
];

export default function AgencyFilters({
  filter,
  counts,
  search,
  setSearch,
  onChoose,
}: {
  filter: AgencyFilter;
  counts: Record<AgencyFilter, number>;
  /** La búsqueda la guarda el padre: el valor y su setter. */
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  onChoose: (filter: AgencyFilter) => void;
}) {
  const options = FILTERS.map((f) => ({ ...f, count: counts[f.value] }));

  return (
    <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-3">
      <Chips label="Qué agencias ver" options={options} value={filter} onChange={(v) => onChoose(v as AgencyFilter)} />
      <Field
        label="Buscar agencias"
        className="w-full sm:ml-auto sm:w-72"
        control={(attrs) => (
          <input
            {...attrs}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, RNT o ciudad"
            className="field"
          />
        )}
      />
    </div>
  );
}
