import { useState } from 'react';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Skeleton from '@/shared/ui/Skeleton';
import Empty from '@/shared/ui/Empty';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { customPeriod, initialPeriod, presetPeriod, type StatsPeriod } from '../model/period';
import { statisticsView } from '../model/statistics';
import { useStatistics } from '../hooks/useStatistics';
import PeriodChips from '../components/PeriodChips';
import CustomRangeForm from '../components/CustomRangeForm';
import KeyFigures from '../components/KeyFigures';
import NetRevenueChart from '../components/NetRevenueChart';
import OccupancyPanel from '../components/OccupancyPanel';
import PaymentMethodsPanel from '../components/PaymentMethodsPanel';
import CancellationsPanel from '../components/CancellationsPanel';
import RatingsPanel from '../components/RatingsPanel';

/** Marcadores de la primera carga, con la forma de la página: cabecera, franja, gráfico y paneles. */
function StatisticsSkeleton() {
  return (
    <Page>
      <div className="space-y-4" role="status" aria-label="Cargando">
        <Skeleton className="h-14 w-96 max-w-full rounded-card" />
        <Skeleton className="h-32 rounded-card" />
        <div className="grid gap-4 xl:grid-cols-12">
          <Skeleton className="h-[440px] rounded-card xl:col-span-8" />
          <Skeleton className="h-[440px] rounded-card xl:col-span-4" />
        </div>
        <div className="grid gap-4 xl:grid-cols-12">
          <Skeleton className="h-64 rounded-card xl:col-span-6" />
          <Skeleton className="h-64 rounded-card xl:col-span-3" />
          <Skeleton className="h-64 rounded-card xl:col-span-3" />
        </div>
      </div>
    </Page>
  );
}

/**
 * Estadísticas de la agencia (contenedor): cinco cifras clave con su cambio y su tendencia contra el período anterior
 * del mismo largo, los ingresos netos por mes o semana, los métodos de pago, la ocupación por plan, las cancelaciones
 * y las calificaciones. Los datos salen de `useStatistics`; las cuentas, de `statisticsView`.
 */
export default function StatisticsPage() {
  // «Hoy» queda fijo mientras la página está abierta: los atajos no se corren a medianoche.
  const [today] = useState(() => new Date());
  const [period, setPeriod] = useState<StatsPeriod>(() => initialPeriod(today));
  const [customOpen, setCustomOpen] = useState(false);
  const { loading, updating, error, updateError, data, reload } = useStatistics(period);

  if (loading) return <StatisticsSkeleton />;
  if (error || !data)
    return (
      <Empty
        icon="offline"
        title="Sin conexión"
        message={error}
        action={
          <button type="button" className="btn btn-secondary" onClick={reload}>
            Reintentar
          </button>
        }
      />
    );
  if (!data.agency) return <Empty icon="building" title="Aún no tienes agencia" message="Registra tu agencia para empezar." />;

  const view = statisticsView(data, today);

  return (
    <Page>
      <PageHeader
        title="Estadísticas"
        context={view.summary}
        action={
          <PeriodChips
            value={customOpen ? 'custom' : period.kind}
            onPreset={(kind) => {
              setCustomOpen(false);
              setPeriod(presetPeriod(kind, today));
            }}
            onCustom={() => setCustomOpen(true)}
          />
        }
      />

      {customOpen && <CustomRangeForm initial={data.period} onApply={({ from, to }) => setPeriod(customPeriod(from, to))} />}

      <p className="sr-only" role="status">
        {updating ? 'Actualizando las estadísticas…' : ''}
      </p>

      {updateError && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <ErrorAlert>
            No pudimos cargar las estadísticas de ese período: {updateError} Seguimos mostrando las anteriores.
          </ErrorAlert>
          <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>
            Reintentar
          </button>
        </div>
      )}

      {view.empty ? (
        <Empty
          icon="receipt"
          title="Todavía no hay estadísticas"
          message="No hay ventas, salidas ni reseñas en este período ni en el anterior. Prueba con un período más largo."
        />
      ) : (
        <div className={`mt-5 grid gap-4 transition-opacity ${updating ? 'opacity-60' : ''}`} aria-busy={updating} data-statistics="">
          <KeyFigures figures={view.figures} />
          <div className="grid items-stretch gap-4 xl:grid-cols-12">
            <NetRevenueChart revenue={view.revenue} className="xl:col-span-8" />
            <PaymentMethodsPanel methods={view.methods} className="xl:col-span-4" />
          </div>
          <div className="grid items-stretch gap-4 lg:grid-cols-2 xl:grid-cols-12">
            <OccupancyPanel occupancy={view.occupancy} className="lg:col-span-2 xl:col-span-6" />
            <CancellationsPanel cancellations={view.cancellations} className="xl:col-span-3" />
            <RatingsPanel ratings={view.ratings} className="xl:col-span-3" />
          </div>
        </div>
      )}
    </Page>
  );
}
