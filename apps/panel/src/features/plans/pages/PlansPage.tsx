import { useState } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import Chips from '@/shared/ui/Chips';
import Empty from '@/shared/ui/Empty';
import { plansSummary } from '../model/plan';
import { filterPlans, planCounts, PLAN_FILTERS, type PlanFilter } from '../model/plan-list';
import { usePlans } from '../hooks/usePlans';
import DatesModal from '../components/DatesModal';
import PlanCard from '../components/PlanCard';

/**
 * Los planes de la agencia como tarjetas: busca por título o destino, filtra por «Todos / Publicados / Sin publicar»
 * (con sus conteos) y cierra la cuadrícula con «Crear un plan». Publicar y «Fechas y cupos» se piden desde cada tarjeta.
 */
export default function PlansPage() {
  const { loading, error, data: plans, reload, retry, togglePublished } = usePlans();
  // Por id: al recargar la lista (por ejemplo al volver a la ventana) el diálogo abierto ve las fechas nuevas.
  const [datesForId, setDatesForId] = useState<string | null>(null);
  const datesFor = plans.find((p) => p.id === datesForId) ?? null;
  const [filter, setFilter] = useState<PlanFilter>('all');
  const [query, setQuery] = useState('');

  const counts = planCounts(plans);
  const shown = filterPlans(plans, filter, query);
  const hasPlans = !error && plans.length > 0;

  return (
    <>
      {loading ? (
        <PageSkeleton rows={3} className="h-44" />
      ) : (
        <Page>
          <PageHeader
            title="Planes"
            context={hasPlans ? plansSummary(plans) : 'Los planes que vendes en Diverso.'}
            action={
              // Siempre se pasa, aunque quede vacío: el hueco del encabezado no cambia.
              <>
                {hasPlans && (
                  <>
                    <div className="relative w-60 max-w-full">
                      <Icon path={ICONS.search} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                      <input
                        type="search"
                        aria-label="Buscar plan"
                        placeholder="Buscar plan"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="field min-h-9 pl-9"
                      />
                    </div>
                    <Chips
                      label="Filtrar planes por estado"
                      value={filter}
                      onChange={(value) => setFilter(value as PlanFilter)}
                      options={PLAN_FILTERS.map((f) => ({ ...f, count: counts[f.value] }))}
                    />
                    <a href="#/planes/nuevo" className="btn btn-primary">
                      <Icon path={ICONS.plus} className="size-4" />
                      Nuevo plan
                    </a>
                  </>
                )}
              </>
            }
          />

          {error ? (
            <div className="card mt-6">
              <Empty icon="offline" title="No pudimos cargar tus planes" message={error}>
                <button type="button" className="btn btn-secondary" onClick={retry}>
                  Reintentar
                </button>
              </Empty>
            </div>
          ) : plans.length === 0 ? (
            <div className="card mt-6">
              <Empty
                icon="map"
                title="Aún no tienes planes"
                message="Crea tu primer plan turístico; empieza como borrador y lo publicas cuando esté listo."
              >
                <a href="#/planes/nuevo" className="btn btn-primary">
                  <Icon path={ICONS.plus} className="size-4" />
                  Nuevo plan
                </a>
              </Empty>
            </div>
          ) : shown.length === 0 ? (
            <div className="card mt-6">
              <Empty icon="search" title="Ningún plan coincide" message="Prueba con otra búsqueda o cambia el filtro de estado.">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setQuery('');
                    setFilter('all');
                  }}
                >
                  Ver todos los planes
                </button>
              </Empty>
            </div>
          ) : (
            <ul aria-label="Lista de planes" className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((p) => (
                <li key={p.id}>
                  <PlanCard plan={p} onTogglePublished={() => togglePublished(p)} onOpenDates={() => setDatesForId(p.id)} />
                </li>
              ))}
              <li>
                <a
                  href="#/planes/nuevo"
                  className="flex h-full min-h-48 flex-col items-center justify-center gap-1.5 rounded-card border-[1.5px] border-dashed border-line-strong p-6
                    text-center text-ink-2 hover:border-edge hover:bg-surface hover:text-ink"
                >
                  <span className="mb-1 grid size-10 place-items-center rounded-pill bg-sunken text-ink">
                    <Icon path={ICONS.plus} className="size-5" />
                  </span>
                  <b className="text-body font-semibold text-ink">Crear un plan</b>
                  <span className="text-detail text-ink-3">Después agregas fechas y cupos.</span>
                </a>
              </li>
            </ul>
          )}
        </Page>
      )}

      {datesFor && (
        <DatesModal
          plan={datesFor}
          onClose={() => {
            setDatesForId(null);
            reload();
          }}
        />
      )}
    </>
  );
}
