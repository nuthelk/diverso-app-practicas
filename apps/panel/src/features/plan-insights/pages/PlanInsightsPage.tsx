import { useId, useState, type ReactNode } from 'react';
import Empty from '@/shared/ui/Empty';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import DatesModal from '@/features/plans/components/DatesModal';
import { usePlanInsights } from '../hooks/usePlanInsights';
import { useBuyerDetails } from '../hooks/useBuyerDetails';
import {
  buyerFigures,
  buyersIn,
  DEFAULT_PERIOD,
  paymentMethods,
  periodRange,
  salesByMonth,
  statusCounts,
  type InsightsPeriod,
} from '../model/buyers';
import { pastDepartures, pastOccupancy, upcomingDepartures } from '../model/departures';
import BookingStatusPanel from '../components/BookingStatusPanel';
import BuyersTable from '../components/BuyersTable';
import DeparturesPanel from '../components/DeparturesPanel';
import FiguresStrip from '../components/FiguresStrip';
import LatestReviewPanel from '../components/LatestReviewPanel';
import PaymentMethodsCard from '../components/PaymentMethodsCard';
import PeriodToolbar from '../components/PeriodToolbar';
import PlanInsightsHeader from '../components/PlanInsightsHeader';
import SalesByMonthPanel from '../components/SalesByMonthPanel';

/** Cuando no hay plan que mostrar (error o no existe): el mismo marco, con volver a Planes y un título para el lector de pantalla. */
function Unavailable({ children }: { children: ReactNode }) {
  return (
    <Page>
      <PageHeader title="Plan" back={{ href: '#/planes', text: 'Planes' }} />
      <div className="card mt-6">{children}</div>
    </Page>
  );
}

/**
 * La página de un plan (`#/planes/:id`): sus cifras del período, los gráficos, la tabla de compradores y las salidas
 * (las próximas con quiénes van y las que ya salieron con quiénes fueron). De cada comprador se ve el nombre corto; los
 * datos completos de las reservas pagadas se piden uno a uno con «Ver datos».
 */
export default function PlanInsightsPage({ planId }: { planId: string }) {
  const { loading, error, data, reload, retry } = usePlanInsights(planId);
  const details = useBuyerDetails();
  const [period, setPeriod] = useState<InsightsPeriod>(DEFAULT_PERIOD);
  /** «Fechas y cupos» abierto (null si está cerrado) y si abre en las salidas pasadas. */
  const [dates, setDates] = useState<{ startAtPast: boolean } | null>(null);
  const summaryId = useId();

  if (loading) return <PageSkeleton rows={4} className="h-40" />;

  if (error) {
    return (
      <Unavailable>
        <Empty icon="offline" title="No pudimos cargar este plan" message={error}>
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
          title="No encontramos este plan"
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

  const { plan, buyers, review } = data;
  const now = new Date();
  const range = periodRange(period, now);
  const inPeriod = buyersIn(buyers, range);

  return (
    <>
      <Page>
        <PlanInsightsHeader plan={plan} onDates={() => setDates({ startAtPast: false })} />

        <PeriodToolbar headingId={summaryId} period={period} range={range} onChange={setPeriod} />
        <div aria-labelledby={summaryId} role="group">
          <FiguresStrip figures={buyerFigures(inPeriod)} occupancy={pastOccupancy(plan, range, now)} />
        </div>

        <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <SalesByMonthPanel months={salesByMonth(inPeriod)} now={now} />
          </div>
          <div className="grid min-w-0 gap-4 lg:col-span-4">
            <BookingStatusPanel counts={statusCounts(inPeriod)} />
            <PaymentMethodsCard methods={paymentMethods(inPeriod)} />
          </div>
          <div className="min-w-0 lg:col-span-8">
            {/* Con `key` el período, un cambio de período vuelve a la primera página de compradores. */}
            <BuyersTable key={period} planTitle={plan.titulo} buyers={inPeriod} hasBuyers={buyers.length > 0} details={details} />
          </div>
          <div className="grid min-w-0 gap-4 lg:col-span-4">
            <DeparturesPanel
              plan={plan}
              upcoming={upcomingDepartures(plan, buyers, now)}
              past={pastDepartures(plan, buyers, now)}
              details={details}
              onSeeAll={(showingPast) => setDates({ startAtPast: showingPast })}
            />
            <LatestReviewPanel review={review} />
          </div>
        </div>
      </Page>

      {dates && (
        <DatesModal
          plan={plan}
          startAtPast={dates.startAtPast}
          onClose={() => {
            setDates(null);
            reload();
          }}
        />
      )}
    </>
  );
}
