import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import { accountText, type PayoutAccountSummary } from '@/features/settlements/model/settlements';
import type { Agency } from '@/features/agencies/model/agency';

const COLUMNAS: Column[] = [
  { key: 'agencia', title: 'Agencia', primary: true },
  { key: 'cuenta', title: 'Cuenta para dispersiones' },
  { key: 'anticipos', title: 'Anticipos' },
];

export default function AnticiposAgencias({
  agencias,
  cuentaDe,
  onalternar,
}: {
  agencias: Agency[];
  cuentaDe: (agencyId: string) => PayoutAccountSummary | undefined;
  onalternar: (agencia: Agency) => void;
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
        columns={COLUMNAS}
        rows={agencias}
        rowKey={(a) => a.id}
        cell={(a, c) =>
          c.key === 'agencia' ? (
            a.nombre
          ) : c.key === 'cuenta' ? (
            accountText(cuentaDe(a.id))
          ) : (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className={`pildora ${a.anticipo_bloqueado ? 'pildora-alerta' : 'pildora-ok'}`}>
                {a.anticipo_bloqueado ? 'Bloqueados' : 'Habilitados'}
              </span>
              <button className={`btn btn-chico ${a.anticipo_bloqueado ? 'btn-secundario' : 'btn-peligro'}`} onClick={() => onalternar(a)}>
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
