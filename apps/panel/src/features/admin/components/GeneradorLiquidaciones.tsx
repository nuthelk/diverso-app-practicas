import type { Dispatch, SetStateAction } from 'react';
import Card from '@/shared/ui/Card';
import Field from '@/shared/ui/Field';
import { proseDate } from '@/shared/lib/format';
import { weekRange, weekEnded } from '@/features/settlements/model/settlements';

export default function GeneradorLiquidaciones({
  semana,
  setSemana,
  generando,
  ongenerarsemana,
  onanticipos,
}: {
  /** La semana la guarda el padre: el valor y su setter. */
  semana: string;
  setSemana: Dispatch<SetStateAction<string>>;
  generando: boolean;
  ongenerarsemana: () => void;
  onanticipos: () => void;
}) {
  const rango = semana ? weekRange(semana) : null;
  const semanaLista = !!semana && weekEnded(semana);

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
          control={(atributos) => (
            <input {...atributos} type="date" className="campo" value={semana} onChange={(e) => setSemana(e.target.value)} />
          )}
        />
        <button className="btn btn-primario" disabled={generando || !semanaLista} onClick={ongenerarsemana}>
          {generando ? 'Generando…' : 'Generar liquidaciones de la semana'}
        </button>
        <button className="btn btn-secundario" disabled={generando} onClick={onanticipos}>
          Generar anticipos ahora
        </button>
      </div>
      {rango && (
        <p className="mt-3 text-detalle text-tinta-2">
          Semana del lunes {proseDate(rango.start)} al domingo {proseDate(rango.end)}.{' '}
          {!semanaLista && <span className="font-bold text-prueba-ink">Aún no termina: solo se liquidan semanas completas.</span>}
        </p>
      )}
    </Card>
  );
}
