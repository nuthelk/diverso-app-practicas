import { useState } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import Chips from '@/shared/ui/Chips';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop, shortDate, plural } from '@/shared/lib/format';
import type { SaleRow } from '../model/sales';
import { paidSales, salesTotals, filterSales, type SalesFilter } from '../model/sales';
import { useSales } from '../hooks/useSales';

const FILTERS: { value: SalesFilter; label: string; emptyTitle: string }[] = [
  { value: 'all', label: 'Todas', emptyTitle: 'Sin ventas aquí' },
  { value: 'paid', label: 'Pagadas', emptyTitle: 'Ninguna venta pagada' },
  { value: 'pending', label: 'Pendientes de pago', emptyTitle: 'Ninguna venta pendiente de pago' },
];

const COLUMNS: Column[] = [
  { key: 'codigo', title: 'Código', primary: true },
  { key: 'plan_titulo', title: 'Plan' },
  { key: 'fecha', title: 'Fecha' },
  { key: 'pax', title: 'Viajeros', num: true },
  { key: 'monto_total', title: 'Monto', num: true },
  { key: 'comision', title: 'Comisión', num: true },
  { key: 'saldo_agencia', title: 'Saldo', num: true },
  { key: 'booking_estado', title: 'Estado' },
];

function cell(v: SaleRow, c: Column) {
  switch (c.key) {
    case 'codigo':
      return <span className="font-semibold whitespace-nowrap">{v.codigo}</span>;
    case 'plan_titulo':
      return <span className="block max-w-sm truncate text-tinta-2">{v.plan_titulo}</span>;
    case 'fecha':
      return <span className="whitespace-nowrap">{shortDate(v.fecha)}</span>;
    case 'pax':
      return v.pax;
    case 'monto_total':
      return cop(v.monto_total);
    case 'comision':
      return <span className="text-prueba-ink">- {cop(v.comision)}</span>;
    case 'saldo_agencia':
      return <span className="font-bold">{cop(v.saldo_agencia)}</span>;
    default:
      return <StatusPill status={v.booking_estado} />;
  }
}

export default function SalesPage() {
  const { loading, error, data } = useSales();
  const { sales, commissionPct } = data;
  const [filter, setFilter] = useState<SalesFilter>('all');

  if (loading) return <PageSkeleton rows={5} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;

  const filtered = filterSales(sales, filter);
  const paid = paidSales(sales);
  const totals = salesTotals(paid);
  const options = FILTERS.map(({ value, label }) => ({ value, label, count: filterSales(sales, value).length }));
  const emptyTitle = FILTERS.find((f) => f.value === filter)!.emptyTitle;

  return (
    <Page>
      <PageHeader
        title="Ventas"
        context={
          <>
            Cada venta con la comisión de Diverso y el saldo que le toca a tu agencia. Compara esos saldos con tus{' '}
            <a className="enlace" href="#/liquidaciones">
              Liquidaciones
            </a>
            .
          </>
        }
      />

      <div className="mt-6">
        <MetricsStrip columns={3}>
          <Metric
            label="Ventas pagadas"
            value={cop(totals.total)}
            sub={`${paid.length} ${plural(paid.length, 'reserva', 'reservas')}`}
          />
          <Metric label={`Comisión (${commissionPct}%)`} value={`- ${cop(totals.commission)}`} tone="warning" />
          <Metric label="Saldo a recibir" value={cop(totals.balance)} primary />
        </MetricsStrip>
      </div>

      <Card label="Detalle de ventas" flush className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-5 pt-4 pb-3">
          <div>
            <h2 className="text-seccion">Detalle por reserva</h2>
            <p className="text-detalle text-tinta-2">Las cifras de arriba cuentan solo las ventas pagadas.</p>
          </div>
          <Chips label="Filtrar ventas" options={options} value={filter} onChange={(v) => setFilter(v as SalesFilter)} />
        </div>

        <DataTable
          caption="Ventas, una fila por reserva"
          columns={COLUMNS}
          rows={filtered}
          rowKey={(v) => v.booking_id}
          cell={cell}
          empty={
            sales.length === 0 ? (
              <Empty icon="receipt" title={emptyTitle} message="Cuando los viajeros reserven tus planes, verás aquí cada venta." />
            ) : (
              <Empty icon="receipt" title={emptyTitle} message="Ninguna reserva cumple este filtro.">
                <button type="button" className="btn btn-secundario" onClick={() => setFilter('all')}>
                  Ver todas
                </button>
              </Empty>
            )
          }
        />
      </Card>
    </Page>
  );
}
