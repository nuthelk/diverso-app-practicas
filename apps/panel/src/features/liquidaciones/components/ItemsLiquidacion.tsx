import DataTable, { type Column } from '@/shared/ui/DataTable';
import { cop, shortDate } from '@/shared/lib/format';
import { etiquetaTipoItem, type LiquidacionItem } from '../model/liquidaciones';

const COLUMNAS: Column[] = [
  { key: 'reserva', title: 'Reserva', primary: true },
  { key: 'plan', title: 'Plan' },
  { key: 'fecha', title: 'Fecha' },
  { key: 'concepto', title: 'Concepto' },
  { key: 'bruto', title: 'Bruto', num: true },
  { key: 'comision', title: 'Comisión', num: true },
  { key: 'neto', title: 'Neto', num: true },
];

/** Los ajustes y los netos negativos van en la tinta de urgencia. */
const esAjuste = (it: LiquidacionItem) => it.tipo === 'ajuste' || it.monto_neto < 0;

function celda(it: LiquidacionItem, c: Column) {
  switch (c.key) {
    case 'reserva':
      return <span className="font-semibold whitespace-nowrap">{it.bookings?.codigo ?? '—'}</span>;
    case 'plan':
      return <span className="block max-w-sm truncate text-tinta-2">{it.bookings?.plan_dates?.plans?.titulo ?? '—'}</span>;
    case 'fecha':
      return (
        <span className="whitespace-nowrap">{it.bookings?.plan_dates?.fecha ? shortDate(it.bookings.plan_dates.fecha) : '—'}</span>
      );
    case 'concepto':
      return <span className={esAjuste(it) ? 'font-semibold text-heliconia' : ''}>{etiquetaTipoItem(it.tipo)}</span>;
    case 'bruto':
      return cop(it.monto_bruto);
    case 'comision':
      return <span className="text-prueba-ink">{cop(it.comision)}</span>;
    default:
      return <span className="font-bold">{cop(it.monto_neto)}</span>;
  }
}

export default function ItemsLiquidacion({ items }: { items: LiquidacionItem[] }) {
  return (
    <DataTable caption="Reservas de la liquidación" columns={COLUMNAS} rows={items} rowKey={(it) => it.id} cell={celda} />
  );
}
