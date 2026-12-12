import { useId } from 'react';
import SegmentedControl from '@/shared/ui/SegmentedControl';
import type { DateRange } from '@/features/statistics/model/period';
import { INSIGHTS_PERIODS, periodText, type InsightsPeriod } from '../model/buyers';

/** El título del resumen, la línea que explica qué cuenta el período y el selector de período. */
export default function PeriodToolbar({
  headingId,
  period,
  range,
  onChange,
}: {
  /** El id del título «Resumen de ventas»: la franja de cifras se nombra con él. */
  headingId: string;
  period: InsightsPeriod;
  range: DateRange | null;
  onChange: (next: InsightsPeriod) => void;
}) {
  const labelId = useId();
  return (
    <div className="mt-6 mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <div className="min-w-0 flex-1 basis-[280px]">
        <h2 id={headingId} className="font-sans text-body font-semibold">
          Resumen de ventas
        </h2>{' '}
        <p className="text-detail text-ink-3">{periodText(range)} Aplica a las cifras, las gráficas y los compradores.</p>
      </div>
      <div>
        <span id={labelId} className="sr-only">
          Período
        </span>
        <SegmentedControl
          options={INSIGHTS_PERIODS}
          value={period}
          onChange={(next) => onChange(next as InsightsPeriod)}
          labelledBy={labelId}
          size="sm"
        />
      </div>
    </div>
  );
}
