import { useId, useLayoutEffect, useRef, useState } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { plural, todayISO } from '@/shared/lib/format';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import type { Plan, PlanDate } from '../model/plan';
import { dateSchedule, dateStatus, groupByMonth, monthSummary, scheduleSummary, type MonthGroup } from '../model/plan-dates';
import { usePlanDates } from '../hooks/usePlanDates';
import { useCancelledDates } from '../hooks/useCancelledDates';
import CancelDepartureDialog from './CancelDepartureDialog';
import BulkDatesPanel from './BulkDatesPanel';
import DateRow from './DateRow';
import SpotsStepper from './SpotsStepper';

/**
 * Diálogo «Fechas y cupos» de un plan: arriba se agrega una fecha (o varias de una vez); abajo, las próximas de la más
 * cercana a la más lejana, agrupadas por mes con sus salidas y cupos libres. Cada fila deja cambiar su cupo (se guarda
 * con «Guardar cambios») y ofrece solo la acción que le corresponde: una libre se elimina, una con reservas se cancela
 * («Cancelar salida», con vista previa y motivo; quitarla queda desactivado con su motivo) y una cancelada muestra su
 * motivo y sus reembolsos. Las que ya salieron quedan plegadas y son de solo lectura.
 *
 * Cada fila enlaza a la página de su salida (`#/salidas/:id`). Seguir el enlace cambia de ruta y desmonta el diálogo sin
 * pasar por `onClose`: los cupos editados y sin guardar se descartan, igual que con «Cancelar».
 *
 * Con `startAtPast` abre en las salidas pasadas: desplegadas, con su botón arriba de la lista y con el foco en él
 * (quien pidió «Ver todas las salidas» mirando las que ya salieron no tiene que buscarlas al final).
 */
