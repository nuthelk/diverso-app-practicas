import DataTable, { type Column } from '@/shared/ui/DataTable';
import { cop, shortDate } from '@/shared/lib/format';
import { itemTypeLabel, type SettlementItem } from '../model/settlements';

const COLUMNS: Column[] = [
  { key: 'booking', title: 'Reserva', primary: true },
  { key: 'plan', title: 'Plan' },
  { key: 'date', title: 'Fecha' },
  { key: 'concept', title: 'Concepto' },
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
      return <span className="block max-w-sm truncate text-tinta-2">{it.bookings?.plan_dates?.plans?.titulo ?? '—'}</span>;
    case 'date':
      return (
        <span className="whitespace-nowrap">{it.bookings?.plan_dates?.fecha ? shortDate(it.bookings.plan_dates.fecha) : '—'}</span>
      );
    case 'concept':
      return <span className={isAdjustment(it) ? 'font-semibold text-heliconia' : ''}>{itemTypeLabel(it.tipo)}</span>;
    case 'gross':
      return cop(it.monto_bruto);
    case 'commission':
      return <span className="text-prueba-ink">{cop(it.comision)}</span>;
    default:
      return <span className="font-bold">{cop(it.monto_neto)}</span>;
  }
}

export default function SettlementItems({ items }: { items: SettlementItem[] }) {
  return (
    <DataTable caption="Reservas de la liquidación" columns={COLUMNS} rows={items} rowKey={(it) => it.id} cell={cell} />
  );
}
