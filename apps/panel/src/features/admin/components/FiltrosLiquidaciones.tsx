import Chips from '@/shared/ui/Chips';
import type { SettlementsFilter } from '@/features/settlements/model/settlements';

const FILTROS: { valor: SettlementsFilter; etiqueta: string }[] = [
  { valor: 'pending', etiqueta: 'Pendientes' },
  { valor: 'paid', etiqueta: 'Pagadas (prueba)' },
  { valor: 'all', etiqueta: 'Todas' },
];

export default function FiltrosLiquidaciones({
  filtro,
  conteos,
  onelegir,
}: {
  filtro: SettlementsFilter;
  conteos: Record<SettlementsFilter, number>;
  onelegir: (filtro: SettlementsFilter) => void;
}) {
  const opciones = FILTROS.map((f) => ({ value: f.valor, label: f.etiqueta, count: conteos[f.valor] }));

  return (
    <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2">
      <h2 className="text-seccion">Liquidaciones</h2>
      <Chips label="Qué liquidaciones ver" options={opciones} value={filtro} onChange={(v) => onelegir(v as SettlementsFilter)} />
    </div>
  );
}
