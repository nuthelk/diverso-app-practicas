import { cop, plural } from '@/shared/lib/format';
import BarRows from '@/features/statistics/components/BarRows';
import Panel, { PanelEmpty } from '@/features/statistics/components/Panel';
import type { MonthSales } from '../model/buyers';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** «Ventas por mes»: lo pagado de cada mes del viaje, con el número de reservas. */
export default function SalesByMonthPanel({ months }: { months: MonthSales[] }) {
  const largest = Math.max(0, ...months.map((m) => m.amount));
  return (
    <Panel title="Ventas por mes" description="Ventas pagadas según el mes del viaje.">
      {months.length === 0 ? (
        <PanelEmpty>No hay ventas pagadas en este período.</PanelEmpty>
      ) : (
        <BarRows
          layout="aside"
          label={`Ventas pagadas por mes del viaje: ${months.map((m) => `${m.label}, ${cop(m.amount)} (${bookings(m.bookings)})`).join('; ')}.`}
          rows={months.map((m) => ({
            key: m.key,
            label: m.label,
            ratio: largest > 0 ? m.amount / largest : 0,
            value: `${cop(m.amount)} · ${m.bookings}`,
          }))}
        />
      )}
    </Panel>
  );
}
