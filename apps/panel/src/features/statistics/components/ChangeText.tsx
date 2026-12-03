import Icon from '@/shared/ui/Icon';
import type { Change, Trend } from '../model/comparison';

const ARROWS: Partial<Record<Trend, string>> = {
  up: 'M12 19V5M5 12l7-7 7 7',
  down: 'M12 5v14M5 12l7 7 7-7',
};

/** Lo que dice el lector de pantalla antes del cambio (la flecha es decorativa). */
const SPOKEN: Partial<Record<Trend, string>> = { up: 'Subió', down: 'Bajó' };

/**
 * El cambio frente al período anterior: flecha, texto con signo («+12 %») y lo de antes («antes $39,1 M»). El color
 * dice si es bueno (helecho) o malo (heliconia) según [goodWhen]; nunca va solo: el signo y la palabra lo dicen.
 */
export default function ChangeText({
  change,
  before,
  goodWhen = 'up',
  className = '',
}: {
  change: Change;
  before: string;
  /** Hacia dónde es bueno que vaya: sube para los ingresos, baja para las cancelaciones. */
  goodWhen?: 'up' | 'down';
  className?: string;
}) {
  const moved = change.trend === 'up' || change.trend === 'down';
  const tone = !moved ? 'text-ink-2' : change.trend === goodWhen ? 'text-fern' : 'text-heliconia';
  const arrow = ARROWS[change.trend];
  return (
    <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-detail text-ink-2 ${className}`} data-change="">
      <span className={`inline-flex items-center gap-1 font-bold ${tone}`}>
        {arrow && <Icon path={arrow} className="size-3.5" />}
        {SPOKEN[change.trend] && <span className="sr-only">{SPOKEN[change.trend]} </span>}
        {change.trend === 'none' ? (
          <>
            <span aria-hidden="true">—</span> <span className="sr-only">Sin comparación</span>
          </>
        ) : (
          change.text
        )}
      </span>{' '}
      <span>{before}</span>
    </span>
  );
}
