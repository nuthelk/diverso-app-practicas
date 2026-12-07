import { useState } from 'react';
import PageSkeleton from '@/shared/ui/PageSkeleton';
import Page from '@/shared/ui/Page';
import PageHeader from '@/shared/ui/PageHeader';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import Empty from '@/shared/ui/Empty';
import { cop, decimal1, shortDate, plural } from '@/shared/lib/format';
import { categoryLabel, upcomingDates, plansSummary, type Plan } from '../model/plan';
import { cardUrl } from '../model/photos';
import { usePlans } from '../hooks/usePlans';
import DatesModal from '../components/DatesModal';

/** Cuántas próximas salidas se listan en cada plan; el resto se resume en «N más». */
const VISIBLE_DEPARTURES = 3;

export default function PlansPage() {
  const { loading, error, data: plans, reload, retry, togglePublished } = usePlans();
  // Por id: al recargar la lista (por ejemplo al volver a la ventana) el diálogo abierto ve las fechas nuevas.
  const [datesForId, setDatesForId] = useState<string | null>(null);
  const datesFor = plans.find((p) => p.id === datesForId) ?? null;

  return (
    <>
      {loading ? (
        <PageSkeleton rows={3} className="h-44" />
      ) : (
        <Page>
          <PageHeader
            title="Planes"
            context={!error && plans.length > 0 ? plansSummary(plans) : 'Los planes que vendes en Diverso.'}
            action={
              // Siempre se pasa, aunque quede vacío: el hueco del encabezado no cambia.
              <>
                {!error && plans.length > 0 && (
                  <a href="#/planes/nuevo" className="btn btn-primary">
                    <Icon path={ICONS.plus} className="size-4" />
                    Nuevo plan
                  </a>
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
          ) : (
            <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,460px),1fr))] gap-5">
              {plans.map((p) => {
                const published = p.estado === 'publicado';
                const upcoming = upcomingDates(p);
                const more = upcoming.length - VISIBLE_DEPARTURES;
                return (
                  <li key={p.id} className="card flex flex-col overflow-hidden">
                    <div className="flex items-start gap-4 px-5 pt-4">
                      {p.fotos[0] && (
                        // La misma dirección que el título: el enlace del título es el que oyen el teclado y el lector.
                        <a href={'#/planes/' + p.id} tabIndex={-1} aria-hidden="true" className="shrink-0">
                          <img src={cardUrl(p.fotos[0])} alt="" className="size-16 rounded-leaf-sm object-cover" loading="lazy" />
                        </a>
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="line-clamp-2 text-section">
                          <a href={'#/planes/' + p.id} className="hover:underline hover:underline-offset-4">
                            {p.titulo}
                          </a>
                        </h2>
                        <p className="mt-1 text-detail text-ink-2">
                          {p.destino} · {categoryLabel(p.categoria)} · {p.duracion_texto}
                        </p>
                        <p className="mt-0.5 text-detail text-ink-2">
                          <span className="figure text-body text-ink">{cop(p.precio_cop)}</span> ·{' '}
                          {p.reviews_count > 0 ? (
                            <>
                              <span className="figure">{decimal1(p.rating_promedio)}</span> de 5 · {p.reviews_count}{' '}
                              {plural(p.reviews_count, 'reseña', 'reseñas')}
                            </>
                          ) : (
                            'Sin reseñas todavía'
                          )}
                        </p>
                      </div>
                      <StatusPill status={p.estado} />
                    </div>

                    <div className="mx-5 mt-4 mb-4 border-t border-line pt-3">
                      <h3 className="section-label">Próximas salidas</h3>
                      {upcoming.length === 0 ? (
                        <p className="mt-2 flex items-start gap-2 rounded-field bg-sandbox-bg px-3 py-2 font-semibold text-sandbox-ink">
                          <Icon path={ICONS.warning} className="mt-[3px] size-4" />
                          Sin fechas con cupos — agrega fechas para vender
                        </p>
                      ) : (
                        <>
                          <ul className="mt-2 grid gap-1.5">
                            {upcoming.slice(0, VISIBLE_DEPARTURES).map((d) => {
                              const occupancy =
                                d.cupo_total > 0 ? Math.round(((d.cupo_total - d.cupo_disponible) / d.cupo_total) * 100) : 0;
                              return (
                                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                  <span className="figure w-28 shrink-0">{shortDate(d.fecha)}</span>
                                  <span
                                    className="h-2 w-24 shrink-0 overflow-hidden rounded-pill border border-edge bg-fog-2"
                                    aria-hidden="true"
                                  >
                                    <span className="block h-full bg-fern" style={{ width: `${occupancy}%` }}></span>
                                  </span>
                                  <span className="text-detail text-ink-2">
                                    <span className="figure">{d.cupo_disponible}</span> {plural(d.cupo_disponible, 'libre', 'libres')} de{' '}
                                    {d.cupo_total}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                          {upcoming.length > VISIBLE_DEPARTURES && (
                            <p className="mt-1.5 text-detail text-ink-2">
                              y {more} {plural(more, 'salida más', 'salidas más')} en «Fechas y cupos»
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-line px-4 py-3">
                      <a href={'#/planes/editar/' + p.id} className="btn btn-text whitespace-nowrap">
                        Editar
                      </a>
                      {published ? (
                        <>
                          <button type="button" className="btn btn-text whitespace-nowrap" onClick={() => togglePublished(p)}>
                            Despublicar
                          </button>
                          <button type="button" className="btn btn-primary ml-auto whitespace-nowrap" onClick={() => setDatesForId(p.id)}>
                            Fechas y cupos
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn btn-text whitespace-nowrap" onClick={() => setDatesForId(p.id)}>
                            Fechas y cupos
                          </button>
                          <button type="button" className="btn btn-primary ml-auto whitespace-nowrap" onClick={() => togglePublished(p)}>
                            Publicar
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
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
