import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import { proseDate } from '@/shared/lib/format';
import { rntValidity, type Agency } from '@/features/agencies/model/agency';
import { needsAttention, type AgencyFilter } from '@/features/agencies/model/verification';
import { queueLabel } from '../model/admin';

const COLUMNS: Column[] = [
  { key: 'agency', title: 'Agencia', primary: true },
  { key: 'rnt', title: 'RNT', num: true },
  { key: 'sent', title: 'Enviada' },
  { key: 'status', title: 'Estado' },
];

/**
 * La lista de agencias de la cola elegida, con la seleccionada resaltada: su nombre es el botón que la elige (la ficha
 * de al lado muestra sus datos). El estado suma la píldora del RNT cuando una agencia verificada necesita renovarlo.
 */
export default function AgencyQueue({
  agencies,
  filter,
  selectedId,
  onSelect,
}: {
  agencies: Agency[];
  filter: AgencyFilter;
  selectedId: string | undefined;
  onSelect: (agency: Agency) => void;
}) {
  return (
    <Card
      title="Agencias"
      flush
      action={<span className="rounded-pill bg-sunken px-2 py-px text-note font-semibold text-ink-3 tabular-nums">{agencies.length}</span>}
    >
      <DataTable
        caption="Agencias"
        columns={COLUMNS}
        rows={agencies}
        rowKey={(a) => a.id}
        // La fila de la agencia elegida se pinta con la que lleva `aria-current`.
        className="[&_tr:has([aria-current='true'])>td]:bg-sunken"
        cell={(a, c) => {
          switch (c.key) {
            case 'agency':
              return (
                <div className="flex items-center gap-2.5">
                  <Avatar initials={a.nombre} size={32} tone="auto" />
                  <div className="min-w-0 text-left">
                    <button
                      type="button"
                      className="block font-semibold hover:underline hover:underline-offset-3"
                      aria-current={a.id === selectedId ? 'true' : undefined}
                      onClick={() => onSelect(a)}
                    >
                      {a.nombre}
                    </button>
                    <small className="block text-note text-ink-3">{a.ciudad}</small>
                  </div>
                </div>
              );
            case 'rnt':
              return a.numero_rnt;
            case 'sent':
              return a.created_at ? <span className="whitespace-nowrap">{proseDate(a.created_at)}</span> : '—';
            default:
              return (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <StatusPill status={a.estado_verificacion} />
                  {needsAttention(a) && <StatusPill status={rntValidity(a)} />}
                </span>
              );
          }
        }}
      />
      <p className="border-t border-line px-4.5 py-2.5 text-note text-ink-3">{queueLabel(filter, agencies.length)}</p>
    </Card>
  );
}
