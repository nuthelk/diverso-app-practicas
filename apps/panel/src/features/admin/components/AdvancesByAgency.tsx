import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Skeleton from '@/shared/ui/Skeleton';
import { cop, plural } from '@/shared/lib/format';
import { accountText, type PayoutAccountSummary } from '@/features/settlements/model/settlements';
import type { Agency } from '@/features/agencies/model/agency';

const COLUMNS: Column[] = [
  { key: 'agency', title: 'Agencia', primary: true },
  { key: 'account', title: 'Cuenta para dispersiones' },
  { key: 'advances', title: 'Anticipos', num: true },
];

/**
 * «Anticipos por agencia» bajo la verificación: de cada agencia verificada, su cuenta para dispersiones («Sin cuenta» si
 * falta) y cuánto se le ha anticipado. Es de lectura: bloquear los anticipos de una agencia se hace en Dispersiones.
 */
export default function AdvancesByAgency({
  agencies,
  loading,
  error,
  accountOf,
  advancedTo,
  onRetry,
}: {
  /** Las agencias verificadas. */
  agencies: Agency[];
  loading: boolean;
  error: string;
  accountOf: (agencyId: string) => PayoutAccountSummary | undefined;
  advancedTo: (agencyId: string) => number;
  onRetry: () => void;
}) {
  return (
    <Card title="Anticipos por agencia" flush>
      {loading ? (
        <div className="p-4.5" role="status" aria-label="Cargando los anticipos">
          <Skeleton className="h-24 rounded-block" />
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4.5 pb-4.5">
          <ErrorAlert>{error}</ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : (
        <>
          <DataTable
            caption="Anticipos por agencia"
            columns={COLUMNS}
            rows={agencies}
            rowKey={(a) => a.id}
            cell={(a, c) => {
              switch (c.key) {
                case 'agency':
                  return (
                    <div className="flex items-center gap-2.5">
                      <Avatar initials={a.nombre} size={28} tone="auto" />
                      <b className="font-semibold">{a.nombre}</b>
                    </div>
                  );
                case 'account': {
                  const account = accountOf(a.id);
                  return account ? accountText(account) : <span className="pill pill-warning">Sin cuenta</span>;
                }
                default:
                  return cop(advancedTo(a.id));
              }
            }}
            empty="Aún no hay agencias verificadas."
          />
          <p className="border-t border-line px-4.5 py-2.5 text-note text-ink-3">
            {agencies.length} {plural(agencies.length, 'agencia verificada', 'agencias verificadas')}. Los anticipos son lo ya
            dispersado a cada una.
          </p>
        </>
      )}
    </Card>
  );
}
