import { joinNames } from '@/shared/lib/format';
import { compactCop, spokenCop } from '../model/format';
import type { StatisticsView } from '../model/statistics';
import Panel, { PanelEmpty } from './Panel';

/** Medidas del lienzo (unidades del viewBox; a lo ancho se estira con la tarjeta). */
const LEFT = 88;
const RIGHT = 12;
const TOP = 76;
const BASELINE = 296;
const HEIGHT = 408;
const MIN_WIDTH = 840;
/** Ancho mínimo de cada tramo: las etiquetas de semana («26 oct – 1 nov») piden más que las de mes. */
const MIN_SLOT = { month: 72, week: 112 } as const;
/** El dibujo no se achica a menos de esto (con más tramos, la tarjeta se desplaza de lado). */
const MIN_SCALE = 0.8;

/** La etiqueta de la barra en curso: una caja sobre el gráfico, de este alto y con unos 7,4 unidades por letra. */
const TIP_HEIGHT = 44;
const TIP_CHAR_WIDTH = 7.4;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Pasos «redondos» (× 10ⁿ) del eje: las cuatro rayas caen en cifras fáciles sin dejar media barra vacía arriba. */
const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  return STEPS.find((s) => s * power >= raw - 1e-9)! * power;
}

/**
 * «Ingresos netos por mes» (o por semana): una barra por tramo con su valor escrito, la línea discontinua del promedio
 * del período anterior y, debajo de cada barra, las reservas y los viajeros. La barra del tramo en curso va resaltada
 * y lleva una etiqueta con su valor (hoy no cae en el período: no hay ninguna). SVG hecho a mano con los tokens del
 * tema (claro y oscuro); el nombre accesible dice todos los valores.
 */
export default function NetRevenueChart({ revenue, className = '' }: { revenue: StatisticsView['revenue']; className?: string }) {
  const { unit, buckets, current, total, reference } = revenue;
  const per = unit === 'month' ? 'mes' : 'semana';
  const title = `Ingresos netos por ${per}`;
  const description = `Por ${per} del viaje, después de la comisión de Diverso`;
  const hasSales = buckets.some((b) => b.bookings > 0);

  if (!hasSales) {
    return (
      <Panel title={title} description={description} className={className}>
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
  const live = current === null ? null : buckets[current];
  const liveName = unit === 'month' ? 'El mes' : 'La semana';
  const tipText = live ? `${unit === 'month' ? capitalize(live.spokenLabel) : `Semana ${live.spokenLabel}`} · en curso` : '';
  const tipWidth = Math.max(110, tipText.length * TIP_CHAR_WIDTH + 24);
  // La etiqueta se centra sobre su barra, sin salirse del lienzo.
  const tipX = current === null ? 0 : Math.min(Math.max(center(current) - tipWidth / 2, LEFT), width - RIGHT - tipWidth);

  const label =
    `Gráfico de barras. ${title} de viaje: ${buckets.map((b) => `${b.spokenLabel}, ${spokenCop(b.net)}`).join('; ')}. ` +
    `En total, ${spokenCop(total)}. ` +
    (live ? `${liveName} en curso (${live.spokenLabel}) lleva ${spokenCop(live.net)}. ` : '') +
    (reference > 0 ? `Promedio ${average} del período anterior: ${spokenCop(reference)}. ` : 'Sin ventas en el período anterior. ') +
    `Reservas por ${per}: ${joinNames(buckets.map((b) => String(b.bookings)))}. ` +
    `Viajeros por ${per}: ${joinNames(buckets.map((b) => String(b.travelers)))}.`;

  return (
    <Panel title={title} aside={<p className="text-detail text-ink-3">{description}</p>} className={className}>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-detail text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden="true" className="size-3.5 rounded-[3px] border border-line-strong bg-bar"></span>
          <span>{unit === 'month' ? 'Ingresos netos del mes' : 'Ingresos netos de la semana'}</span>
        </span>
        {live && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="size-3.5 rounded-[3px] bg-bar-hi"></span>
            <span>{unit === 'month' ? 'Mes en curso' : 'Semana en curso'}</span>
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          {reference > 0 && (
            <svg aria-hidden="true" width="28" height="14" viewBox="0 0 28 14">
              <line x1="0" y1="7" x2="28" y2="7" className="stroke-ink-3" strokeWidth="2" strokeDasharray="6 4" />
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
          <g className="stroke-line-strong" strokeWidth="1">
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
              className="stroke-ink-3"
              strokeWidth="2"
              strokeDasharray="6 4"
              data-reference=""
            />
          )}

          {buckets.map((b, i) => {
            const top = y(b.net);
            const height = BASELINE - top;
            const inside = height >= 28;
            const isLive = i === current;
            return (
              <g key={b.from}>
                {b.net > 0 && (
                  <rect x={center(i) - barWidth / 2} y={top} width={barWidth} height={height} rx="5" className={isLive ? 'fill-bar-hi' : 'fill-bar'} />
                )}
                {/* La barra en curso dice su valor en la etiqueta de arriba. */}
                {!isLive && (
                  <text x={center(i)} y={inside ? top + 22 : top - 8} textAnchor="middle" fontWeight="700" className="fill-ink" data-bar-value={i}>
                    {compactCop(b.net)}
                  </text>
                )}
              </g>
            );
          })}

          {live && current !== null && (
            <g>
              <line x1={center(current)} y1={TIP_HEIGHT + 4} x2={center(current)} y2={y(live.net)} className="stroke-edge" strokeWidth="1" />
              <rect x={tipX} y={4} width={tipWidth} height={TIP_HEIGHT} rx="10" className="fill-surface stroke-line-strong" />
              <text x={tipX + 12} y={23} fontWeight="700" className="fill-ink" data-bar-value={current}>
                {compactCop(live.net)}
              </text>
              <text x={tipX + 12} y={39} fontSize="12" className="fill-ink-3">
                {tipText}
              </text>
            </g>
          )}

          <g className="fill-ink" fontWeight="700" textAnchor="middle">
            {buckets.map((b, i) => (
              <text key={b.from} x={center(i)} y={BASELINE + 26} data-bar-label="">
                {b.label}
              </text>
            ))}
          </g>
          <line x1="0" y1={BASELINE + 44} x2={width - RIGHT} y2={BASELINE + 44} className="stroke-line" strokeWidth="1" />
          <g className="fill-ink-2">
            <text x="0" y={BASELINE + 72}>
              Reservas
            </text>
            <text x="0" y={BASELINE + 100}>
              Viajeros
            </text>
          </g>
          <g className="fill-ink" textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {buckets.map((b, i) => (
              <text key={`b-${b.from}`} x={center(i)} y={BASELINE + 72}>
                {b.bookings}
              </text>
            ))}
            {buckets.map((b, i) => (
              <text key={`t-${b.from}`} x={center(i)} y={BASELINE + 100}>
                {b.travelers}
              </text>
            ))}
          </g>
        </svg>
      </div>
    </Panel>
  );
}
