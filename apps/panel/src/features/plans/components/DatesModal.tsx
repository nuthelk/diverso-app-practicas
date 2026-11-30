import { useState } from 'react';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import StatusPill from '@/shared/ui/StatusPill';
import { shortDate, proseDate, todayISO } from '@/shared/lib/format';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { canCancelDeparture, hasDeparted, isCancelled, type Plan, type PlanDate } from '../model/plan';
import { usePlanDates } from '../hooks/usePlanDates';
import { useCancelledDates } from '../hooks/useCancelledDates';
import { numberFromInput } from './number-input';
import CancelDepartureDialog from './CancelDepartureDialog';
import CancelledDateDetails from './CancelledDateDetails';

/**
 * Diálogo «Fechas y cupos» de un plan: agrega una fecha con su cupo y lista las fechas (las más recientes primero).
 * Una fecha futura con reservas se cancela («Cancelar salida», con vista previa y motivo); una sin reservas se
 * elimina. Una cancelada muestra el motivo y sus reembolsos, y ya no se elimina ni se edita.
 */
export default function DatesModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const { date, setDate, spots, setSpots, saving, error, add, remove } = usePlanDates(plan, onClose);
  const { refunds, retrying, retryErrors, retry } = useCancelledDates(plan, onClose);
  const [cancelling, setCancelling] = useState<PlanDate | null>(null);
  const afterRender = useAfterRender();

  const dates = [...plan.plan_dates].sort((a, b) => b.fecha.localeCompare(a.fecha));

  /** Primero se cierra la vista previa (el foco vuelve a la fila) y después «Fechas y cupos» (vuelve a quien lo abrió). */
  function cancelled() {
    setCancelling(null);
    afterRender(onClose);
  }

  return (
    <>
      <Dialog
        open
        title="Fechas y cupos"
        description={plan.titulo}
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Listo
          </button>
        }
      >
        <form className="flex flex-wrap items-end gap-3" onSubmit={add}>
          <Field
            label="Fecha"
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
          <Field
            label="Cupo"
            className="w-24"
            control={(attrs) => (
              <input
                {...attrs}
                type="number"
                required
                min="1"
                max="40"
                value={spots ?? ''}
                onChange={(e) => setSpots(numberFromInput(e.target.value))}
                className="field figure"
              />
            )}
          />
          <button type="submit" disabled={saving} className="btn btn-primary">
            Agregar
          </button>
        </form>
        {error && <ErrorAlert className="mt-3">{error}</ErrorAlert>}

        <ul className="mt-4">
          {dates.length > 0 ? (
            dates.map((f) => {
              const cancelledDate = isCancelled(f);
              return (
                <li
                  key={f.id}
                  data-date={f.fecha}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line py-2 first:border-t-0"
                >
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="flex flex-wrap items-center gap-x-2">
                      <span className="figure text-lead">{shortDate(f.fecha)}</span>
                      {cancelledDate ? (
                        <StatusPill status="cancelada" />
                      ) : (
                        hasDeparted(plan, f) && <span className="pill pill-neutral">Ya salió</span>
                      )}
                    </p>
                    {cancelledDate ? (
                      <CancelledDateDetails
                        planDate={f}
                        refunds={refunds[f.id] ?? { status: 'loading' }}
                        retrying={retrying === f.id}
                        retryError={retryErrors[f.id]}
                        onRetry={() => void retry(f)}
                      />
                    ) : (
                      <p className="text-detail text-ink-2">
                        <span className="figure">
                          {f.cupo_disponible} de {f.cupo_total}
                        </span>{' '}
                        cupos libres
                      </p>
                    )}
                  </div>
                  {/* Una fecha cancelada no se elimina ni se cancela otra vez: la base lo impide (guardia y FK de reservas). */}
                  {!cancelledDate && (
                    <div className="flex shrink-0 items-center gap-1">
                      {canCancelDeparture(plan, f) && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm whitespace-nowrap"
                          aria-label={`Cancelar salida del ${proseDate(f.fecha)}`}
                          onClick={() => setCancelling(f)}
                        >
                          Cancelar salida
                        </button>
                      )}
                      <button
                        type="button"
                        className="grid size-11 shrink-0 place-items-center rounded-pill text-ink-2 transition-colors hover:bg-heliconia-bg hover:text-heliconia"
                        title="Eliminar fecha"
                        aria-label={`Eliminar la fecha del ${proseDate(f.fecha)}`}
                        onClick={() => remove(f)}
                      >
                        <Icon path={ICONS.trash} className="size-4" />
                      </button>
                    </div>
                  )}
                </li>
              );
            })
          ) : (
            <li className="py-6 text-center text-ink-2">Sin fechas todavía — agrega la primera.</li>
          )}
        </ul>
      </Dialog>

      {cancelling && (
        <CancelDepartureDialog plan={plan} planDate={cancelling} onClose={() => setCancelling(null)} onCancelled={cancelled} />
      )}
    </>
  );
}
