import { plural } from '@/shared/lib/format';
import BarRows from '@/features/statistics/components/BarRows';
import Panel, { PanelEmpty } from '@/features/statistics/components/Panel';
import { percentText } from '@/features/statistics/model/format';
import type { paymentMethods } from '../model/buyers';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** «Medios de pago»: con qué se pagaron las reservas pagadas del período (el de Estadísticas, con el título de esta página). */
export default function PaymentMethodsCard({ methods }: { methods: ReturnType<typeof paymentMethods> }) {
  const { shares, paid, wallets } = methods;
  // La barra más larga es la del medio más usado; el porcentaje exacto va escrito.
  const largest = Math.max(0, ...shares.map((s) => s.share));
  return (
    <Panel title="Medios de pago" description={paid > 0 ? `Cómo se pagaron las ${bookings(paid)} pagadas del período` : undefined}>
      {paid === 0 ? (
        <PanelEmpty>No hay reservas pagadas en este período.</PanelEmpty>
      ) : (
        <>
          <BarRows
            label={`Medios de pago de las ${bookings(paid)} pagadas: ${shares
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
