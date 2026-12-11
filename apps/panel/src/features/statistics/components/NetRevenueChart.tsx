import { joinNames } from '@/shared/lib/format';
import { compactCop, spokenCop } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import Panel, { PanelEmpty } from './Panel';

/** Medidas del lienzo (unidades del viewBox; a lo ancho se estira con la tarjeta). */
const LEFT = 88;
const RIGHT = 12;
const TOP = 40;
const BASELINE = 260;
const HEIGHT = 372;
const MIN_WIDTH = 840;
/** Ancho mínimo de cada tramo: las etiquetas de semana («26 oct – 1 nov») piden más que las de mes. */
const MIN_SLOT = { month: 72, week: 112 } as const;
/** El dibujo no se achica a menos de esto (con más tramos, la tarjeta se desplaza de lado). */
const MIN_SCALE = 0.8;

/** Pasos «redondos» (× 10ⁿ) del eje: las cuatro rayas caen en cifras fáciles sin dejar media barra vacía arriba. */
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  return STEPS.find((s) => s * power >= raw - 1e-9)! * power;
}

/**
 * «Ingresos netos por mes» (o por semana): una barra por tramo con su valor escrito, la línea discontinua del promedio
 * del período anterior y, debajo de cada barra, las reservas y los viajeros. SVG hecho a mano con los tokens del tema
 * (claro y oscuro); el nombre accesible dice todos los valores.
 */
export default function NetRevenueChart({ revenue }: { revenue: StatisticsView['revenue'] }) {
  const { unit, buckets, total, reference } = revenue;
  const per = unit === 'month' ? 'mes' : 'semana';
  const title = `Ingresos netos por ${per}`;
  const description = `Por ${per} del viaje, después de la comisión de Diverso`;
  const hasSales = buckets.some((b) => b.bookings > 0);

  if (!hasSales) {
    return (
      <Panel title={title} description={description}>
        <PanelEmpty>No hubo reservas pagadas con viaje en este período.</PanelEmpty>
      </Panel>
    );
  }

  const n = buckets.length;
  const width = Math.max(MIN_WIDTH, LEFT + RIGHT + n * MIN_SLOT[unit]);
  const slot = (width - LEFT - RIGHT) / n;
  const barWidth = Math.min(64, slot * 0.6);
  // Reservas pagadas con saldo 0 (un viaje gratis) dejarían el eje sin escala: como mínimo, un peso por raya.
  const step = niceStep(Math.max(4, ...buckets.map((b) => b.net), reference) / 4);
  const max = step * 4;
  const y = (v: number) => BASELINE - (v / max) * (BASELINE - TOP);
  const center = (i: number) => LEFT + slot * (i + 0.5);
  const average = unit === 'month' ? 'mensual' : 'semanal';

  const label =
    `Gráfico de barras. ${title} de viaje: ${buckets.map((b) => `${b.spokenLabel}, ${spokenCop(b.net)}`).join('; ')}. ` +
    `En total, ${spokenCop(total)}. ` +
    (reference > 0 ? `Promedio ${average} del período anterior: ${spokenCop(reference)}. ` : 'Sin ventas en el período anterior. ') +
    `Reservas por ${per}: ${joinNames(buckets.map((b) => String(b.bookings)))}. ` +
    `Viajeros por ${per}: ${joinNames(buckets.map((b) => String(b.travelers)))}.`;

  return (
    <Panel title={title} aside={<p className="text-detail text-ink-2">{description}</p>}>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-detail text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3.5 rounded-[3px] bg-primary"></span>
          <span>{unit === 'month' ? 'Ingresos netos del mes' : 'Ingresos netos de la semana'}</span>
        </span>
        <span className="inline-flex items-center gap-2">
          {reference > 0 && (
            <svg aria-hidden="true" width="28" height="14" viewBox="0 0 28 14">
              <line x1="0" y1="7" x2="28" y2="7" className="stroke-star" strokeWidth="2" strokeDasharray="6 4" />
            </svg>
          )}
          <span>
            {reference > 0
              ? `Promedio ${average} del período anterior: ${compactCop(reference)}`
              : 'Sin ventas en el período anterior para comparar'}
          </span>
        </span>
      </div>

      {/* Con muchos tramos el dibujo no cabe y se desplaza de lado: el teclado también tiene que poder moverlo. */}
      <div className="overflow-x-auto" role="group" aria-label={title} tabIndex={0}>
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block h-auto w-full"
          style={{ minWidth: Math.round(width * MIN_SCALE) }}
          fontSize="14"
        >
          <g className="stroke-line" strokeWidth="1">
            {[1, 2, 3, 4].map((k) => (
              <line key={k} x1={LEFT} y1={y(step * k)} x2={width - RIGHT} y2={y(step * k)} />
            ))}
          </g>
          <line x1={LEFT} y1={BASELINE} x2={width - RIGHT} y2={BASELINE} className="stroke-edge" strokeWidth="1" />
          <g className="fill-ink-2" textAnchor="end">
            {[0, 1, 2, 3, 4].map((k) => (
              <text key={k} x={LEFT - 12} y={y(step * k) + 5}>
                {compactCop(step * k)}
              </text>
            ))}
          </g>

          {/* La línea de referencia va detrás de las barras, como en el diseño. */}
          {reference > 0 && (
            <line
              x1={LEFT}
              y1={y(reference)}
              x2={width - RIGHT}
              y2={y(reference)}
              className="stroke-star"
              strokeWidth="2"
              strokeDasharray="6 4"
              data-reference=""
            />
          )}

          {buckets.map((b, i) => {
            const top = y(b.net);
            const height = BASELINE - top;
            const inside = height >= 28;
            return (
              <g key={b.from}>
                {b.net > 0 && <rect x={center(i) - barWidth / 2} y={top} width={barWidth} height={height} rx="4" className="fill-primary" />}
                <text
                  x={center(i)}
                  y={inside ? top + 22 : top - 8}
                  textAnchor="middle"
                  fontWeight="700"
                  className={inside ? 'fill-on-primary' : 'fill-ink'}
                  data-bar-value={i}
                >
                  {compactCop(b.net)}
                </text>
              </g>
            );
          })}

          <g className="fill-ink" fontWeight="700" textAnchor="middle">
            {buckets.map((b, i) => (
              <text key={b.from} x={center(i)} y="286" data-bar-label="">
                {b.label}
              </text>
            ))}
          </g>
          <line x1="0" y1="304" x2={width - RIGHT} y2="304" className="stroke-line" strokeWidth="1" />
          <g className="fill-ink-2">
            <text x="0" y="332">
              Reservas
            </text>
            <text x="0" y="360">
              Viajeros
            </text>
          </g>
          <g className="fill-ink" textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {buckets.map((b, i) => (
              <text key={`b-${b.from}`} x={center(i)} y="332">
                {b.bookings}
              </text>
            ))}
            {buckets.map((b, i) => (
              <text key={`t-${b.from}`} x={center(i)} y="360">
                {b.travelers}
              </text>
            ))}
          </g>
        </svg>
      </div>
    </Panel>
  );
}
