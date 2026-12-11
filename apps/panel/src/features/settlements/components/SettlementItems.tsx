import DataTable, { type Column } from '@/shared/ui/DataTable';
import { cop, plural, shortDate } from '@/shared/lib/format';
import { itemTypeLabel, itemsTotals, type SettlementItem } from '../model/settlements';

const COLUMNS: Column[] = [
  { key: 'booking', title: 'Reserva', primary: true },
  { key: 'plan', title: 'Plan' },
  { key: 'date', title: 'Fecha' },
  { key: 'concept', title: 'Concepto' },
  { key: 'gross', title: 'Bruto', num: true },
  { key: 'commission', title: 'Comisión', num: true },
  { key: 'net', title: 'Neto', num: true },
];

/** Para el detalle junto a la lista: la fecha y el concepto van bajo el código de la reserva, y la tabla cierra con totales. */
const COMPACT_COLUMNS: Column[] = [
  { key: 'booking', title: 'Reserva', primary: true },
  { key: 'plan', title: 'Plan' },
  { key: 'gross', title: 'Bruto', num: true },
  { key: 'commission', title: 'Comisión', num: true },
  { key: 'net', title: 'Neto', num: true },
];

/** Los ajustes y los netos negativos van en la tinta de urgencia. */
const isAdjustment = (it: SettlementItem) => it.tipo === 'ajuste' || it.monto_neto < 0;

function cell(it: SettlementItem, c: Column) {
  switch (c.key) {
    case 'booking':
      return <span className="font-semibold whitespace-nowrap">{it.bookings?.codigo ?? '—'}</span>;
    case 'plan':
      return <span className="block max-w-sm truncate text-ink-2">{it.bookings?.plan_dates?.plans?.titulo ?? '—'}</span>;
    case 'date':
      return (
        <span className="whitespace-nowrap">{it.bookings?.plan_dates?.fecha ? shortDate(it.bookings.plan_dates.fecha) : '—'}</span>
      );
    case 'concept':
      return <span className={isAdjustment(it) ? 'font-semibold text-bad' : ''}>{itemTypeLabel(it.tipo)}</span>;
    case 'gross':
      return cop(it.monto_bruto);
    case 'commission':
      return <span className="text-warn">{cop(it.comision)}</span>;
    default:
      return <span className="font-bold">{cop(it.monto_neto)}</span>;
  }
}

function compactCell(it: SettlementItem, c: Column) {
  if (c.key !== 'booking') return cell(it, c);
  const date = it.bookings?.plan_dates?.fecha;
  return (
    <>
      <span className="font-semibold whitespace-nowrap">{it.bookings?.codigo ?? '—'}</span>{' '}
      <span className={`block text-note font-normal ${isAdjustment(it) ? 'font-semibold text-bad' : 'text-ink-3'}`}>
        {date ? `${shortDate(date)} · ` : ''}
        {itemTypeLabel(it.tipo)}
      </span>
    </>
  );
}

/** Las reservas de una liquidación. `compact`: el detalle junto a la lista (menos columnas y una fila de totales). */
export default function SettlementItems({ items, compact = false }: { items: SettlementItem[]; compact?: boolean }) {
  const totals = itemsTotals(items);
  return (
    <DataTable
      caption="Reservas de la liquidación"
      columns={compact ? COMPACT_COLUMNS : COLUMNS}
      rows={items}
      rowKey={(it) => it.id}
      cell={compact ? compactCell : cell}
      footer={
        compact && (
          <tr>
            <th scope="row" colSpan={2} className="text-left">
              Total · {totals.bookings} {plural(totals.bookings, 'reserva', 'reservas')}
            </th>{' '}
            <td className="num" data-th="Bruto">
              {cop(totals.gross)}
            </td>{' '}
            <td className="num" data-th="Comisión">
              {cop(totals.commission)}
            </td>{' '}
            <td className="num" data-th="Neto">
              {cop(totals.net)}
            </td>
          </tr>
        )
      }
    />
  );
}
