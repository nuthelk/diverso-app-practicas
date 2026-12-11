import Card from '@/shared/ui/Card';
import { cop, plural } from '@/shared/lib/format';
import type { StatusCounts } from '../model/buyers';

/** «Estado de las reservas»: una barra repartida y su leyenda con cuántas están pagadas, por pagar y canceladas en el período. */
export default function BookingStatusPanel({ counts }: { counts: StatusCounts }) {
  const paidBreakdown = [
    counts.confirmed > 0 && `${counts.confirmed} ${plural(counts.confirmed, 'confirmada', 'confirmadas')}`,
    counts.completed > 0 && `${counts.completed} ${plural(counts.completed, 'completada', 'completadas')}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const rows = [
    { key: 'paid', label: 'Pagadas', note: paidBreakdown, count: counts.paid, bar: 'bg-c1' },
    {
      key: 'pending',
      label: 'Pendientes de pago',
      note: counts.pending > 0 ? `${cop(counts.pendingAmount)} sin cobrar` : '',
      count: counts.pending,
      bar: 'bg-c3',
    },
    { key: 'cancelled', label: 'Canceladas', note: 'No suman a las ventas', count: counts.cancelled, bar: 'bg-c4' },
  ];
  return (
    <Card title="Estado de las reservas" description={counts.total > 0 ? `${counts.total} en total` : undefined}>
      {counts.total === 0 ? (
        <p className="text-ink-2">No hay reservas en este período.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`${rows.map((r) => `${r.count} ${r.label.toLowerCase()}`).join(', ')}, de ${counts.total} ${plural(counts.total, 'reserva', 'reservas')}`}
            className="flex h-2.5 gap-0.5 overflow-hidden rounded-pill"
          >
            {rows
              .filter((r) => r.count > 0)
              .map((r) => (
                <i key={r.key} className={`block h-full ${r.bar}`} style={{ flexGrow: r.count }}></i>
              ))}
          </div>
          <ul className="mt-3.5 grid gap-2 text-detail">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-2 text-ink-2">
                <span className="flex min-w-0 items-center gap-2">
                  <i className={`size-2 shrink-0 rounded-[2px] ${r.bar}`} aria-hidden="true"></i>
                  <span>
                    {r.label}
                    {r.note && <small className="text-note text-ink-3"> · {r.note}</small>}
                  </span>
                </span>{' '}
                <b className="figure text-ink">{r.count}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
