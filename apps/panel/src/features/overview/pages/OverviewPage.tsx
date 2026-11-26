import Skeleton from '@/shared/ui/Skeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Icon from '@/shared/ui/Icon';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import Empty from '@/shared/ui/Empty';
import { fechaBogota } from '@/features/planes/model/plan';
import { activityByDay } from '../model/calendar';
import { longDay } from '../model/dates';
import { initialPeriod, chipText } from '../model/period';
import { overviewNotices, periodFigures, nextPayoutKpi, periodKpis, nextPayout } from '../model/overview';
import { agencyDepartures, periodDepartures } from '../model/departures';
import { yourPlans } from '../model/your-plans';
import { reviewsForDisplay } from '../model/reviews';
import { useOverview } from '../hooks/useOverview';
import { useAttendees } from '../hooks/useAttendees';
import ActionItems from '../components/ActionItems';
import PeriodSelector from '../components/PeriodSelector';
import PeriodFiguresStrip from '../components/PeriodFiguresStrip';
import PeriodDepartures from '../components/PeriodDepartures';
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
          <Skeleton className="h-14 w-80 max-w-full rounded-hoja-chica" />
          <Skeleton className="h-24 rounded-hoja-chica" />
          <Skeleton className="h-24 rounded-hoja-chica" />
          <Skeleton className="h-[360px] rounded-hoja-chica" />
        </div>
      </Page>
    );
  if (error) return <Empty icon="offline" title="Sin conexión" message={error} />;
  if (!agency) return <Empty icon="building" title="Aún no tienes agencia" message="Registra tu agencia para empezar." />;

  const todayISO = fechaBogota(today);
  const all = agencyDepartures(plans, today);
  /** Los viajeros por día del calendario salen de los cupos tomados de todas las salidas ya cargadas, de cualquier mes. */
  const activity = activityByDay(all);
  const inPeriod = periodDepartures(all, salesList, shownPeriod);
  const kpis = periodKpis(periodFigures(inPeriod, salesList, shownPeriod), agency.comision_pct ?? 0);
  const notices = overviewNotices({ agency, plans, hasAccount, today });
  const payout = nextPayoutKpi(settlements ? nextPayout(settlements, today) : null, settlements !== null);
  /** Lo que depende del período se atenúa mientras llegan sus cifras. */
  const dimmed = loadingPeriod ? 'opacity-60 transition-opacity' : 'transition-opacity';

  return (
    <Page>
      <PageHeader
        title="Resumen"
        context={
          <time dateTime={todayISO}>
            {longDay(todayISO)} de {todayISO.slice(0, 4)}
          </time>
        }
        action={
          <>
            <PeriodSelector period={period} activity={activity} today={today} loading={loadingPeriod} onSelect={selectPeriod} />
            <a className="btn btn-primario" href="#/planes/nuevo">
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
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2" data-error-periodo="">
          <ErrorAlert>
            No pudimos cargar las cifras de {chipText(period, today)}: {periodError} Seguimos mostrando {chipText(shownPeriod, today)}.
          </ErrorAlert>
          <button type="button" className="btn btn-secundario btn-chico" onClick={retryPeriod}>
            Reintentar
          </button>
        </div>
      )}

      <div className={`mt-5 ${dimmed}`} aria-busy={loadingPeriod}>
        <PeriodFiguresStrip kpis={kpis} payout={payout} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className={dimmed} aria-busy={loadingPeriod}>
          {/* `key`: cada período vuelve a montar la tabla (filtro y fila abierta de nuevo). */}
          <PeriodDepartures
            key={shownTurn}
            departures={inPeriod}
            period={shownPeriod}
            onClearFilter={() => selectPeriod(initialPeriod(today))}
            attendees={attendees}
            onLoadAttendees={loadAttendees}
          />
        </div>
        <div className="grid content-start gap-6">
          <div className={dimmed} aria-busy={loadingPeriod}>
            <YourPlans plans={yourPlans(inPeriod)} />
          </div>
          <RecentReviews reviews={reviews === null ? null : reviewsForDisplay(reviews, today)} />
        </div>
      </div>
    </Page>
  );
}
