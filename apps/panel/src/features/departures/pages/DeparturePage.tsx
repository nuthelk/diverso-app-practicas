import { useId, type ReactNode } from 'react';
import Card from '@/shared/ui/Card';
import Empty from '@/shared/ui/Empty';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Notice from '@/shared/ui/Notice';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import { plural } from '@/shared/lib/format';
import { useDeparture } from '../hooks/useDeparture';
import { useNow } from '../hooks/useNow';
import { usePrintLayout } from '../hooks/usePrintLayout';
import { checkinNotice, checkinWindow, departureTotals, totalsText } from '../model/departure';
import DepartureHeader from '../components/DepartureHeader';
import PrintHeader from '../components/PrintHeader';
import TravelersTable from '../components/TravelersTable';

/** Cuando no hay salida que mostrar (error o no existe): el mismo marco, con volver a Planes y un título para el lector de pantalla. */
function Unavailable({ children }: { children: ReactNode }) {
  return (
    <Page>
      <PageHeader title="Salida" back={{ href: '#/planes', text: 'Planes' }} />
      <div className="card mt-6">{children}</div>
    </Page>
  );
}

/**
 * La página de una salida (`#/salidas/:id`): el día de la salida de la agencia. La lista de viajeros por reserva con sus
 * acompañantes (datos completos solo de reservas pagadas), el check-in de cada reserva dentro de su ventana, imprimir (la
 * impresión del navegador, que también guarda PDF) y bajar el CSV.
 */
export default function DeparturePage({ planDateId }: { planDateId: string }) {
  const { loading, error, data, retry, record, saving, failures } = useDeparture(planDateId);
  const printing = usePrintLayout();
  // Cada minuto: el «Hoy» y la ventana del check-in cambian con la medianoche de Bogotá sin recargar la página.
  const now = useNow(60_000);
  const noticeId = useId();

  if (loading) return <PageSkeleton rows={4} className="h-40" />;

  if (error) {
    return (
      <Unavailable>
        <Empty icon="offline" title="No pudimos cargar esta salida" message={error}>
          <button type="button" className="btn btn-secondary" onClick={retry}>
            Reintentar
          </button>
        </Empty>
      </Unavailable>
    );
  }

  if (!data) {
    return (
      <Unavailable>
        <Empty
          icon="map"
          title="No encontramos esta salida"
          message="Puede que ya no exista o que no sea de tu agencia."
          action={
            <a href="#/planes" className="btn btn-primary">
              Volver a Planes
            </a>
          }
        />
      </Unavailable>
    );
  }

  const totals = departureTotals(data.bookings);
  const checkin = checkinWindow(data.date.fecha, now);
  const reason = checkinNotice(checkin);

  return (
    <Page>
      <PrintHeader sheet={data} now={now} />
      <DepartureHeader sheet={data} totals={totals} now={now} />

      <div className="mt-6 grid gap-4">
        <Card
          title="Lista de viajeros"
          description="Esta página muestra los datos completos solo de reservas pagadas. Las pendientes de pago muestran solo el nombre corto y no entran en la lista del seguro."
          flush
        >
          {reason && (
            <p id={noticeId} className="border-b border-line px-5 py-2.5 text-detail text-ink-2 print:hidden">
              {reason}
            </p>
          )}
          <TravelersTable
            sheet={data}
            checkin={checkin}
            printing={printing}
            saving={saving}
            failures={failures}
            noticeId={noticeId}
            onRecord={record}
          />
          <p
            data-testid="departure-totals"
            aria-live="polite"
            className="figure border-t border-line bg-fog-2 px-5 py-2.5"
          >
            {totalsText(totals, checkin)}
          </p>
          <p className="flex items-center gap-2 border-t border-line px-5 py-2.5 text-detail text-ink-2">
            <Icon path={ICONS.shield} className="size-[18px] text-fern" />
            Datos compartidos para operar el viaje y el seguro (Ley 1581).
          </p>
        </Card>

        {totals.missingCompanions > 0 && (
          <div className="print:hidden">
            <Notice tone="warning" role="note">
              Faltan {totals.missingCompanions} {plural(totals.missingCompanions, 'acompañante', 'acompañantes')} por registrar: la lista y el
              seguro tienen a {totals.confirmed - totals.missingCompanions} de los {totals.confirmed} viajeros confirmados.
            </Notice>
          </div>
        )}
      </div>
    </Page>
  );
}
