import Metric from '@/shared/ui/Metric';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import { cop, plural } from '@/shared/lib/format';
import { isPaid } from '@/features/plan-insights/model/buyers';
import type { CheckinWindow, DepartureSheet, DepartureTotals } from '../model/departure';

/** Las cuatro cifras de la salida: viajeros pagados, cuántos llegaron, cupos libres y lo recaudado. */
export default function DepartureFigures({ sheet, totals, checkin }: { sheet: DepartureSheet; totals: DepartureTotals; checkin: CheckinWindow }) {
  const { date, bookings, collected } = sheet;
  const paidBookings = bookings.filter(isPaid).length;
  const share = totals.confirmed > 0 ? Math.round((totals.arrived / totals.confirmed) * 100) : 0;
  // Antes del día de la salida (o sin viajeros pagados) no hay llegadas que contar.
  const nothingToCount = checkin === 'before' || totals.confirmed === 0;
  const pending = totals.pending > 0 ? ` · ${totals.pending} por pagar` : '';

  return (
    <MetricsStrip columns={4}>
      <Metric
        label="Viajeros"
        value={String(totals.confirmed)}
        sub={`en ${paidBookings} ${plural(paidBookings, 'reserva pagada', 'reservas pagadas')}${pending}`}
      />
      <Metric
        label="Llegaron"
        value={nothingToCount ? '—' : `${totals.arrived} de ${totals.confirmed}`}
        sub={checkin === 'before' ? 'Se abre el día de la salida' : totals.confirmed === 0 ? 'Sin viajeros pagados' : `${share} % del grupo`}
      />
      <Metric label="Cupos libres" value={String(Math.max(0, date.cupo_disponible))} sub={`de ${date.cupo_total} cupos`} />
      <Metric
        label="Recaudado"
        value={collected === undefined ? '—' : cop(collected)}
        sub={collected === undefined ? 'No pudimos leerlo' : `de ${totals.confirmed} ${plural(totals.confirmed, 'viajero pagado', 'viajeros pagados')}`}
      />
    </MetricsStrip>
  );
}
