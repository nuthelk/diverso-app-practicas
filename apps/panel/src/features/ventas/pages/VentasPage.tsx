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
import type { VentaRow } from '../model/ventas';
import { ventasPagadas, totalesVentas, filtrarVentas, type FiltroVentas } from '../model/ventas';
import { useVentas } from '../hooks/useVentas';

const FILTROS: { valor: FiltroVentas; etiqueta: string; ninguna: string }[] = [
  { valor: 'todas', etiqueta: 'Todas', ninguna: 'Sin ventas aquí' },
  { valor: 'confirmadas', etiqueta: 'Pagadas', ninguna: 'Ninguna venta pagada' },
  { valor: 'pendientes', etiqueta: 'Pendientes de pago', ninguna: 'Ninguna venta pendiente de pago' },
];

const COLUMNAS: Column[] = [
  { key: 'codigo', title: 'Código', primary: true },
  { key: 'plan_titulo', title: 'Plan' },
  { key: 'fecha', title: 'Fecha' },
  { key: 'pax', title: 'Viajeros', num: true },
  { key: 'monto_total', title: 'Monto', num: true },
  { key: 'comision', title: 'Comisión', num: true },
  { key: 'saldo_agencia', title: 'Saldo', num: true },
  { key: 'booking_estado', title: 'Estado' },
];

function celda(v: VentaRow, c: Column) {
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

export default function VentasPage() {
  const { cargando, error, datos } = useVentas();
  const { ventas, comisionPct } = datos;
  const [filtro, setFiltro] = useState<FiltroVentas>('todas');

  if (cargando) return <PageSkeleton rows={5} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;

  const filtradas = filtrarVentas(ventas, filtro);
  const pagadas = ventasPagadas(ventas);
  const totales = totalesVentas(pagadas);
  const opciones = FILTROS.map((f) => ({ value: f.valor, label: f.etiqueta, count: filtrarVentas(ventas, f.valor).length }));
  const ninguna = FILTROS.find((f) => f.valor === filtro)!.ninguna;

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
            value={cop(totales.total)}
            sub={`${pagadas.length} ${plural(pagadas.length, 'reserva', 'reservas')}`}
          />
          <Metric label={`Comisión (${comisionPct}%)`} value={`- ${cop(totales.comision)}`} tone="warning" />
          <Metric label="Saldo a recibir" value={cop(totales.saldo)} primary />
        </MetricsStrip>
      </div>

      <Card label="Detalle de ventas" flush className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 px-5 pt-4 pb-3">
          <div>
            <h2 className="text-seccion">Detalle por reserva</h2>
            <p className="text-detalle text-tinta-2">Las cifras de arriba cuentan solo las ventas pagadas.</p>
          </div>
          <Chips label="Filtrar ventas" options={opciones} value={filtro} onChange={(v) => setFiltro(v as FiltroVentas)} />
        </div>

        <DataTable
          caption="Ventas, una fila por reserva"
          columns={COLUMNAS}
          rows={filtradas}
          rowKey={(v) => v.booking_id}
          cell={celda}
          empty={
            ventas.length === 0 ? (
              <Empty icon="receipt" title={ninguna} message="Cuando los viajeros reserven tus planes, verás aquí cada venta." />
            ) : (
              <Empty icon="receipt" title={ninguna} message="Ninguna reserva cumple este filtro.">
                <button type="button" className="btn btn-secundario" onClick={() => setFiltro('todas')}>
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
