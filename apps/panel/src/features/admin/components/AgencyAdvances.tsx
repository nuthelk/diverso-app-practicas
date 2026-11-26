import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import { accountText, type PayoutAccountSummary } from '@/features/settlements/model/settlements';
import type { Agency } from '@/features/agencies/model/agency';

const COLUMNS: Column[] = [
  { key: 'agency', title: 'Agencia', primary: true },
  { key: 'account', title: 'Cuenta para dispersiones' },
  { key: 'advances', title: 'Anticipos' },
];

export default function AgencyAdvances({
  agencies,
  accountOf,
  onToggle,
}: {
  agencies: Agency[];
  accountOf: (agencyId: string) => PayoutAccountSummary | undefined;
  onToggle: (agency: Agency) => void;
}) {
  return (
    <Card
      title="Anticipos por agencia"
      description="Una agencia bloqueada deja de recibir anticipos nuevos; sus liquidaciones semanales siguen igual."
      flush
      className="mt-10"
    >
      <DataTable
        caption="Anticipos por agencia"
        columns={COLUMNS}
        rows={agencies}
        rowKey={(a) => a.id}
        cell={(a, c) =>
          c.key === 'agency' ? (
            a.nombre
          ) : c.key === 'account' ? (
            accountText(accountOf(a.id))
          ) : (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className={`pildora ${a.anticipo_bloqueado ? 'pildora-alerta' : 'pildora-ok'}`}>
                {a.anticipo_bloqueado ? 'Bloqueados' : 'Habilitados'}
              </span>
              <button className={`btn btn-chico ${a.anticipo_bloqueado ? 'btn-secundario' : 'btn-peligro'}`} onClick={() => onToggle(a)}>
                {a.anticipo_bloqueado ? 'Desbloquear anticipo' : 'Bloquear anticipo'}
              </button>
            </span>
          )
        }
        empty="Aún no hay agencias verificadas."
      />
    </Card>
  );
}
