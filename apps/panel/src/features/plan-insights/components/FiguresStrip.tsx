import Metric from '@/shared/ui/Metric';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import { cop, plural } from '@/shared/lib/format';
import { percentText } from '@/features/statistics/model/format';
import type { Occupancy } from '@/features/statistics/model/occupancy';
import type { BuyerFigures } from '../model/buyers';

/** Las cinco cifras del período: ventas, viajeros, comisión, saldo y ocupación de las salidas que ya se hicieron. */
export default function FiguresStrip({ figures, occupancy }: { figures: BuyerFigures; occupancy: Occupancy }) {
  return (
    <MetricsStrip>
      <Metric label="Ventas pagadas" value={cop(figures.gross)} sub={`${figures.bookings} ${plural(figures.bookings, 'reserva', 'reservas')}`} />
      <Metric label="Viajeros" value={String(figures.travelers)} sub="en reservas pagadas" />
      <Metric label="Comisión" value={`- ${cop(figures.commission)}`} sub="descontada de las ventas" tone="warning" />
      <Metric label="Saldo a recibir" value={cop(figures.balance)} sub="ventas menos comisión" primary />
      <Metric
        label="Ocupación promedio"
        value={occupancy.rate === null ? '—' : percentText(occupancy.rate)}
        sub={occupancy.rate === null ? 'Sin salidas pasadas' : 'de las salidas ya hechas'}
      />
    </MetricsStrip>
  );
}
