import { useId, type Dispatch, type SetStateAction } from 'react';
import Chips from '@/shared/ui/Chips';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import type { AgencyFilter } from '@/features/agencies/model/verification';

const FILTERS: { value: AgencyFilter; label: string }[] = [
  { value: 'pending', label: 'Por verificar' },
  { value: 'attention', label: 'RNT por renovar' },
  { value: 'verified', label: 'Verificadas' },
  { value: 'rejected', label: 'Rechazadas' },
  { value: 'all', label: 'Todas' },
];

/** La búsqueda por nombre, RNT o ciudad y las colas de la verificación con cuántas agencias tiene cada una. */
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
  const searchId = useId();
  const options = FILTERS.map((f) => ({ ...f, count: counts[f.value] }));

  return (
    <>
      <div className="relative w-full sm:w-64">
        <label className="sr-only" htmlFor={searchId}>
          Buscar agencias
        </label>
        <Icon path={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nombre, RNT o ciudad"
          className="field min-h-9 pl-9 text-detail"
        />
      </div>
      <Chips label="Qué agencias ver" options={options} value={filter} onChange={(v) => onChoose(v as AgencyFilter)} />
    </>
  );
}
