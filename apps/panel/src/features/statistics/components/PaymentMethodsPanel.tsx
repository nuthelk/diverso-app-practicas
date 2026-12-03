import { plural } from '@/shared/lib/format';
import { percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import BarRows from './BarRows';
import Panel, { PanelEmpty } from './Panel';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** «Métodos de pago»: qué parte de las reservas pagadas del período usó cada método. */
export default function PaymentMethodsPanel({ methods }: { methods: StatisticsView['methods'] }) {
  const { shares, paid, wallets } = methods;
  // Como en el diseño, la barra más larga es la del método más usado; el porcentaje exacto va escrito.
  const largest = Math.max(0, ...shares.map((s) => s.share));
  return (
    <Panel title="Métodos de pago" description={paid > 0 ? `Cómo se pagaron las ${bookings(paid)} del período` : undefined}>
      {paid === 0 ? (
        <PanelEmpty>No hay reservas pagadas en este período.</PanelEmpty>
      ) : (
        <>
          <BarRows
            label={`Métodos de pago de las ${bookings(paid)} pagadas: ${shares
              .map((s) => `${s.label}, ${percentText(s.share)} (${bookings(s.count)})`)
              .join('; ')}.`}
            rows={shares.map((s) => ({
              key: s.method ?? 'none',
              label: s.label,
              ratio: largest > 0 ? s.share / largest : 0,
              value: (
                <>
                  <b>{percentText(s.share)}</b> · {s.count}
                </>
              ),
            }))}
          />
          {wallets > 0 && (
            <p className="text-detail text-ink-2">{`Nequi y Daviplata, las billeteras del celular, suman el ${percentText(wallets)} de las reservas.`}</p>
          )}
        </>
      )}
    </Panel>
  );
}