export default function DatesModal({
  plan,
  onClose,
  startAtPast = false,
}: {
  plan: Plan;
  onClose: () => void;
  /** Abre con las salidas pasadas desplegadas y a la vista; sin él quedan plegadas al final. */
  startAtPast?: boolean;
}) {
  const {
    date,
    setDate,
    spots,
    setSpots,
    saving,
    error,
    removeError,
    spotEdits,
    canSaveSpots,
    savingSpots,
    spotsError,
    add,
    remove,
    editSpots,
    saveSpots,
  } = usePlanDates(plan, onClose);
  const { refunds, retrying, retryErrors, retry } = useCancelledDates(plan, onClose);
  const [cancelling, setCancelling] = useState<PlanDate | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showPast, setShowPast] = useState(startAtPast);
  const pastToggle = useRef<HTMLButtonElement>(null);
  /** Las canceladas cuyo detalle se plegó (por defecto se ve abierto). */
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const afterRender = useAfterRender();
  const uid = useId();
  const bulkId = `${uid}-bulk`;
  const pastId = `${uid}-past`;

  const now = new Date();
  const { upcoming, past } = dateSchedule(plan, now);

  // Solo al abrir. El foco lo pone `Dialog` (el botón lleva `data-autofocus`) y aquí se sube el botón al borde de arriba:
  // el foco solo lo dejaría asomando abajo, con las pasadas todavía fuera de la vista. jsdom no trae `scrollIntoView`.
  useLayoutEffect(() => {
    if (startAtPast) pastToggle.current?.scrollIntoView?.({ block: 'start' });
  }, []);

  /** Primero se cierra la vista previa (el foco vuelve a la fila) y después «Fechas y cupos» (vuelve a quien lo abrió). */
  function cancelled() {
    setCancelling(null);
    afterRender(onClose);
  }

  function toggleDetails(id: string) {
    setCollapsed((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function months(groups: MonthGroup[], { isPast }: { isPast: boolean }) {
    return groups.map((g) => {
      const headingId = `${uid}-${isPast ? 'past' : 'month'}-${g.key}`;
      return (
        <section key={g.key} aria-labelledby={headingId}>
          {/*
            Fijo arriba mientras se recorre el mes; el fondo tapa las filas que pasan por debajo. `-top-4` anula el relleno
            superior del contenido del diálogo: el navegador pega el encabezado al borde del relleno, no al del recuadro.
          */}
          <div className="sticky -top-4 z-10 flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line bg-surface pt-4 pb-2">
            <h3 id={headingId} className="font-sans text-body font-semibold">
              {g.label}
            </h3>{' '}
            <span className="text-detail text-ink-3">{monthSummary(g.dates, { seats: !isPast })}</span>
          </div>
          <ul>
            {g.dates.map((d) => (
              <DateRow
                key={d.id}
                plan={plan}
                planDate={d}
                status={dateStatus(plan, d, now)}
                now={now}
                detailsId={`${uid}-details-${d.id}`}
                removeError={removeError?.planDateId === d.id ? removeError.message : undefined}
                spots={d.id in spotEdits ? spotEdits[d.id] : d.cupo_total}
                onSpots={(value) => editSpots(d, value)}
                onRemove={() => void remove(d)}
                onCancel={() => setCancelling(d)}
                cancelledRow={{
                  refunds: refunds[d.id] ?? { status: 'loading' },
                  retrying: retrying === d.id,
                  retryError: retryErrors[d.id],
                  onRetry: () => void retry(d),
                  expanded: !collapsed.has(d.id),
                  onToggle: () => toggleDetails(d.id),
                }}
              />
            ))}
          </ul>
        </section>
      );
    });
  }

  return (
    <>
      <Dialog
        open
        size="wide"
        title="Fechas y cupos"
        description={plan.titulo}
        onClose={onClose}
        footer={
          <>
            <p className="mr-auto self-center text-detail text-ink-2">{scheduleSummary(upcoming)}</p>{' '}
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" disabled={!canSaveSpots} onClick={() => void saveSpots()}>
              {savingSpots ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-5">
          <div>
            <h3 className="mb-2.5 font-sans text-body font-semibold">
              Agregar una fecha
            </h3>
            <form aria-label="Agregar una salida" className="flex flex-wrap items-end gap-3" onSubmit={add}>
              <Field
                label="Fecha de salida"
                className="min-w-40 flex-1"
                control={(attrs) => (
                  <input
                    {...attrs}
                    type="date"
                    required
                    min={todayISO()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="field figure"
                  />
                )}
              />
              <SpotsStepper label="Cupo" value={spots} onChange={setSpots} />
              <button type="submit" disabled={saving} className="btn btn-secondary min-h-10">
                <Icon path={ICONS.plus} className="size-4" />
                Agregar
              </button>
            </form>
            {error && <ErrorAlert className="mt-3">{error}</ErrorAlert>}
          </div>

          <div className="rounded-block border border-line">
            <button
              type="button"
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-block px-3.5 text-left text-detail font-semibold hover:bg-hover"
              aria-expanded={bulkOpen}
              aria-controls={bulkOpen ? bulkId : undefined}
              onClick={() => setBulkOpen((open) => !open)}
            >
              Agregar varias fechas
              <Icon
                path={ICONS.chevron}
                className={`size-4 transition-transform motion-reduce:transition-none ${bulkOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {bulkOpen && <BulkDatesPanel id={bulkId} plan={plan} initialSpots={spots} onClose={onClose} />}
          </div>

          <div>
            {plan.plan_dates.length > 0 && (
              <h3 className="mb-1 flex items-center gap-2 font-sans text-body font-semibold">
                Próximas fechas
                <span className="rounded-pill bg-sunken px-2 text-note font-semibold text-ink-3">{upcoming.length}</span>
              </h3>
            )}
            {spotsError && <ErrorAlert className="mb-2">{spotsError}</ErrorAlert>}
            {plan.plan_dates.length === 0 ? (
              <p className="py-6 text-center text-ink-2">Sin fechas todavía — agrega la primera.</p>
            ) : (
              <>
                {upcoming.length > 0 ? (
                  months(groupByMonth(upcoming), { isPast: false })
                ) : (
                  <p className="py-6 text-center text-ink-2">No hay salidas próximas — agrega la siguiente.</p>
                )}

                {past.length > 0 && (
                  <>
                    <div className="flex flex-wrap items-center gap-x-3 pt-3">
                      <button
                        ref={pastToggle}
                        type="button"
                        className="btn btn-text pl-1"
                        data-autofocus={startAtPast ? '' : undefined}
                        aria-expanded={showPast}
                        aria-controls={pastId}
                        onClick={() => setShowPast((show) => !show)}
                      >
                        <Icon
                          path={ICONS.chevron}
                          className={`size-4 transition-transform motion-reduce:transition-none ${showPast ? 'rotate-180' : ''}`}
                        />
                        {showPast ? 'Ocultar salidas pasadas' : 'Mostrar salidas pasadas'}
                      </button>{' '}
                      <span className="text-detail text-ink-3">
                        {past.length} {plural(past.length, 'salida', 'salidas')} · Solo lectura
                      </span>
                    </div>
                    <div id={pastId} hidden={!showPast}>
                      {showPast && months(groupByMonth(past), { isPast: true })}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </Dialog>

      {cancelling && (
        <CancelDepartureDialog plan={plan} planDate={cancelling} onClose={() => setCancelling(null)} onCancelled={cancelled} />
      )}
    </>
  );
}
