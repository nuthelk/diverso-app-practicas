import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import Skeleton from '@/shared/ui/Skeleton';
import StatusPill from '@/shared/ui/StatusPill';
import { useSettlementDetail } from '../hooks/useSettlementDetail';
import { settlementTitle } from '../model/settlements';
import SettlementBody from './SettlementBody';

/**
 * El detalle de la liquidación elegida en la lista, junto a ella: título con su estado, referencia (si ya se dispersó),
 * cuentas y reservas. Pide la liquidación a `useSettlementDetail`; cuando cambia el `id`, vuelve a pedirla.
 */
export default function SettlementDetailPanel({ id, onSelect }: { id: string; onSelect: (id: string) => void }) {
  const { loading, error, settlement } = useSettlementDetail(id);

  if (loading) {
    return (
      <Card label="Detalle de la liquidación">
        <div className="space-y-3" role="status" aria-label="Cargando">
          <Skeleton className="h-6 w-2/3 rounded-block" />
          <Skeleton className="h-32 rounded-block" />
          <Skeleton className="h-40 rounded-block" />
        </div>
      </Card>
    );
  }
  if (error) {
    return (
      <Card label="Detalle de la liquidación" flush>
        <Empty icon="offline" title="Sin conexión" message={error} />
      </Card>
    );
  }
  if (!settlement) {
    return (
      <Card label="Detalle de la liquidación" flush>
        <Empty icon="receipt" title="No encontramos esta liquidación" message="Puede que no sea de tu agencia o que ya no exista." />
      </Card>
    );
  }

  return (
    <Card
      title={settlementTitle(settlement)}
      description={settlement.referencia_prueba ? `Referencia: ${settlement.referencia_prueba}` : undefined}
      action={<StatusPill status={settlement.estado} />}
      flush
    >
      <SettlementBody settlement={settlement} onSelect={onSelect} />
    </Card>
  );
}
