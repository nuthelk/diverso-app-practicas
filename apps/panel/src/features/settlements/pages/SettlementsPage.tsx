import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop, plural } from '@/shared/lib/format';
import {
  settlementTypeLabel,
  periodText,
  canExecute,
  settlementTotals,
  accountText,
  type Settlement,
} from '../model/settlements';
import { useSettlements } from '../hooks/useSettlements';

/** Servicios prestados desde los que la agencia recibe anticipo (Anexo 8 §3.2). */
const MIN_SERVICES_FOR_ADVANCE = 10;

const COLUMNS: Column[] = [
  { key: 'period', title: 'Periodo', primary: true },
  { key: 'type', title: 'Tipo' },
  { key: 'gross', title: 'Bruto', num: true },
  { key: 'commission', title: 'Comisión', num: true },
  { key: 'net', title: 'Neto', num: true },
  { key: 'advances', title: 'Anticipos ya entregados', num: true },
  { key: 'toPay', title: 'A pagar', num: true },
  { key: 'status', title: 'Estado' },
];

function cell(l: Settlement, c: Column) {
  switch (c.key) {
    case 'period':
      return (
        <a className="enlace font-semibold whitespace-nowrap" href={'#/liquidaciones/' + l.id}>
          {periodText(l.periodo_inicio, l.periodo_fin)}
        </a>
      );
    case 'type':
      return settlementTypeLabel(l.tipo);
    case 'gross':
      return cop(l.monto_bruto);
    case 'commission':
      return <span className="text-prueba-ink">- {cop(l.comision)}</span>;
    case 'net':
      return cop(l.monto_neto);
    case 'advances':
      return cop(l.anticipos_descontados);
    case 'toPay':
      return <span className="font-bold">{cop(l.monto_a_pagar)}</span>;
    default:
      // Los `{' '}` separan la píldora de cada nota en el texto (no se ven: las notas son bloques).
      return (
        <div>
          <StatusPill status={l.estado} />{' '}
          {l.estado === 'pendiente' && !canExecute(l) && (
            <div className="mt-0.5 text-detalle text-tinta-2">Se descontará de la próxima semanal</div>
          )}{' '}
          {l.referencia_prueba && <div className="mt-0.5 text-detalle text-tinta-2 break-all">{l.referencia_prueba}</div>}
        </div>
      );
  }
}

/** Liquidaciones de la agencia. Contenedor: los datos llegan de `useLiquidaciones`. */
export default function SettlementsPage() {
  const { loading, error, data } = useSettlements();
  const { agency, settlements, account, services } = data;

  if (loading) return <PageSkeleton rows={5} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!agency) {
    return <Empty icon="building" title="Aún no tienes agencia" message="Registra tu agencia para ver tus liquidaciones." />;
  }

  const totals = settlementTotals(settlements);
  const pendingCount = settlements.filter((l) => l.estado === 'pendiente').length;
  const paidCount = settlements.filter((l) => l.estado === 'pagada_prueba').length;
  const advanceText = agency.anticipo_bloqueado
    ? 'Tus anticipos están bloqueados por el equipo Diverso. Escríbenos si necesitas revisarlo.'
    : services === null
      ? ''
      : services >= MIN_SERVICES_FOR_ADVANCE
        ? `Recibes un anticipo del 30 % del neto 48 horas antes de cada salida (${services} servicios prestados).`
        : `El anticipo del 30 % se habilita con ${MIN_SERVICES_FOR_ADVANCE} servicios prestados; llevas ${services}.`;

  return (
    <Page>
      <PageHeader
        title="Liquidaciones"
        context={
          <>
            Cada lunes se liquida lo que prestaste la semana anterior: lo vendido, menos la comisión de Diverso (
            {agency.comision_pct}%) y los anticipos que ya recibiste. Compáralo con tus{' '}
            <a className="enlace" href="#/ventas">
              Ventas
            </a>
            .
          </>
        }
      />

      <div className="mt-6">
        <MetricsStrip columns={2}>
          <Metric
            label="Pendiente de dispersar"
            value={cop(totals.pending)}
            sub={`${pendingCount} ${plural(pendingCount, 'liquidación', 'liquidaciones')}`}
            tone="warning"
          />
          <Metric
            label="Dispersado (prueba)"
            value={cop(totals.paidTest)}
            sub={`${paidCount} ${plural(paidCount, 'liquidación', 'liquidaciones')}`}
            tone="ok"
          />
        </MetricsStrip>
      </div>

      <div className="mt-5 space-y-1.5 text-cuerpo text-tinta-2">
        <p>
          {account ? (
            <>
              Cuenta para dispersiones: <strong className="text-tinta">{accountText(account)}</strong> ·{' '}
              <a className="enlace" href="#/cuenta-dispersiones">
                Cambiar
              </a>
            </>
          ) : (
            <>
              <span className="font-bold text-prueba-ink">Aún no registras tu cuenta para dispersiones</span> — sin ella no se
              puede ejecutar ninguna liquidación.{' '}
              <a className="enlace" href="#/cuenta-dispersiones">
                Registrarla
              </a>
            </>
          )}
        </p>
        {advanceText && <p>{advanceText}</p>}
      </div>

      <Card label="Liquidaciones de la agencia" flush className="mt-6 overflow-hidden">
        {settlements.length === 0 ? (
          <Empty
            icon="receipt"
            title="Aún no hay liquidaciones"
            message="La primera aparece el lunes siguiente a la semana en que prestes un servicio pagado."
          />
        ) : (
          <DataTable
            caption="Liquidaciones de la agencia, de la más reciente a la más antigua"
            columns={COLUMNS}
            rows={settlements}
            rowKey={(l) => l.id}
            cell={cell}
          />
        )}
      </Card>
    </Page>
  );
}
