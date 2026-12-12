import Skeleton from '@/shared/ui/Skeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Icon from '@/shared/ui/Icon';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import Empty from '@/shared/ui/Empty';
import { bogotaDate } from '@/features/plans/model/plan';
import { activityByDay } from '../model/calendar';
import { dayLabel } from '../model/dates';
import { initialPeriod, chipText, previousPeriod } from '../model/period';
import { overviewNotices, periodFigures, periodChanges, payoutCard, periodKpis, nextPayout } from '../model/overview';
import { agencyDepartures, periodDepartures } from '../model/departures';
import { periodTrends } from '../model/trends';
import { yourPlans } from '../model/your-plans';
import { plansRating, reviewsForDisplay } from '../model/reviews';
import { useOverview } from '../hooks/useOverview';
import { useAttendees } from '../hooks/useAttendees';
import ActionItems from '../components/ActionItems';
import Freshness from '../components/Freshness';
import PeriodSelector from '../components/PeriodSelector';
import PeriodFiguresStrip from '../components/PeriodFiguresStrip';
import PeriodDepartures from '../components/PeriodDepartures';
import MonthCalendar from '../components/MonthCalendar';
import YourPlans from '../components/YourPlans';
import RecentReviews from '../components/RecentReviews';

/** El tablero operativo de la agencia (contenedor): los datos salen de `useOverview` y `useAttendees`. */
export default function OverviewPage() {
  const {
    today,
    loading,
    error,
    agency,
    plans,
    salesList,
    settlements,
    hasAccount,
    payoutAccount,
    previousSales,
    loadedAt,
    reviews,
    period,
    shownPeriod,
    shownTurn,
    loadingPeriod,
    periodError,
    selectPeriod,
    retryPeriod,
  } = useOverview();
  const { attendees, loadAttendees } = useAttendees();

  if (loading)
    return (
      <Page>
        <div className="space-y-4" role="status" aria-label="Cargando">
          <Skeleton className="h-14 w-80 max-w-full rounded-card" />
          <Skeleton className="h-32 rounded-card" />
          <Skeleton className="h-[360px] rounded-card" />
        </div>
      </Page>
    );
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!agency) return <Empty icon="building" title="Aún no tienes agencia" message="Registra tu agencia para empezar." />;

  const todayISO = bogotaDate(today);
  const all = agencyDepartures(plans, today);
  /** Los viajeros por día del calendario salen de los cupos tomados de todas las salidas ya cargadas, de cualquier mes. */
  const activity = activityByDay(all);
  const inPeriod = periodDepartures(all, salesList, shownPeriod);
  const figures = periodFigures(inPeriod, salesList, shownPeriod);
  // El período anterior de igual largo: sus salidas salen de los mismos planes y sus ventas, de una lectura aparte (null si no llegó).
  const prior = previousPeriod(shownPeriod);
  const before = periodFigures(periodDepartures(all, previousSales ?? [], prior), previousSales ?? [], prior);
  const kpis = periodKpis(
    figures,
    agency.comision_pct ?? 0,
    periodChanges(figures, before, previousSales !== null),
    periodTrends(inPeriod, salesList, shownPeriod),
  );
  const notices = overviewNotices({ agency, plans, hasAccount, today });
  const payout = payoutCard(settlements ? nextPayout(settlements, today) : null, settlements !== null, payoutAccount);

  return (
    <Page>
      <PageHeader
        eyebrow={<time dateTime={todayISO}>{dayLabel(todayISO)}</time>}
        title="Resumen"
        action={
          <>
            <PeriodSelector period={period} activity={activity} today={today} loading={loadingPeriod} onSelect={selectPeriod} />
            <Freshness loadedAt={loadedAt} />
            <a className="btn btn-primary" href="#/planes/nuevo">
              <Icon path={ICONS.plus} className="size-4" />
              Nuevo plan
            </a>
          </>
        }
      />

      <p className="sr-only" role="status">
        {loadingPeriod ? `Actualizando las cifras de ${chipText(period, today)}…` : ''}
      </p>

      <ActionItems notices={notices} />

      {periodError && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" data-period-error="">
          <ErrorAlert>
            No pudimos cargar las cifras de {chipText(period, today)}: {periodError} Seguimos mostrando {chipText(shownPeriod, today)}.
          </ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={retryPeriod}>
            Reintentar
          </button>
        </div>
      )}

      <div className="mt-4 grid gap-4">
        <PeriodFiguresStrip kpis={kpis} payout={payout} busy={loadingPeriod} />

        <div className="grid items-start gap-4 xl:grid-cols-12">
          {/* Lo que depende del período se atenúa mientras llegan sus cifras. */}
          <div className={`xl:col-span-8 ${loadingPeriod ? 'opacity-60 transition-opacity' : 'transition-opacity'}`} aria-busy={loadingPeriod}>
            {/* `key`: cada período vuelve a montar la lista (filtro y fila abierta de nuevo). */}
            <PeriodDepartures
              key={shownTurn}
              departures={inPeriod}
              period={shownPeriod}
              onClearFilter={() => selectPeriod(initialPeriod(today))}
              attendees={attendees}
              onLoadAttendees={loadAttendees}
            />
          </div>
          <div className="grid content-start gap-4 xl:col-span-4">
            <MonthCalendar period={shownPeriod} activity={activity} today={today} onSelect={selectPeriod} />
            <RecentReviews reviews={reviews === null ? null : reviewsForDisplay(reviews, today)} rating={plansRating(plans)} />
          </div>
        </div>

        <div className={loadingPeriod ? 'opacity-60 transition-opacity' : 'transition-opacity'} aria-busy={loadingPeriod}>
          <YourPlans plans={yourPlans(plans, inPeriod, today)} />
        </div>
      </div>
    </Page>
  );
}
