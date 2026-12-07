import { longDate } from '@/shared/lib/format';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { generatedText, type DepartureSheet } from '../model/departure';

/** El encabezado de la hoja impresa (solo se ve al imprimir): agencia y RNT, plan, fecha, punto de encuentro y cuándo se generó. */
export default function PrintHeader({ sheet, now }: { sheet: DepartureSheet; now: Date }) {
  const { plan, date } = sheet;
  return (
    <section data-testid="print-header" className="mb-4 hidden border-b border-edge pb-3 print:block">
      {plan.agencies && (
        <p className="text-lead font-bold">
          {plan.agencies.nombre} <span className="font-normal">· RNT {plan.agencies.numero_rnt}</span>
        </p>
      )}
      <p className="text-section font-bold">{plan.titulo}</p>
      <p className="figure">
        {longDate(date.fecha)} · {departureTimeText(plan.hora_salida)}
      </p>
      {plan.punto_encuentro && <p>Punto de encuentro: {plan.punto_encuentro}</p>}
      <p className="text-detail">{generatedText(now)}</p>
    </section>
  );
}
