import Card from '@/shared/ui/Card';
import { cop, plural } from '@/shared/lib/format';
import type { MonthSales } from '../model/buyers';
import { chartScale, compactMoney, monthBars } from '../model/sales-chart';

const bookings = (n: number) => `${n} ${plural(n, 'reserva', 'reservas')}`;

/**
 * «Ventas por mes»: una barra por mes del viaje (también los meses sin ventas), con el mes de hoy resaltado y su cifra
 * en un globo. Las barras llevan su valor escrito para el lector de pantalla; el eje y las líneas son decorativos.
 */
export default function SalesByMonthPanel({ months, now }: { months: MonthSales[]; now: Date }) {
  const bars = monthBars(months, now);
  const scale = chartScale(Math.max(0, ...bars.map((bar) => bar.amount)));
  const total = months.reduce((sum, m) => sum + m.amount, 0);
  const count = months.reduce((sum, m) => sum + m.bookings, 0);

  return (
    <Card title="Ventas por mes" description="Ventas pagadas según el mes del viaje." flush>
      {bars.length === 0 ? (
        <p className="px-4.5 pb-5 text-ink-2">No hay ventas pagadas en este período.</p>
      ) : (
        <>
          <div className="relative px-4.5 pt-11 pb-4">
            <div className="relative h-52">
              <div aria-hidden="true">
                {scale.ticks.map((tick, i) => (
                  <div key={tick} className="absolute inset-x-0 flex -translate-y-1/2 items-center" style={{ top: `${(i / (scale.ticks.length - 1)) * 100}%` }}>
                    <span className="w-11 shrink-0 text-note text-ink-3">{compactMoney(tick)}</span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                ))}
              </div>
              <div className="absolute inset-y-0 right-0 left-11 flex items-end gap-2 sm:gap-6">
                {bars.map((bar) => (
                  <div
                    key={bar.month}
                    role="img"
                    aria-label={`${bar.label}${bar.current ? ' (este mes)' : ''}: ${cop(bar.amount)}, ${bookings(bar.bookings)}`}
                    className={`relative min-h-0.5 min-w-0 flex-1 rounded-t-soft rounded-b-[3px] ${bar.current ? 'bg-bar-hi' : 'bg-bar'}`}
                    style={{ height: `${Math.round((bar.amount / scale.top) * 100)}%` }}
                  >
                    {bar.current && (
                      <div
                        aria-hidden="true"
                        className="pop absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-block px-2.5 py-1.5 text-note leading-snug whitespace-nowrap"
                      >
                        <b className="figure block text-body">{cop(bar.amount)}</b>
                        {bar.short} · {bookings(bar.bookings)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="mt-2 flex gap-2 pl-11 sm:gap-6">
              {bars.map((bar) => (
                <span key={bar.month} className={`min-w-0 flex-1 text-center text-note ${bar.current ? 'font-semibold text-ink' : 'text-ink-3'}`}>
                  {bar.short}
                </span>
              ))}
            </div>
          </div>
          <p className="flex flex-wrap items-center justify-between gap-x-4 border-t border-line px-4.5 py-2.5 text-detail text-ink-3">
            <span>
              Total del período · <b className="figure text-ink">{cop(total)}</b>
            </span>{' '}
            <span>{bookings(count)}</span>
          </p>
        </>
      )}
    </Card>
  );
}
