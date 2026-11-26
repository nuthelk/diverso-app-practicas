import Card from '@/shared/ui/Card';
import { plural } from '@/shared/lib/format';
import type { PlanSales } from '../model/your-plans';

/** «Tus planes»: cuántos viajeros tiene cada plan en las salidas del período y qué tan llenas van, con el enlace a Planes. */
export default function YourPlans({ plans }: { plans: PlanSales[] }) {
  return (
    <div data-tus-planes="">
      <Card
        title="Tus planes"
        description="Viajeros por plan en el período"
        action={
          <a href="#/planes" className="enlace -my-3 inline-flex min-h-11 items-center text-detalle" aria-label="Ver todos los planes">
            Ver todos
          </a>
        }
      >
        {plans.length === 0 ? (
          <p className="text-detalle text-tinta-2" data-frase="">
            Sin salidas en este período.
          </p>
        ) : (
          <ul className="grid gap-3.5">
            {plans.map((p) => (
              // Los `{' '}` separan las etiquetas en el texto (se lee «Plan 12 3 salidas…», no «Plan123 salidas…»).
              <li key={p.id} data-plan={p.id}>
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{p.title}</span> <span className="cifra">{p.pax}</span>
                </div>{' '}
                <div
                  className="my-1.5 h-2 overflow-hidden rounded-pildora border border-contorno bg-niebla-2"
                  role="img"
                  aria-label={`${p.title}: ${p.pax} ${plural(p.pax, 'viajero', 'viajeros')} en el período`}
                >
                  <i className="block h-full bg-helecho" style={{ width: `${p.width}%` }}></i>
                </div>{' '}
                <p className="text-detalle text-tinta-2">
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
