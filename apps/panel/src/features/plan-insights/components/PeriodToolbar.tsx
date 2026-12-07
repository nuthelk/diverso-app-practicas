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
    <div className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1 basis-[280px]">
        <h2 id={headingId} className="text-section">
          Resumen de ventas
        </h2>
        <p className="mt-1 text-detail text-ink-2">{periodText(range)} Aplica a las cifras, las gráficas y los compradores.</p>
      </div>
      <div className="w-full sm:w-auto">
        <span id={labelId} className="section-label mb-1.5 block">
          Período
        </span>
        <div className="sm:min-w-[460px]">
          <SegmentedControl
            options={INSIGHTS_PERIODS}
            value={period}
            onChange={(next) => onChange(next as InsightsPeriod)}
            labelledBy={labelId}
          />
        </div>
      </div>
    </div>
  );
}
