import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop } from '@/shared/lib/format';
import ItemsLiquidacion from '../components/ItemsLiquidacion';
import { ayudaTipoItem, etiquetaTipoItem, etiquetaTipoLiquidacion, notaEstado, periodoTexto } from '../model/liquidaciones';
import { useLiquidacionDetalle } from '../hooks/useLiquidacionDetalle';

/** Detalle de una liquidación (el `id` llega de la ruta). Contenedor: los datos llegan de `useLiquidacionDetalle`. */
export default function LiquidacionDetallePage({ id }: { id: string }) {
  const { cargando, error, liq } = useLiquidacionDetalle(id);

  if (cargando) return <PageSkeleton rows={4} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!liq) {
    return (
      <Empty icon="receipt" title="No encontramos esta liquidación" message="Puede que no sea de tu agencia o que ya no exista.">
        <a className="btn btn-secundario" href="#/liquidaciones">
          Volver a Liquidaciones
        </a>
      </Empty>
    );
  }

  /** Los conceptos especiales que aparecen en esta liquidación, cada uno con su frase de ayuda. */
  const ayudas = [...new Set(liq.liquidacion_items.map((it) => it.tipo))].flatMap((tipo) => {
    const ayuda = ayudaTipoItem(tipo);
    return ayuda ? [{ tipo, ayuda }] : [];
  });
  const nota = notaEstado(liq);

  return (
    <Page>
      <PageHeader
        title={`Liquidación ${etiquetaTipoLiquidacion(liq.tipo).toLowerCase()} · ${periodoTexto(liq.periodo_inicio, liq.periodo_fin)}`}
        back={{ href: '#/liquidaciones', text: 'Liquidaciones' }}
        beside={<StatusPill status={liq.estado} />}
        // `contexto` se pasa siempre: el fragmento conserva la línea aunque no haya referencia.
        context={
          <>
            {liq.referencia_prueba ? (
              <>
                Referencia: <strong className="text-tinta">{liq.referencia_prueba}</strong>
              </>
            ) : null}
          </>
        }
      />

      {nota && (
        <p className="mt-4 rounded-hoja-chica bg-niebla-2 px-4 py-3 text-cuerpo text-tinta-2" role="status">
          {nota}{' '}
          {liq.compensada_en && (
            <a className="enlace" href={'#/liquidaciones/' + liq.compensada_en}>
              Ver la liquidación que la absorbió
            </a>
          )}
        </p>
      )}

      <div className="mt-6">
        <MetricsStrip columns={5}>
          <Metric label="Bruto" value={cop(liq.monto_bruto)} />
          <Metric label="Comisión" value={cop(liq.comision)} tone="warning" />
          <Metric label="Neto" value={cop(liq.monto_neto)} sub="Bruto menos comisión" />
          <Metric label="Anticipos ya entregados" value={cop(liq.anticipos_descontados)} />
          <Metric label="A pagar" value={cop(liq.monto_a_pagar)} sub="Neto menos anticipos" primary />
        </MetricsStrip>
      </div>

      <Card title="Detalle por reserva" flush className="mt-6">
        {liq.liquidacion_items.length === 0 ? (
          <Empty icon="receipt" title="Sin reservas" message="Esta liquidación no tiene reservas asociadas." />
        ) : (
          <ItemsLiquidacion items={liq.liquidacion_items} />
        )}
      </Card>

      {ayudas.length > 0 && (
        <ul className="mt-4 max-w-[78ch] space-y-1 text-detalle text-tinta-2">
          {ayudas.map(({ tipo, ayuda }) => (
            <li key={tipo}>
              <strong className="font-bold text-tinta">{etiquetaTipoItem(tipo)}:</strong> {ayuda}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
