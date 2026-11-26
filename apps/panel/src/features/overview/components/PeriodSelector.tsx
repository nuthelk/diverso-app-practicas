import { useRef, useState } from 'react';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import Spinner from '@/shared/ui/Spinner';
import { ICONS } from '@/shared/ui/icons';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import type { DailyActivity } from '../model/calendar';
import { isInitialPeriod, initialPeriod, chipText, type Period } from '../model/period';
import ActivityCalendar from './ActivityCalendar';

/**
 * El filtro de fecha de la cabecera: un botón con el ícono de calendario y el período (abre el calendario) y, si hay un
 * filtro, una equis que lo quita. El calendario es un diálogo (hoja inferior en el celular): el foco entra en él y,
 * al cerrar con Escape o al elegir, vuelve al botón.
 */
export default function PeriodSelector({
  period,
  activity,
  today,
  loading,
  onSelect,
}: {
  period: Period;
  activity: DailyActivity;
  today: Date;
  /** Se están trayendo las cifras del período elegido: el chevron pasa a ser un indicador de carga. */
  loading: boolean;
  onSelect: (period: Period) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const afterRender = useAfterRender();

  const text = chipText(period, today);
  const filtered = !isInitialPeriod(period);

  /** Cierra el calendario y devuelve el foco al botón (el navegador no siempre se lo da al hacer clic: Safari). */
  function close() {
    setOpen(false);
    afterRender(() => button.current?.focus());
  }

  function select(p: Period) {
    close();
    onSelect(p);
  }

  function clear() {
    onSelect(initialPeriod(today));
    afterRender(() => button.current?.focus());
  }

  return (
    <>
      <div
        className={`inline-flex max-w-full items-center rounded-pildora border ${
          filtered ? 'border-helecho bg-helecho/10' : 'border-contorno bg-superficie'
        }`}
        data-periodo=""
      >
        <button
          type="button"
          ref={button}
          className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-pildora pr-3.5 pl-4 font-bold hover:bg-niebla-2"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={`Filtrar por fecha. Período actual: ${text}`}
          onClick={() => setOpen(true)}
        >
          <Icon path={ICONS.calendar} className="size-5" />
          <span className="max-w-56 truncate sm:max-w-none">{text}</span>
          {loading ? <Spinner className="size-4 motion-reduce:animate-none" /> : <Icon path={ICONS.chevron} className="size-4" />}
        </button>
        {filtered && (
          <button
            type="button"
            className="mr-0.5 grid size-10 shrink-0 place-items-center rounded-full hover:bg-niebla-2"
            aria-label="Quitar el filtro de fecha"
            onClick={clear}
          >
            <Icon path={ICONS.close} className="size-4" />
          </button>
        )}
      </div>

      <Dialog
        open={open}
        title="Filtrar por fecha"
        description="Elige un día, una semana o un rango: se filtran las salidas y las cifras."
        onClose={close}
      >
        <ActivityCalendar period={period} activity={activity} today={today} onSelect={select} />
      </Dialog>
    </>
  );
}
