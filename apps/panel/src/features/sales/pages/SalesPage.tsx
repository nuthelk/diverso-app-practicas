import { useRef, useState } from 'react';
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
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Spinner from '@/shared/ui/Spinner';
import { cop, shortDate, plural } from '@/shared/lib/format';
import type { SaleRow } from '../model/sales';
import {
  paidSales,
  salesTotals,
  filterSales,
  hasRange,
  rangeIssue,
  NO_RANGE,
  type SalesFilter,
  type TripRange,
} from '../model/sales';
import { useSales } from '../hooks/useSales';

const FILTERS: { value: SalesFilter; label: string; emptyTitle: string }[] = [
  { value: 'all', label: 'Todas', emptyTitle: 'Sin ventas aquí' },
  { value: 'confirmed', label: 'Confirmadas', emptyTitle: 'Ninguna venta confirmada' },
  { value: 'completed', label: 'Completadas', emptyTitle: 'Ninguna venta completada' },
  { value: 'cancelled', label: 'Canceladas', emptyTitle: 'Ninguna venta cancelada' },
  { value: 'pending', label: 'Pendientes de pago', emptyTitle: 'Ninguna venta pendiente de pago' },
];

/** Lo que va al lado de un campo de fecha baja lo que mide su etiqueta (`.field-label`) y queda a la altura del campo. */
const BESIDE_FIELD = 'sm:mt-[calc(var(--text-detail)*var(--text-detail--line-height)+6px)]';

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
      return <span className="block max-w-sm truncate text-ink-2">{v.plan_titulo}</span>;
    case 'fecha':
      return <span className="whitespace-nowrap">{shortDate(v.fecha)}</span>;
    case 'pax':
      return v.pax;
    case 'monto_total':
      return cop(v.monto_total);
    case 'comision':
      return <span className="text-sandbox-ink">- {cop(v.comision)}</span>;
    case 'saldo_agencia':
      return <span className="font-bold">{cop(v.saldo_agencia)}</span>;
    default:
      return <StatusPill status={v.booking_estado} />;
  }
}

export default function SalesPage() {
  // Lo que dicen los campos de fecha y el último rango válido, que es el que se consulta.
  const [range, setRange] = useState<TripRange>(NO_RANGE);
  const [applied, setApplied] = useState<TripRange>(NO_RANGE);
  const { loading, updating, error, updateError, data, reload } = useSales(applied);
  const { sales, commissionPct } = data;
  const [filter, setFilter] = useState<SalesFilter>('all');
  const fromInput = useRef<HTMLInputElement>(null);
  const issue = rangeIssue(range);

  function changeRange(next: TripRange) {
    setRange(next);
    if (!rangeIssue(next)) setApplied(next);
  }

  function clearRange() {
    changeRange(NO_RANGE);
    // El botón desaparece: el foco sigue en el primer campo de fecha.
    fromInput.current?.focus();
  }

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
            <a className="link" href="#/liquidaciones">
              Liquidaciones
            </a>
            .
          </>
        }
      />

      <fieldset className="mt-6">
        {/* Filtran por la fecha del viaje (la columna «Fecha»), no por el día en que se hizo la reserva. */}
        <legend className="section-label mb-2">Fecha del viaje</legend>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <Field
            label="Desde"
            className="w-full sm:w-48"
            control={(attrs) => (
              <input
                {...attrs}
                ref={fromInput}
                type="date"
                className="field"
                value={range.from}
                max={range.to || undefined}
                onChange={(e) => changeRange({ ...range, from: e.target.value })}
              />
            )}
          />
          <Field
            label="Hasta"
            className="w-full sm:w-48"
            error={issue ?? undefined}
            control={(attrs) => (
              <input
                {...attrs}
                type="date"
                className="field"
                value={range.to}
                min={range.from || undefined}
                onChange={(e) => changeRange({ ...range, to: e.target.value })}
              />
            )}
          />
          {hasRange(range) && (
            <button type="button" className={`btn btn-text ${BESIDE_FIELD}`} onClick={clearRange}>
              Limpiar fechas
            </button>
          )}
          {updating && (
            <p className={`flex min-h-11 items-center gap-2 text-detail text-ink-2 ${BESIDE_FIELD}`} role="status">
              <Spinner className="size-4 motion-reduce:animate-none" /> Buscando las ventas de esas fechas…
            </p>
          )}
        </div>
        {updateError && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <ErrorAlert>No pudimos traer las ventas de esas fechas: {updateError}</ErrorAlert>
            <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
              Reintentar
            </button>
          </div>
        )}
      </fieldset>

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
            <h2 className="text-section">Detalle por reserva</h2>
            <p className="text-detail text-ink-2">Las cifras de arriba cuentan solo las ventas pagadas (confirmadas y completadas).</p>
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
              <Empty
                icon="receipt"
                title={emptyTitle}
                message={
                  hasRange(applied)
                    ? 'Ninguna reserva tiene viaje en esas fechas.'
                    : 'Cuando los viajeros reserven tus planes, verás aquí cada venta.'
                }
              />
            ) : (
              <Empty icon="receipt" title={emptyTitle} message="Ninguna reserva cumple este filtro.">
                <button type="button" className="btn btn-secondary" onClick={() => setFilter('all')}>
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
