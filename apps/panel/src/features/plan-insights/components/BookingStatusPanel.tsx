import { cop, plural } from '@/shared/lib/format';
import Panel, { PanelEmpty } from '@/features/statistics/components/Panel';
import type { StatusCounts } from '../model/buyers';

/** «Estado de las reservas»: cuántas están pagadas, por pagar y canceladas en el período. */
export default function BookingStatusPanel({ counts }: { counts: StatusCounts }) {
  const paidBreakdown = [
    counts.confirmed > 0 && `${counts.confirmed} ${plural(counts.confirmed, 'confirmada', 'confirmadas')}`,
    counts.completed > 0 && `${counts.completed} ${plural(counts.completed, 'completada', 'completadas')}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const rows = [
    { key: 'paid', pill: 'pill-ok', label: 'Pagadas', note: paidBreakdown, count: counts.paid, bar: 'bg-fern' },
    {
      key: 'pending',
      pill: 'pill-warning',
      label: 'Pendientes de pago',
      note: counts.pending > 0 ? `${cop(counts.pendingAmount)} sin cobrar` : '',
      count: counts.pending,
      bar: 'bg-peak',
    },
    { key: 'cancelled', pill: 'pill-error', label: 'Canceladas', note: 'No suman a las ventas', count: counts.cancelled, bar: 'bg-heliconia' },
  ];
  return (
    <Panel title="Estado de las reservas">
      {counts.total === 0 ? (
        <PanelEmpty>No hay reservas en este período.</PanelEmpty>
      ) : (
        <>
          <div
            role="img"
            aria-label={`${rows.map((r) => `${r.count} ${r.label.toLowerCase()}`).join(', ')}, de ${counts.total} ${plural(counts.total, 'reserva', 'reservas')}`}
            className="flex h-3 gap-0.5 overflow-hidden rounded-pill"
          >
            {rows
              .filter((r) => r.count > 0)
              .map((r) => (
                <i key={r.key} className={`block h-full ${r.bar}`} style={{ flexGrow: r.count }}></i>
              ))}
          </div>
          <ul className="grid gap-3">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center gap-3">
                <span className={`pill ${r.pill}`}>{r.label}</span>
                <small className="min-w-0 flex-1 text-detail text-ink-2">{r.note}</small>
                <span className="figure font-bold">{r.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
