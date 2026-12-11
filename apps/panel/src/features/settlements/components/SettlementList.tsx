import { useState } from 'react';
import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop } from '@/shared/lib/format';
import Pager from '@/features/sales/components/Pager';
import { paginate } from '@/features/sales/model/pager';
import { settlementTypeLabel, periodText, canExecute, type Settlement } from '../model/settlements';

const COLUMNS: Column[] = [
  { key: 'period', title: 'Periodo', primary: true },
  { key: 'type', title: 'Tipo' },
  { key: 'net', title: 'Neto', num: true },
  { key: 'toPay', title: 'A pagar', num: true },
  { key: 'status', title: 'Estado' },
];

/** Liquidaciones por página de la lista. */
const PAGE_SIZE = 8;

/**
 * «Liquidaciones de la agencia»: una fila por liquidación, de la más reciente a la más antigua. El periodo es un enlace a
 * su página (`#/liquidaciones/:id`) que, sin salir de aquí, elige la liquidación para ver su detalle al lado.
 */
export default function SettlementList({
  settlements,
  selectedId,
  onSelect,
}: {
  settlements: Settlement[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [page, setPage] = useState(0);
  const paged = paginate(settlements, page, PAGE_SIZE);

  function cell(l: Settlement, column: Column) {
    switch (column.key) {
      case 'period': {
        const selected = l.id === selectedId;
        return (
          <a
            className={`whitespace-nowrap hover:underline ${selected ? '-mx-2 rounded-soft bg-sunken px-2 py-1 font-bold' : 'font-semibold'}`}
            href={'#/liquidaciones/' + l.id}
            aria-current={selected ? 'true' : undefined}
            onClick={(e) => {
              e.preventDefault();
              onSelect(l.id);
            }}
          >
            {periodText(l.periodo_inicio, l.periodo_fin)}
          </a>
        );
      }
      case 'type':
        return settlementTypeLabel(l.tipo);
      case 'net':
        return cop(l.monto_neto);
      case 'toPay':
        return <span className="font-semibold">{cop(l.monto_a_pagar)}</span>;
      default:
        // Los `{' '}` separan la píldora de cada nota en el texto (no se ven: las notas son bloques).
        return (
          <div>
            <StatusPill status={l.estado} />{' '}
            {l.estado === 'pendiente' && !canExecute(l) && (
              <div className="mt-0.5 text-detail text-ink-2">Se descontará de la próxima semanal</div>
            )}{' '}
            {l.referencia_prueba && <div className="mt-0.5 text-detail text-ink-2 break-all">{l.referencia_prueba}</div>}
          </div>
        );
    }
  }

  return (
    <Card title="Liquidaciones de la agencia" flush>
      <DataTable
        caption="Liquidaciones de la agencia, de la más reciente a la más antigua"
        columns={COLUMNS}
        rows={paged.items}
        rowKey={(l) => l.id}
        cell={cell}
      />
      <Pager paged={paged} onPage={setPage} />
    </Card>
  );
}
