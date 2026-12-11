import Card from '@/shared/ui/Card';
import { plural } from '@/shared/lib/format';
import type { PlanSales } from '../model/your-plans';

/** «Tus planes»: cuántos viajeros tiene cada plan en las salidas del período y qué tan llenas van, con el enlace a Planes. */
export default function YourPlans({ plans }: { plans: PlanSales[] }) {
  return (
    <div data-your-plans="">
      <Card
        title="Tus planes"
        description="Viajeros por plan en el período"
        action={
          <a href="#/planes" className="link -my-3 inline-flex min-h-11 items-center text-detail" aria-label="Ver todos los planes">
            Ver todos
          </a>
        }
      >
        {plans.length === 0 ? (
          <p className="text-detail text-ink-2" data-phrase="">
            Sin salidas en este período.
          </p>
        ) : (
          <ul className="grid gap-3.5">
            {plans.map((p) => (
              // Los `{' '}` separan las etiquetas en el texto (se lee «Plan 12 3 salidas…», no «Plan123 salidas…»).
              <li key={p.id} data-plan={p.id}>
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{p.title}</span> <span className="figure">{p.pax}</span>
                </div>{' '}
                <div
                  className="my-1.5 h-2 overflow-hidden rounded-pill border border-edge bg-sunken"
                  role="img"
                  aria-label={`${p.title}: ${p.pax} ${plural(p.pax, 'viajero', 'viajeros')} en el período`}
                >
                  <i className="block h-full bg-primary" style={{ width: `${p.width}%` }}></i>
                </div>{' '}
                <p className="text-detail text-ink-2">
                  {p.departures} {plural(p.departures, 'salida', 'salidas')} · {p.occupancy} % de los cupos
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
