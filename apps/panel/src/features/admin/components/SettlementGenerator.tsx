import type { Dispatch, SetStateAction } from 'react';
import Card from '@/shared/ui/Card';
import Field from '@/shared/ui/Field';
import { proseDate } from '@/shared/lib/format';
import { weekRange, weekEnded } from '@/features/settlements/model/settlements';

export default function SettlementGenerator({
  week,
  setWeek,
  generating,
  onGenerateWeek,
  onAdvances,
}: {
  /** La semana la guarda el padre: el valor y su setter. */
  week: string;
  setWeek: Dispatch<SetStateAction<string>>;
  generating: boolean;
  onGenerateWeek: () => void;
  onAdvances: () => void;
}) {
  const range = week ? weekRange(week) : null;
  const weekReady = !!week && weekEnded(week);

  return (
    <Card
      title="Generar a mano"
      description="Elige cualquier día de la semana que quieras liquidar. Solo se liquidan semanas completas."
      className="mt-6"
    >
      <div className="flex flex-wrap items-end gap-3">
        <Field
          label="Semana a liquidar"
          className="w-full sm:w-56"
          control={(attrs) => (
            <input {...attrs} type="date" className="campo" value={week} onChange={(e) => setWeek(e.target.value)} />
          )}
        />
        <button className="btn btn-primario" disabled={generating || !weekReady} onClick={onGenerateWeek}>
          {generating ? 'Generando…' : 'Generar liquidaciones de la semana'}
        </button>
        <button className="btn btn-secundario" disabled={generating} onClick={onAdvances}>
          Generar anticipos ahora
        </button>
      </div>
      {range && (
        <p className="mt-3 text-detalle text-tinta-2">
          Semana del lunes {proseDate(range.start)} al domingo {proseDate(range.end)}.{' '}
          {!weekReady && <span className="font-bold text-prueba-ink">Aún no termina: solo se liquidan semanas completas.</span>}
        </p>
      )}
    </Card>
  );
}
