import StatusPill from '@/shared/ui/StatusPill';
import SettlementItems from '@/features/settlements/components/SettlementItems';
import { cop } from '@/shared/lib/format';
import {
  settlementTypeLabel,
  statusNote,
  periodText,
  canExecute,
  accountText,
  type PayoutAccountSummary,
  type Settlement,
  type SettlementItem,
} from '@/features/settlements/model/settlements';

export default function SettlementCard({
  settlement: l,
  account,
  expanded,
  items,
  onExecute,
  onItems,
}: {
  settlement: Settlement;
  account: PayoutAccountSummary | undefined;
  expanded: boolean;
  items: SettlementItem[];
  /** Abre la confirmación; el backend solo se llama al confirmarla. */
  onExecute: () => void;
  onItems: () => void;
}) {
  const note = statusNote(l);

  return (
    <li className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 px-4.5 pt-4 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-body font-semibold max-sm:break-words max-sm:whitespace-normal">{l.agencies?.nombre ?? 'Agencia'}</h2>
          <div className="text-detail text-ink-2">
            {settlementTypeLabel(l.tipo)} · {periodText(l.periodo_inicio, l.periodo_fin)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-note text-ink-3">A pagar</div>
          <div className="figure text-section">{cop(l.monto_a_pagar)}</div>
        </div>
        <StatusPill status={l.estado} />
      </div>

      <dl className="grid gap-x-6 gap-y-3 border-t border-line px-4.5 py-3.5 sm:grid-cols-4">
        <div>
          <dt className="text-note text-ink-3">Bruto</dt>
          <dd className="figure text-body">{cop(l.monto_bruto)}</dd>
        </div>
        <div>
          <dt className="text-note text-ink-3">Comisión</dt>
          <dd className="figure text-body">{cop(l.comision)}</dd>
        </div>
        <div>
          <dt className="text-note text-ink-3">Anticipos descontados</dt>
          <dd className="figure text-body">{cop(l.anticipos_descontados)}</dd>
        </div>
        <div>
          <dt className="text-note text-ink-3">Cuenta</dt>
          <dd className={`text-detail font-medium ${account ? '' : 'text-warn'}`}>{accountText(account)}</dd>
        </div>
      </dl>
      {(l.referencia_prueba || note) && (
        <div className="space-y-1 px-4.5 pb-3.5 text-detail text-ink-2">
          {l.referencia_prueba && (
            <p>
              Referencia: <strong>{l.referencia_prueba}</strong>
            </p>
          )}
          {note && <p>{note}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-4.5 py-2.5">
        <button className="btn btn-text -ml-3" aria-expanded={expanded} onClick={onItems}>
          {expanded ? 'Ocultar reservas' : 'Ver reservas'}
        </button>
        <div className="flex-1"></div>
        {canExecute(l) && (
          <button className="btn btn-primary" onClick={onExecute}>
            Ejecutar dispersión de prueba
          </button>
        )}
      </div>

      {expanded && (
        <div className="border-t border-line">
          {items.length === 0 ? (
            <p className="px-4.5 py-3 text-detail text-ink-2">Cargando reservas…</p>
          ) : (
            <SettlementItems items={items} />
          )}
        </div>
      )}
    </li>
  );
}
