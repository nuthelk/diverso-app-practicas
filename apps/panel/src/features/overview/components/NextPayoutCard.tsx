import Icon from '@/shared/ui/Icon';
import Topography from '@/shared/ui/Topography';
import { ICONS } from '@/shared/ui/icons';
import type { PayoutCard } from '../model/overview';

/** Las curvas de nivel de la tarjeta: un pico alto arriba a la derecha (con un anillo resaltado) y otro bajo a la izquierda. */
const PEAKS = [
  { x: 360, y: 40, r0: 14, rings: 7, step: 20, highlight: [3] },
  { x: 60, y: 200, r0: 30, rings: 4, step: 22 },
];

/**
 * «Próximo pago»: lo que se dispersará el próximo lunes, a qué semana y cuenta corresponde, con el enlace a las
 * liquidaciones. No depende del período elegido. Es el bloque oscuro (`hero`) de la pantalla, con las curvas de nivel de la marca.
 */
export default function NextPayoutCard({ payout, className = '' }: { payout: PayoutCard; className?: string }) {
  const hasCurrency = payout.amount.startsWith('$');
  return (
    <article
      className={`card hero relative isolate flex flex-col gap-1.5 overflow-hidden border-hero-line bg-hero p-4.5 text-on-hero ${className}`}
      aria-labelledby="h-next-payout"
      data-next-payout=""
    >
      <Topography width={420} height={190} seed={11} peaks={PEAKS} />
      <div className="flex items-center justify-between gap-2">
        <h2 id="h-next-payout" className="font-sans text-detail font-medium text-on-hero-2">
          Próximo pago
        </h2>{' '}
        {payout.date && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-on-hero/10 px-2.5 py-0.5 text-note font-medium text-on-hero" data-payout-date="">
            <Icon path={ICONS.calendar} className="size-3.5" />
            <span className="sr-only">Se paga el </span>
            {payout.date}
          </span>
        )}
      </div>
      <p className="figure text-page [overflow-wrap:anywhere]" data-payout-amount="">
        {hasCurrency ? (
          <>
            <span className="text-lead font-normal text-on-hero-2">$</span> {payout.amount.replace(/^\$\s*/, '')}
          </>
        ) : (
          payout.amount
        )}
      </p>
      <p className="text-detail text-on-hero-2">{payout.detail}</p>
      <div className="mt-auto flex items-center gap-2 pt-2.5">
        <a className="btn btn-sm bg-on-hero text-hero hover:opacity-90" href="#/liquidaciones">
          Ver liquidaciones
          <Icon path={ICONS['arrow-right']} className="size-3.5" />
        </a>
      </div>
    </article>
  );
}
