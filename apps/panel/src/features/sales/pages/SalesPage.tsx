import { useId, useRef, useState } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import Select from '@/shared/ui/Select';
import Chips from '@/shared/ui/Chips';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Spinner from '@/shared/ui/Spinner';
import { cop, shortDate, plural } from '@/shared/lib/format';
import { paginate } from '@/shared/lib/pagination';
import Pager from '@/shared/ui/Pager';
import type { SaleRow } from '../model/sales';
import {
  ALL_PLANS,
  paidSales,
  salesTotals,
  filterSales,
  filterByPlan,
  planTitles,
  hasRange,
  rangeIssue,
  rangeNote,
  emptyRangeTitle,
  lastDays,
  NO_RANGE,
  type SalesFilter,
  type TripRange,
} from '../model/sales';
import { useSales } from '../hooks/useSales';

const FILTERS: { value: SalesFilter; label: string; emptyTitle: string }[] = [
  { value: 'all', label: 'Todas', emptyTitle: 'Sin ventas aquí' },
  { value: 'paid', label: 'Pagadas', emptyTitle: 'Ninguna venta pagada' },
  { value: 'pending', label: 'Pendientes', emptyTitle: 'Ninguna venta pendiente de pago' },
  { value: 'cancelled', label: 'Canceladas', emptyTitle: 'Ninguna venta cancelada' },
];

/** Reservas por página de la tabla. */
const PAGE_SIZE = 12;

/** Con «Ver los últimos 30 días» el rango se ensancha a este largo. */
const WIDE_RANGE_DAYS = 30;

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

/** Las reservas pagadas son confirmadas (por viajar) o completadas (ya viajaron): para la agencia las dos están «Pagadas». */
function SalePill({ status }: { status: string }) {
  if (status === 'confirmada' || status === 'completada') return <span className="pill pill-ok">Pagada</span>;
  if (status === 'pendiente_pago') return <span className="pill pill-warning">Pendiente de pago</span>;
  if (status === 'cancelada') return <span className="pill pill-error">Cancelada</span>;
  return <StatusPill status={status} />;
}

/** Comisión y saldo solo existen donde hubo cobro: en las demás filas, una raya con su texto para el lector de pantalla. */
function NoCharge() {
  return (
    <>
      <span aria-hidden="true" className="text-ink-3">
        —
      </span>{' '}
      <span className="sr-only">Sin cobro</span>
    </>
  );
}

function cell(v: SaleRow, column: Column) {
  const charged = paidSales([v]).length > 0;
  switch (column.key) {
    case 'codigo':
      return <span className="font-semibold whitespace-nowrap">{v.codigo}</span>;
    case 'plan_titulo':
      return <span className="block max-w-sm truncate font-medium">{v.plan_titulo}</span>;
    case 'fecha':
      return <span className="whitespace-nowrap">{shortDate(v.fecha)}</span>;
    case 'pax':
      return v.pax;
    case 'monto_total':
      return cop(v.monto_total);
    case 'comision':
      return charged ? cop(v.comision) : <NoCharge />;
    case 'saldo_agencia':
      return charged ? <span className="font-semibold">{cop(v.saldo_agencia)}</span> : <NoCharge />;
    default:
      return <SalePill status={v.booking_estado} />;
  }
}

/** Un campo de fecha en línea: la etiqueta a la izquierda del control, como en la fila de filtros del diseño. */
const DATE_LABEL = 'inline-flex items-center gap-2 text-detail font-medium text-ink-3';
const DATE_INPUT = 'field min-h-9 w-40 py-1.5';

