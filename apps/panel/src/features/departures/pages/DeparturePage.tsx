import type { ReactNode } from 'react';
import Empty from '@/shared/ui/Empty';
import Notice from '@/shared/ui/Notice';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import { plural } from '@/shared/lib/format';
import { useDeparture } from '../hooks/useDeparture';
import { useNow } from '../hooks/useNow';
import { checkinWindow, departureTotals } from '../model/departure';
import DepartureFigures from '../components/DepartureFigures';
import DepartureHeader from '../components/DepartureHeader';
import PrintManifest from '../components/PrintManifest';
import TravelersCard from '../components/TravelersCard';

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
 * La página de una salida (`#/salidas/:id`): el día de la salida de la agencia. Las cifras de la salida, la lista de
 * viajeros por reserva con sus acompañantes (datos completos solo de reservas pagadas), el check-in de cada persona dentro
 * de su ventana, imprimir (la impresión del navegador, que también guarda PDF: sale la planilla `PrintManifest`, no la
 * pantalla), bajar el CSV y cancelar la salida.
 */
export default function DeparturePage({ planDateId }: { planDateId: string }) {
  const { loading, error, data, retry, reload, record, recordAll, saving, failures } = useDeparture(planDateId);
  // Cada minuto: el «Hoy» y la ventana del check-in cambian con la medianoche de Bogotá sin recargar la página.
  const now = useNow(60_000);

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

  return (
    <Page>
      {/* Al imprimir sale solo la planilla: la pantalla entera se oculta para no repetir nada. */}
      <div className="print:hidden">
        <DepartureHeader sheet={data} now={now} onCancelled={reload} />

        <div className="mt-4 grid gap-4">
          <DepartureFigures sheet={data} totals={totals} checkin={checkin} />
          <TravelersCard sheet={data} totals={totals} checkin={checkin} saving={saving} failures={failures} onRecord={record} onRecordAll={recordAll} />

          {totals.missingCompanions > 0 && (
            <Notice tone="warning" role="note">
              Faltan {totals.missingCompanions} {plural(totals.missingCompanions, 'acompañante', 'acompañantes')} por registrar: la lista y el
              seguro tienen a {totals.confirmed - totals.missingCompanions} de los {totals.confirmed} viajeros confirmados.
            </Notice>
          )}
        </div>
      </div>

      <PrintManifest sheet={data} now={now} />
    </Page>
  );
}
