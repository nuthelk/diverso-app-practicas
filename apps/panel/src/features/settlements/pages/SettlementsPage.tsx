import { useState } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Card from '@/shared/ui/Card';
import MetricsStrip from '@/shared/ui/MetricsStrip';
import Metric from '@/shared/ui/Metric';
import Empty from '@/shared/ui/Empty';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { cop, plural } from '@/shared/lib/format';
import { accountText, initialSelection, settlementTotals } from '../model/settlements';
import { useSettlements } from '../hooks/useSettlements';
import SettlementList from '../components/SettlementList';
import SettlementDetailPanel from '../components/SettlementDetailPanel';

/** Servicios prestados desde los que la agencia recibe anticipo (Anexo 8 §3.2). */
const MIN_SERVICES_FOR_ADVANCE = 10;

/** Liquidaciones de la agencia: las cifras, la cuenta de destino y, lado a lado, la lista y el detalle de la elegida. Contenedor: los datos llegan de `useSettlements`. */
export default function SettlementsPage() {
  const { loading, error, data } = useSettlements();
  const { agency, settlements, account, services } = data;
  // La que la persona eligió en la lista; mientras no elija (o si ya no existe), la que abre `initialSelection`.
  const [chosen, setChosen] = useState<string | null>(null);

  if (loading) return <PageSkeleton rows={5} className="h-14" />;
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!agency) {
    return <Empty icon="building" title="Aún no tienes agencia" message="Registra tu agencia para ver tus liquidaciones." />;
  }

  const totals = settlementTotals(settlements);
  const pendingCount = settlements.filter((l) => l.estado === 'pendiente').length;
  const paidCount = settlements.filter((l) => l.estado === 'pagada_prueba').length;
  const selectedId = settlements.some((l) => l.id === chosen) ? chosen : initialSelection(settlements);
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
            Cada semana liquidamos tus ventas pagadas y dispersamos el saldo a tu cuenta. Compáralo con tus{' '}
            <a className="link" href="#/ventas">
              Ventas
            </a>
            .
          </>
        }
      />

      <div className="mt-5 grid items-stretch gap-4 xl:grid-cols-12">
        <div className="xl:col-span-8">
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
              sub={`${paidCount} ${plural(paidCount, 'liquidación', 'liquidaciones')} · modo de prueba, sin dinero real`}
              tone="ok"
            />
          </MetricsStrip>
        </div>
        <Card
          title="Cuenta de destino"
          className="h-full xl:col-span-4"
          action={
            account && (
              <a className="link text-detail" href="#/cuenta-dispersiones">
                Cambiar cuenta
              </a>
            )
          }
        >
          {account ? (
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-block bg-sunken text-ink-2">
                <Icon path={ICONS.bank} />
              </span>
              <div className="min-w-0">
                <b className="block font-semibold tabular-nums">{accountText(account)}</b>{' '}
                <small className="block truncate text-detail text-ink-3">{account.titular}</small>
              </div>
            </div>
          ) : (
            <p className="text-detail text-ink-2">
              <span className="font-bold text-warn">Aún no registras tu cuenta para dispersiones</span> — sin ella no se puede
              ejecutar ninguna liquidación.{' '}
              <a className="link" href="#/cuenta-dispersiones">
                Registrarla
              </a>
            </p>
          )}
        </Card>
      </div>

      {advanceText && <p className="mt-4 text-detail text-ink-2">{advanceText}</p>}

      {settlements.length === 0 ? (
        <Card label="Liquidaciones de la agencia" flush className="mt-4">
          <Empty
            icon="receipt"
            title="Aún no hay liquidaciones"
            message="La primera aparece el lunes siguiente a la semana en que prestes un servicio pagado."
          />
        </Card>
      ) : (
        <div className="mt-4 grid items-start gap-4 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <SettlementList settlements={settlements} selectedId={selectedId} onSelect={setChosen} />
          </div>
          <div className="xl:col-span-5">{selectedId && <SettlementDetailPanel key={selectedId} id={selectedId} onSelect={setChosen} />}</div>
        </div>
      )}
    </Page>
  );
}
