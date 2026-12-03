import { percentText } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import BarRows from './BarRows';
import Panel, { PanelEmpty } from './Panel';

/** «Ocupación por plan»: una barra por plan con salidas en el período y la raya de la media de la agencia. */
export default function OccupancyPanel({ occupancy }: { occupancy: StatisticsView['occupancy'] }) {
  const { plans, average } = occupancy;
  return (
    <Panel title="Ocupación por plan" description="Cupos tomados sobre cupos ofrecidos, en las salidas del período que no se cancelaron">
      {plans.length === 0 || average === null ? (
        <PanelEmpty>No hay salidas en este período.</PanelEmpty>
      ) : (
        <>
          <BarRows
            layout="aside"
            mark={average}
            label={`Ocupación por plan: ${plans.map((p) => `${p.title}, ${percentText(p.rate)}`).join('; ')}. Promedio de la agencia: ${percentText(average)}.`}
            rows={plans.map((p) => ({ key: p.planId, label: p.title, ratio: p.rate, value: percentText(p.rate) }))}
          />
          <p className="flex items-center gap-2 text-detail text-ink-2">
            <span aria-hidden="true" className="h-5 w-0.5 shrink-0 bg-ink"></span>
            <span>Promedio de la agencia: {percentText(average)}</span>
          </p>
        </>
      )}
      <a className="link inline-flex min-h-11 items-center self-start" href="#/planes">
        Ver salidas por plan
      </a>
    </Panel>
  );
}
