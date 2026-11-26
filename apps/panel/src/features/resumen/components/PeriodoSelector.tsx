import { useRef, useState } from 'react';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import Spinner from '@/shared/ui/Spinner';
import { ICONS } from '@/shared/ui/icons';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import type { ActividadPorDia } from '../model/calendario';
import { esPeriodoInicial, periodoInicial, textoChip, type Periodo } from '../model/periodo';
import CalendarioActividad from './CalendarioActividad';

/**
 * El filtro de fecha de la cabecera: un botón con el ícono de calendario y el período (abre el calendario) y, si hay un
 * filtro, una equis que lo quita. El calendario es un diálogo (hoja inferior en el celular): el foco entra en él y,
 * al cerrar con Escape o al elegir, vuelve al botón.
 */
export default function PeriodoSelector({
  periodo,
  actividad,
  hoy,
  cargando,
  onelegir,
}: {
  periodo: Periodo;
  actividad: ActividadPorDia;
  hoy: Date;
  /** Se están trayendo las cifras del período elegido: el chevron pasa a ser un indicador de carga. */
  cargando: boolean;
  onelegir: (periodo: Periodo) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const trasDibujar = useAfterRender();

  const texto = textoChip(periodo, hoy);
  const conFiltro = !esPeriodoInicial(periodo);

  /** Cierra el calendario y devuelve el foco al botón (el navegador no siempre se lo da al hacer clic: Safari). */
  function cerrar() {
    setAbierto(false);
    trasDibujar(() => boton.current?.focus());
  }

  function elegir(p: Periodo) {
    cerrar();
    onelegir(p);
  }

  function quitar() {
    onelegir(periodoInicial(hoy));
    trasDibujar(() => boton.current?.focus());
  }

  return (
    <>
      <div
        className={`inline-flex max-w-full items-center rounded-pildora border ${
          conFiltro ? 'border-helecho bg-helecho/10' : 'border-contorno bg-superficie'
        }`}
        data-periodo=""
      >
        <button
          type="button"
          ref={boton}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-pildora pr-3.5 pl-4 font-bold hover:bg-niebla-2"
          aria-haspopup="dialog"
          aria-expanded={abierto}
          aria-label={`Filtrar por fecha. Período actual: ${texto}`}
          onClick={() => setAbierto(true)}
        >
          <Icon path={ICONS.calendar} className="size-5" />
          <span className="max-w-56 truncate sm:max-w-none">{texto}</span>
          {cargando ? <Spinner className="size-4 motion-reduce:animate-none" /> : <Icon path={ICONS.chevron} className="size-4" />}
        </button>
        {conFiltro && (
          <button
            type="button"
            className="mr-0.5 grid size-10 shrink-0 place-items-center rounded-full hover:bg-niebla-2"
            aria-label="Quitar el filtro de fecha"
            onClick={quitar}
          >
            <Icon path={ICONS.close} className="size-4" />
          </button>
        )}
      </div>

      <Dialog
        open={abierto}
        title="Filtrar por fecha"
        description="Elige un día, una semana o un rango: se filtran las salidas y las cifras."
        onClose={cerrar}
      >
        <CalendarioActividad periodo={periodo} actividad={actividad} hoy={hoy} onelegir={elegir} />
      </Dialog>
    </>
  );
}
