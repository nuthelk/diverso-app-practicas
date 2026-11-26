import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop } from '@/shared/lib/format';
import SettlementItems from '../components/SettlementItems';
import { itemTypeHelp, itemTypeLabel, settlementTypeLabel, statusNote, periodText } from '../model/settlements';
import { useSettlementDetail } from '../hooks/useSettlementDetail';

/** Detalle de una liquidación (el `id` llega de la ruta). Contenedor: los datos llegan de `useLiquidacionDetalle`. */
export default function SettlementDetailPage({ id }: { id: string }) {
  const { loading, error, settlement } = useSettlementDetail(id);

  if (loading) return <PageSkeleton rows={4} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!settlement) {
    return (
      <Empty icon="receipt" title="No encontramos esta liquidación" message="Puede que no sea de tu agencia o que ya no exista.">
        <a className="btn btn-secundario" href="#/liquidaciones">
          Volver a Liquidaciones
        </a>
      </Empty>
    );
  }

  /** Los conceptos especiales que aparecen en esta liquidación, cada uno con su frase de ayuda. */
  const helps = [...new Set(settlement.liquidacion_items.map((it) => it.tipo))].flatMap((type) => {
    const help = itemTypeHelp(type);
    return help ? [{ type, help }] : [];
  });
  const note = statusNote(settlement);

  return (
    <Page>
      <PageHeader
        title={`Liquidación ${settlementTypeLabel(settlement.tipo).toLowerCase()} · ${periodText(settlement.periodo_inicio, settlement.periodo_fin)}`}
        back={{ href: '#/liquidaciones', text: 'Liquidaciones' }}
        beside={<StatusPill status={settlement.estado} />}
        // `contexto` se pasa siempre: el fragmento conserva la línea aunque no haya referencia.
        context={
          <>
            {settlement.referencia_prueba ? (
              <>
                Referencia: <strong className="text-tinta">{settlement.referencia_prueba}</strong>
              </>
            ) : null}
          </>
        }
      />

      {note && (
        <p className="mt-4 rounded-hoja-chica bg-niebla-2 px-4 py-3 text-cuerpo text-tinta-2" role="status">
          {note}{' '}
          {settlement.compensada_en && (
            <a className="enlace" href={'#/liquidaciones/' + settlement.compensada_en}>
              Ver la liquidación que la absorbió
            </a>
          )}
        </p>
      )}

      <div className="mt-6">
        <MetricsStrip columns={5}>
          <Metric label="Bruto" value={cop(settlement.monto_bruto)} />
          <Metric label="Comisión" value={cop(settlement.comision)} tone="warning" />
          <Metric label="Neto" value={cop(settlement.monto_neto)} sub="Bruto menos comisión" />
          <Metric label="Anticipos ya entregados" value={cop(settlement.anticipos_descontados)} />
          <Metric label="A pagar" value={cop(settlement.monto_a_pagar)} sub="Neto menos anticipos" primary />
        </MetricsStrip>
      </div>

      <Card title="Detalle por reserva" flush className="mt-6">
        {settlement.liquidacion_items.length === 0 ? (
          <Empty icon="receipt" title="Sin reservas" message="Esta liquidación no tiene reservas asociadas." />
        ) : (
          <SettlementItems items={settlement.liquidacion_items} />
        )}
      </Card>

      {helps.length > 0 && (
        <ul className="mt-4 max-w-[78ch] space-y-1 text-detalle text-tinta-2">
          {helps.map(({ type, help }) => (
            <li key={type}>
              <strong className="font-bold text-tinta">{itemTypeLabel(type)}:</strong> {help}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
