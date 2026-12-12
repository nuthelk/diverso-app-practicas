import Icon from './Icon';
import { ICONS } from './icons';
import Sparkline from './Sparkline';

const TONE_TEXT = { neutral: '', accent: 'text-primary', warning: 'text-warn', ok: 'text-ok' } as const;
const DELTA_TEXT = { up: 'text-ok', down: 'text-bad' } as const;

/** «$ 1.200.000» → el signo de pesos aparte, para dibujarlo más pequeño y apagado; cualquier otro valor se queda entero. */
function splitCurrency(value: string): { prefix: string; amount: string } | null {
  const match = /^(-\s)?\$\s(.+)$/.exec(value);
  return match ? { prefix: match[1] ?? '', amount: match[2] } : null;
}

/**
 * Una cifra con su etiqueta (va dentro de un `<dl>`, suelta o en una `MetricsStrip`). La tinta indica de qué lado de la
 * plata está; `sub` aclara el alcance de la cifra y `primary` la destaca sobre el bloque oscuro.
 * `delta` es el cambio frente al período anterior («18 %») con su `direction` (sube en verde, baja en rojo; el sentido
 * también se dice con palabras para el lector de pantalla) y `trend` la serie que dibuja la línea de tendencia.
 */
export default function Metric({
  label,
  value,
  sub,
  tone = 'neutral',
  primary = false,
  delta,
  direction = 'up',
  trend,
  className = '',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'accent' | 'warning' | 'ok';
  primary?: boolean;
  delta?: string;
  direction?: 'up' | 'down';
  trend?: number[];
  className?: string;
}) {
  const currency = splitCurrency(value);

  return (
    <div className={`card flex flex-col px-3.5 py-3 sm:px-4.5 sm:py-4 ${primary ? 'hero border-hero-line bg-hero text-on-hero' : ''} ${className}`}>
      <dt className={`text-detail ${primary ? 'text-on-hero-2' : 'text-ink-2'}`}>{label}</dt>{' '}
      <dd className="mt-1 flex flex-1 flex-col">
        <span
          className={`figure block text-section [overflow-wrap:anywhere] sm:text-figure-lg ${primary ? '' : TONE_TEXT[tone]}`}
        >
          {currency ? (
            <>
              {currency.prefix}
              <span className={`text-lead font-normal ${primary ? 'text-on-hero-2' : 'text-ink-3'}`}>$</span> {currency.amount}
            </>
          ) : (
            value
          )}
        </span>{' '}
        {(delta || sub) && (
          <span className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-note ${primary ? 'text-on-hero-2' : 'text-ink-3'}`}>
            {delta && (
              <b className={`inline-flex items-center gap-0.5 font-semibold ${primary ? 'text-on-hero' : DELTA_TEXT[direction]}`}>
                <Icon path={direction === 'up' ? ICONS['trend-up'] : ICONS['trend-down']} className="size-3.5" />
                <span className="sr-only">{direction === 'up' ? 'Subió' : 'Bajó'} </span>
                {delta}
              </b>
            )}
            {delta && sub ? ' ' : null}
            {sub}
          </span>
        )}{' '}
        {trend && (
          <Sparkline values={trend} className={`mt-auto h-7.5 pt-2 max-sm:hidden ${primary ? 'text-on-hero' : 'text-ink'}`} />
        )}
      </dd>
    </div>
  );
}
