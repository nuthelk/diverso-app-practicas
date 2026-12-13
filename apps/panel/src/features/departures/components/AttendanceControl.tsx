import Icon from '@/shared/ui/Icon';
import ErrorAlert from '@/shared/ui/ErrorAlert';
import { ICONS } from '@/shared/ui/icons';
import { clockText, type Attendance, type SeatMark } from '../model/departure';

/** Los botones se deshabilitan con `aria-disabled` (y no con `disabled`) para no perder el foco ni esconderle al lector de pantalla el motivo. */
const DISABLED = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-45';

/**
 * El check-in de UNA persona (quien compra, un acompañante o un cupo sin datos): «Marcar llegada» la registra con la hora,
 * «Llegó 6:48 a. m.» lo dice y «Deshacer» vuelve a «sin registrar». «No se presentó» queda pulsado (`aria-pressed`) y se
 * quita con «Deshacer» o pulsándolo de nuevo. El botón principal es el mismo elemento mientras cambia de «Marcar llegada» a
 * «Deshacer», así el foco no se pierde. `name` es la persona, para los nombres accesibles; `enabled`, la ventana del
 * check-in; `busy`, un cambio guardándose; `describedBy`, el texto que explica por qué no se puede registrar. `markAll`
 * (solo en la fila de quien compra, mientras aplique) suma «Marcar todos» para toda la reserva; espera (`busy`) mientras
 * se guarda la llegada de cualquiera de sus personas.
 */
export default function AttendanceControl({
  name,
  mark,
  enabled,
  busy,
  error,
  describedBy,
  onChange,
  markAll,
}: {
  name: string;
  mark: SeatMark;
  enabled: boolean;
  busy: boolean;
  error?: string;
  describedBy?: string;
  onChange: (attendance: Attendance) => void;
  markAll?: { busy: boolean; run: () => void };
}) {
  const { attendance, attendanceAt } = mark;
  const blocked = !enabled || busy;
  const recorded = attendance !== null;
  const allBlocked = !enabled || !!markAll?.busy;
  // Un clic en un botón deshabilitado no hace nada, pero el botón sigue en el orden del teclado.
  const act = (next: Attendance) => () => {
    if (!blocked) onChange(next);
  };

  return (
    <div role="group" aria-label={`Llegada de ${name}`} aria-describedby={describedBy} className="grid justify-items-start gap-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {attendance === true && (
          <span aria-live="polite" className="inline-flex items-center gap-1 text-detail font-semibold whitespace-nowrap text-ok">
            <Icon path={ICONS['check-circle']} className="size-4" />
            {`Llegó${attendanceAt ? ` ${clockText(attendanceAt)}` : ''}`}
          </span>
        )}
        <button
          type="button"
          className={recorded ? `btn btn-text btn-sm ${DISABLED}` : `btn btn-secondary btn-sm ${DISABLED}`}
          aria-label={recorded ? `Deshacer el registro de ${name}` : `Marcar la llegada de ${name}`}
          aria-disabled={blocked}
          onClick={act(recorded ? null : true)}
        >
          {recorded ? 'Deshacer' : 'Marcar llegada'}
        </button>
        {attendance !== true && (
          <button
            type="button"
            className={`btn btn-text btn-sm ${attendance === false ? 'font-semibold text-ink' : ''} ${DISABLED}`}
            aria-pressed={attendance === false}
            aria-label={`No se presentó: ${name}`}
            aria-disabled={blocked}
            onClick={act(attendance === false ? null : false)}
          >
            No se presentó
          </button>
        )}
      </div>
      {markAll && (
        <button
          type="button"
          className={`btn btn-text btn-sm ${DISABLED}`}
          aria-label={`Marcar todos los viajeros de la reserva de ${name}`}
          aria-disabled={allBlocked}
          onClick={() => {
            if (!allBlocked) markAll.run();
          }}
        >
          Marcar todos
        </button>
      )}
      {error && <ErrorAlert className="text-detail">{error}</ErrorAlert>}
    </div>
  );
}