export default function SalesPage() {
  // Lo que dicen los campos de fecha y el último rango válido, que es el que se consulta.
  const [range, setRange] = useState<TripRange>(NO_RANGE);
  const [applied, setApplied] = useState<TripRange>(NO_RANGE);
  const { loading, updating, error, updateError, data, reload } = useSales(applied);
  const { sales, commissionPct } = data;
  const [filter, setFilter] = useState<SalesFilter>('all');
  const [plan, setPlan] = useState(ALL_PLANS);
  const [page, setPage] = useState(1);
  const issueId = useId();
  const fromInput = useRef<HTMLInputElement>(null);
  const issue = rangeIssue(range);

  function changeRange(next: TripRange) {
    setRange(next);
    setPage(1);
    if (!rangeIssue(next)) setApplied(next);
  }

  function clearRange() {
    changeRange(NO_RANGE);
    // El botón desaparece: el foco sigue en el primer campo de fecha.
    fromInput.current?.focus();
  }

  function changePlan(next: string) {
    setPlan(next);
    setPage(1);
  }

  function changeFilter(next: string) {
    setFilter(next as SalesFilter);
    setPage(1);
  }

  /** «Ver todas»: quita el filtro de estado y el de plan (las fechas se quedan). */
  function showAll() {
    setFilter('all');
    changePlan(ALL_PLANS);
  }

  if (loading) return <PageSkeleton rows={5} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;

  // El plan acota la tabla, las cifras y los conteos de cada estado; el estado solo acota la tabla.
  const scoped = filterByPlan(sales, plan);
  const filtered = filterSales(scoped, filter);
  const paged = paginate(filtered, page, PAGE_SIZE);
  const paid = paidSales(scoped);
  const totals = salesTotals(paid);
  const statusOptions = FILTERS.map(({ value, label }) => ({ value, label, count: filterSales(scoped, value).length }));
  const planOptions = [
    { value: ALL_PLANS, label: 'Todos los planes' },
    ...planTitles(sales, plan).map((title) => ({ value: title, label: title })),
  ];
  const emptyTitle = FILTERS.find((f) => f.value === filter)!.emptyTitle;
  const wide = lastDays(WIDE_RANGE_DAYS);
  const alreadyWide = applied.from === wide.from && applied.to === wide.to;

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
        action={
          <>
            {/* Filtran por la fecha del viaje (la columna «Fecha»), no por el día en que se hizo la reserva. */}
            <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <legend className="sr-only">Fecha del viaje</legend>
              <label className={DATE_LABEL}>
                Desde
                <input
                  ref={fromInput}
                  type="date"
                  className={DATE_INPUT}
                  value={range.from}
                  max={range.to || undefined}
                  onChange={(e) => changeRange({ ...range, from: e.target.value })}
                />
              </label>
              <label className={DATE_LABEL}>
                Hasta
                <input
                  type="date"
                  className={DATE_INPUT}
                  value={range.to}
                  min={range.from || undefined}
                  aria-invalid={issue ? 'true' : undefined}
                  aria-describedby={issue ? issueId : undefined}
                  onChange={(e) => changeRange({ ...range, to: e.target.value })}
                />
              </label>
              {hasRange(range) && (
                <button type="button" className="btn btn-text btn-sm" onClick={clearRange}>
                  Limpiar fechas
                </button>
              )}
            </fieldset>
            <Select label="Plan" className="w-48" options={planOptions} value={plan} onChange={changePlan} />
            <Chips label="Estado de la reserva" options={statusOptions} value={filter} onChange={changeFilter} />
          </>
        }
      />

      {issue && (
        <ErrorAlert id={issueId} className="mt-3 text-detail">
          {issue}
        </ErrorAlert>
      )}
      {updating && (
        <p className="mt-3 flex items-center gap-2 text-detail text-ink-2" role="status">
          <Spinner className="size-4 motion-reduce:animate-none" /> Buscando las ventas de esas fechas…
        </p>
      )}
      {updateError && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>No pudimos traer las ventas de esas fechas: {updateError}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
            Reintentar
          </button>
        </div>
      )}

      <div className="mt-5">
        <MetricsStrip columns={3}>
          <Metric
            label="Ventas pagadas"
            value={cop(totals.total)}
            sub={`${rangeNote(applied)} · ${paid.length} ${plural(paid.length, 'reserva', 'reservas')}`}
          />
          <Metric label={`Comisión (${commissionPct} %)`} value={cop(totals.commission)} sub={`${commissionPct} % de las ventas pagadas`} />
          <Metric label="Saldo a recibir" value={cop(totals.balance)} sub="Ventas menos comisión" />
        </MetricsStrip>
      </div>

      <Card
        title="Detalle por reserva"
        description="Las cifras de arriba cuentan solo las ventas pagadas (confirmadas y completadas)."
        flush
        className="mt-5"
      >
        <DataTable
          caption="Ventas, una fila por reserva"
          columns={COLUMNS}
          rows={paged.items}
          rowKey={(v) => v.booking_id}
          cell={cell}
          empty={
            sales.length === 0 ? (
              hasRange(applied) ? (
                <Empty icon="search" title={emptyRangeTitle(applied)} message="Ninguna reserva tiene viaje en esas fechas.">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={alreadyWide ? clearRange : () => changeRange(wide)}>
                    {alreadyWide ? 'Ver todas las fechas' : `Ver los últimos ${WIDE_RANGE_DAYS} días`}
                  </button>
                </Empty>
              ) : (
                <Empty icon="receipt" title={emptyTitle} message="Cuando los viajeros reserven tus planes, verás aquí cada venta." />
              )
            ) : (
              <Empty icon="receipt" title={emptyTitle} message="Ninguna reserva cumple este filtro.">
                <button type="button" className="btn btn-secondary" onClick={showAll}>
                  Ver todas
                </button>
              </Empty>
            )
          }
        />
        <Pager paged={paged} onPage={setPage} />
      </Card>
    </Page>
  );
}
