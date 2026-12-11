import Meter from '@/shared/ui/Meter';
import { percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import Panel, { PanelEmpty } from './Panel';

/** «Ocupación por plan»: una barra por plan con salidas en el período, con su porcentaje y los cupos tomados de los ofrecidos. */
export default function OccupancyPanel({ occupancy, className = '' }: { occupancy: StatisticsView['occupancy']; className?: string }) {
  const { plans, average } = occupancy;
  return (
    <Panel
      title="Ocupación por plan"
      description="Cupos tomados sobre cupos ofrecidos, en las salidas del período que no se cancelaron"
      className={className}
    >
      {plans.length === 0 || average === null ? (
        <PanelEmpty>No hay salidas en este período.</PanelEmpty>
      ) : (
        <>
          <div className="grid gap-4.5">
            {plans.map((p) => (
              <div key={p.planId}>
                <div className="flex items-baseline justify-between gap-3 text-detail">
                  <span className="min-w-0 truncate font-semibold">{p.title}</span>{' '}
                  <span className="figure shrink-0 text-ink-3">
                    <b className="text-ink">{percentText(p.rate)}</b> · {p.taken}/{p.offered} cupos
                  </span>
                </div>
                <Meter
                  size="lg"
                  className="mt-1.5"
                  value={p.taken}
                  max={p.offered}
                  label={`${p.title}: ${percentText(p.rate)}, ${p.taken} de ${p.offered} cupos`}
                />
              </div>
            ))}
          </div>
          <p className="text-detail text-ink-2">Promedio de la agencia: {percentText(average)}</p>
        </>
      )}
      <a className="link inline-flex min-h-11 items-center self-start" href="#/planes">
        Ver salidas por plan
      </a>
    </Panel>
  );
}
