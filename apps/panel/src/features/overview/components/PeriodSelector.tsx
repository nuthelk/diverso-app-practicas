import { useRef, useState } from 'react';
import Dialog from '@/shared/ui/Dialog';
import Icon from '@/shared/ui/Icon';
import Spinner from '@/shared/ui/Spinner';
import { ICONS } from '@/shared/ui/icons';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import type { DailyActivity } from '../model/calendar';
import { PRESETS, chipText, presetPeriod, type Period } from '../model/period';
import ActivityCalendar from './ActivityCalendar';

/**
 * El filtro de fecha de la cabecera: los atajos (Hoy, Esta semana, Este mes, Próximos 30 días) en una pista segmentada y
 * «Personalizado», que abre el calendario para elegir un día, una semana o un rango. Con un período personalizado ese
 * botón dice cuál es. El calendario es un diálogo (hoja inferior en el celular): el foco entra en él y, al cerrar con
 * Escape o al elegir, vuelve al botón.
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
  /** Se están trayendo las cifras del período elegido: junto al selector gira un indicador de carga. */
  loading: boolean;
  onSelect: (period: Period) => void;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const afterRender = useAfterRender();

  const custom = !PRESETS.some((p) => p.kind === period.kind);
  const text = chipText(period, today);

  /** Cierra el calendario y devuelve el foco al botón (el navegador no siempre se lo da al hacer clic: Safari). */
  function close() {
    setOpen(false);
    afterRender(() => button.current?.focus());
  }

  function select(p: Period) {
    close();
    onSelect(p);
  }

  return (
    <>
      <div className="flex max-w-full items-center gap-2" data-period="">
        <div role="group" aria-label="Filtrar por fecha" className="seg">
          {PRESETS.map((p) => (
            <button key={p.kind} type="button" aria-pressed={period.kind === p.kind} onClick={() => onSelect(presetPeriod(p.kind, today))}>
              {p.text}
            </button>
          ))}
          <button
            type="button"
            ref={button}
            aria-pressed={custom}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={custom ? `Personalizado: ${text}` : undefined}
            onClick={() => setOpen(true)}
          >
            <Icon path={ICONS.calendar} className="size-3.5" />
            {custom ? text : 'Personalizado'}
          </button>
        </div>
        {loading && <Spinner className="size-4 motion-reduce:animate-none" />}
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
