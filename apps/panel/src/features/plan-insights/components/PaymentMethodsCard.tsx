import Card from '@/shared/ui/Card';
import Meter from '@/shared/ui/Meter';
import { plural } from '@/shared/lib/format';
import { percentText } from '@/features/statistics/model/format';
import type { paymentMethods } from '../model/buyers';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/** «Medios de pago»: con qué se pagaron las reservas pagadas del período, una barra por medio con su porcentaje. */
export default function PaymentMethodsCard({ methods }: { methods: ReturnType<typeof paymentMethods> }) {
  const { shares, paid, wallets } = methods;
  return (
    <Card title="Medios de pago" description={paid > 0 ? `Cómo se pagaron las ${bookings(paid)} pagadas del período` : undefined}>
      {paid === 0 ? (
        <p className="text-ink-2">No hay reservas pagadas en este período.</p>
      ) : (
        <>
          <ul className="grid gap-3">
            {shares.map((s) => (
              <li key={s.method ?? 'none'} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-detail">
                <span>{s.label}</span>{' '}
                <span>
                  <b className="figure">{percentText(s.share)}</b> · {s.count}
                </span>
                <Meter className="col-span-2" value={Math.round(s.share * 100)} max={100} label={`${s.label}: ${percentText(s.share)} (${bookings(s.count)})`} />
              </li>
            ))}
          </ul>
          {wallets > 0 && (
            <p className="mt-3 text-detail text-ink-2">{`Nequi y Daviplata, las billeteras del celular, suman el ${percentText(wallets)} de las reservas.`}</p>
          )}
        </>
      )}
    </Card>
  );
}
