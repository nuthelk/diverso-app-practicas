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
import { usePlans } from '../hooks/usePlans';
import DatesModal from '../components/DatesModal';

/** Cuántas próximas salidas se listan en cada plan; el resto se resume en «N más». */
const VISIBLE_DEPARTURES = 3;

export default function PlansPage() {
  const { loading, error, data: plans, reload, retry, togglePublished } = usePlans();
  const [datesFor, setDatesFor] = useState<Plan | null>(null);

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
                  <a href="#/planes/nuevo" className="btn btn-primario">
                    <Icon path={ICONS.plus} className="size-4" />
                    Nuevo plan
                  </a>
                )}
              </>
            }
          />

          {error ? (
            <div className="tarjeta mt-6">
              <Empty icon="offline" title="No pudimos cargar tus planes" message={error}>
                <button type="button" className="btn btn-secundario" onClick={retry}>
                  Reintentar
                </button>
              </Empty>
            </div>
          ) : plans.length === 0 ? (
            <div className="tarjeta mt-6">
              <Empty
                icon="map"
                title="Aún no tienes planes"
                message="Crea tu primer plan turístico; empieza como borrador y lo publicas cuando esté listo."
              >
                <a href="#/planes/nuevo" className="btn btn-primario">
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
                  <li key={p.id} className="tarjeta flex flex-col overflow-hidden">
                    <div className="flex items-start gap-4 px-5 pt-4">
                      {p.fotos[0] && (
                        <img src={p.fotos[0]} alt="" className="size-16 shrink-0 rounded-hoja-chica object-cover" loading="lazy" />
                      )}
                      <div className="min-w-0 flex-1">
                        <h2 className="line-clamp-2 text-seccion">{p.titulo}</h2>
                        <p className="mt-1 text-detalle text-tinta-2">
                          {p.destino} · {categoryLabel(p.categoria)} · {p.duracion_texto}
                        </p>
                        <p className="mt-0.5 text-detalle text-tinta-2">
                          <span className="cifra text-cuerpo text-tinta">{cop(p.precio_cop)}</span> ·{' '}
                          {p.reviews_count > 0 ? (
                            <>
                              <span className="cifra">{decimal1(p.rating_promedio)}</span> de 5 · {p.reviews_count}{' '}
                              {plural(p.reviews_count, 'reseña', 'reseñas')}
                            </>
                          ) : (
                            'Sin reseñas todavía'
                          )}
                        </p>
                      </div>
                      <StatusPill status={p.estado} />
                    </div>

                    <div className="mx-5 mt-4 mb-4 border-t border-linea pt-3">
                      <h3 className="etiqueta-seccion">Próximas salidas</h3>
                      {upcoming.length === 0 ? (
                        <p className="mt-2 flex items-start gap-2 rounded-campo bg-prueba-bg px-3 py-2 font-semibold text-prueba-ink">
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
                                  <span className="cifra w-28 shrink-0">{shortDate(d.fecha)}</span>
                                  <span
                                    className="h-2 w-24 shrink-0 overflow-hidden rounded-pildora border border-contorno bg-niebla-2"
                                    aria-hidden="true"
                                  >
                                    <span className="block h-full bg-helecho" style={{ width: `${occupancy}%` }}></span>
                                  </span>
                                  <span className="text-detalle text-tinta-2">
                                    <span className="cifra">{d.cupo_disponible}</span> {plural(d.cupo_disponible, 'libre', 'libres')} de{' '}
                                    {d.cupo_total}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                          {upcoming.length > VISIBLE_DEPARTURES && (
                            <p className="mt-1.5 text-detalle text-tinta-2">
                              y {more} {plural(more, 'salida más', 'salidas más')} en «Fechas y cupos»
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center gap-1 border-t border-linea px-4 py-3">
                      <a href={'#/planes/editar/' + p.id} className="btn btn-texto whitespace-nowrap">
                        Editar
                      </a>
                      {published ? (
                        <>
                          <button type="button" className="btn btn-texto whitespace-nowrap" onClick={() => togglePublished(p)}>
                            Despublicar
                          </button>
                          <button type="button" className="btn btn-primario ml-auto whitespace-nowrap" onClick={() => setDatesFor(p)}>
                            Fechas y cupos
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn btn-texto whitespace-nowrap" onClick={() => setDatesFor(p)}>
                            Fechas y cupos
                          </button>
                          <button type="button" className="btn btn-primario ml-auto whitespace-nowrap" onClick={() => togglePublished(p)}>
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
            setDatesFor(null);
            reload();
          }}
        />
      )}
    </>
  );
}
