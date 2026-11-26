import ErrorAlert from '@/shared/ui/ErrorAlert';
import Field from '@/shared/ui/Field';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { shortDate, proseDate, todayISO } from '@/shared/lib/format';
import { hasDeparted, type Plan } from '../model/plan';
import { usePlanDates } from '../hooks/usePlanDates';
import { numberFromInput } from './number-input';

/** Diálogo «Fechas y cupos» de un plan: agrega una fecha con su cupo y lista las fechas (las más recientes primero). */
export default function DatesModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const { date, setDate, spots, setSpots, saving, error, add, remove } = usePlanDates(plan, onClose);

  const dates = [...plan.plan_dates].sort((a, b) => b.fecha.localeCompare(a.fecha));

  return (
    <Dialog
      open
      title="Fechas y cupos"
      description={plan.titulo}
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-secundario" onClick={onClose}>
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
              className="campo cifra"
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
              className="campo cifra"
            />
          )}
        />
        <button type="submit" disabled={saving} className="btn btn-primario">
          Agregar
        </button>
      </form>
      {error && <ErrorAlert className="mt-3">{error}</ErrorAlert>}

      <ul className="mt-4">
        {dates.length > 0 ? (
          dates.map((f) => (
            <li key={f.id} className="flex items-center gap-3 border-t border-linea py-2 first:border-t-0">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2">
                  <span className="cifra text-destacado">{shortDate(f.fecha)}</span>
                  {hasDeparted(plan, f) && <span className="pildora pildora-neutra">Ya salió</span>}
                </p>
                <p className="text-detalle text-tinta-2">
                  <span className="cifra">
                    {f.cupo_disponible} de {f.cupo_total}
                  </span>{' '}
                  cupos libres
                </p>
              </div>
              <button
                type="button"
                className="grid size-11 shrink-0 place-items-center rounded-pildora text-tinta-2 transition-colors hover:bg-heliconia-bg hover:text-heliconia"
                title="Eliminar fecha"
                aria-label={`Eliminar la fecha del ${proseDate(f.fecha)}`}
                onClick={() => remove(f)}
              >
                <Icon path={ICONS.trash} className="size-4" />
              </button>
            </li>
          ))
        ) : (
          <li className="py-6 text-center text-tinta-2">Sin fechas todavía — agrega la primera.</li>
        )}
      </ul>
    </Dialog>
  );
}
