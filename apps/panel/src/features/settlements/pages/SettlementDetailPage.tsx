import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import SettlementBody from '../components/SettlementBody';
import { settlementTitle } from '../model/settlements';
import { useSettlementDetail } from '../hooks/useSettlementDetail';

/**
 * Detalle de una liquidación en su propia página (el `id` llega de la ruta): es lo mismo que se ve junto a la lista en
 * Liquidaciones, para quien llega por un enlace directo. Contenedor: los datos llegan de `useSettlementDetail`.
 */
export default function SettlementDetailPage({ id }: { id: string }) {
  const { loading, error, settlement } = useSettlementDetail(id);

  if (loading) return <PageSkeleton rows={4} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!settlement) {
    return (
      <Empty icon="receipt" title="No encontramos esta liquidación" message="Puede que no sea de tu agencia o que ya no exista.">
        <a className="btn btn-secondary" href="#/liquidaciones">
          Volver a Liquidaciones
        </a>
      </Empty>
    );
  }

  return (
    <Page width={900}>
      <PageHeader
        title={settlementTitle(settlement)}
        back={{ href: '#/liquidaciones', text: 'Liquidaciones' }}
        beside={<StatusPill status={settlement.estado} />}
        context={
          settlement.referencia_prueba ? (
            <>
              Referencia: <strong className="text-ink">{settlement.referencia_prueba}</strong>
            </>
          ) : undefined
        }
      />

      <Card label="Detalle de la liquidación" flush className="mt-5 py-4">
        <SettlementBody settlement={settlement} />
      </Card>
    </Page>
  );
}
