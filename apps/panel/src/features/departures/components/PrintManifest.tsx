import { useId, type ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { longDate, plural, proseDate, shortDate } from '@/shared/lib/format';
import { documentText } from '@/features/plan-insights/model/buyer-details';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { reservedSeats } from '@/features/plans/model/plan-dates';
import { categoryLabel } from '@/features/plans/model/plan';
import {
  ageAtDeparture,
  ageText,
  departureManifest,
  departureTotals,
  generatedText,
  NO_DATA_AFTER_30_DAYS,
  shortName,
  type DepartureBooking,
  type DepartureSheet,
  type ManifestRow,
} from '../model/departure';

const Dash = () => <span className="text-ink-2">—</span>;

/** Un campo de la cabecera: el nombre en versalitas y su valor, con un detalle opcional debajo. */
function Info({ term, className, detail, children }: { term: string; className?: string; detail?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <dt className="text-[8pt] font-bold tracking-wider text-ink-2 uppercase">{term}</dt>
      <dd className="font-semibold">
        {children}
        {detail && (
          <>
            {' '}
            <small className="block text-[9pt] font-normal text-ink-2">{detail}</small>
          </>
        )}
      </dd>
    </div>
  );
}

/** Una línea para escribir a mano, con lo que va en ella. */
const Fill = ({ label }: { label: string }) => (
  <span className="flex items-end gap-1.5 text-[8pt] text-ink-2">
    <span>{label}</span>
    <span aria-hidden="true" className="h-4 flex-1 border-b border-ink" />
  </span>
);

/** La edad con la que viaja y, si aún no cumple 18 el día de la salida, la marca «Menor de edad». */
function Born({ birthDate, tripDate }: { birthDate: string | null; tripDate: string }) {
  const age = ageAtDeparture(birthDate, tripDate);
  if (!birthDate || !age) return <>No registrada</>;
  return (
    <>
      {proseDate(birthDate)}{' '}
      <span className="block text-ink-2">
        <span>({ageText(age.years)})</span>
        {age.minor && (
          <>
            {' '}
            <b className="text-ink">Menor de edad</b>
          </>
        )}
      </span>
    </>
  );
}

/** Las columnas de la tabla, con su ancho: suman 100 %. */
const COLUMNS = [
  { title: 'N.º', width: 'w-[3%]', className: 'text-center' },
  { title: 'Nombre completo', width: 'w-[15%]' },
  { title: 'Documento', width: 'w-[13%]' },
  { title: 'Fecha de nacimiento (edad)', width: 'w-[12%]' },
  { title: 'Contacto', width: 'w-[16%]' },
  { title: 'Emergencia', width: 'w-[10%]' },
  { title: 'Reserva', width: 'w-[11%]' },
  { title: 'Llegó', width: 'w-[5%]', className: 'text-center' },
  { title: 'Firma', width: 'w-[15%]' },
];

/** Las dos celdas del final de cada renglón: la casilla para marcar la llegada a mano y la firma en blanco. */
const AttendanceCells = () => (
  <>
    <td className="border-l border-line text-center">
      <span role="img" aria-label="Casilla para marcar la llegada" className="inline-block size-4 rounded-[3px] border-[1.5px] border-ink align-middle" />
    </td>
    <td className="border-l border-line" />
  </>
);

/** El renglón de una persona: sus datos, o líneas en blanco si es un acompañante que Diverso no tiene. */
function ManifestRowView({ row, booking, tripDate }: { row: ManifestRow; booking: DepartureBooking; tripDate: string }) {
  const { number, traveler, companion } = row;
  const cell = 'px-2 py-1 align-middle';
  const code = <td className={`${cell} figure whitespace-nowrap ${companion === 0 ? '' : 'font-normal text-ink-2'}`}>{booking.code}</td>;
  const rule = companion === 0 ? 'border-t border-edge' : traveler ? 'border-t border-line' : 'border-t border-dashed border-line';

  if (!traveler) {
    return (
      <tr className={`${rule} h-10 break-inside-avoid`}>
        <td className={`${cell} figure text-center font-normal`}>{number}</td>
        <th scope="row" className={`${cell} text-left font-semibold text-ink-2`}>
          <span>
            Acompañante {companion} de {shortName(booking.buyer.fullName)}
          </span>
          <Fill label="Nombre" />
        </th>
        <td className={cell}>
          <Fill label="Documento" />
        </td>
        <td className={cell}>
          <Fill label="Nacimiento" />
        </td>
        <td className={cell}>
          <Fill label="Teléfono" />
        </td>
        <td className={cell} />
        {code}
        <AttendanceCells />
      </tr>
    );
  }

  return (
    <tr className={`${rule} h-9 break-inside-avoid`}>
      <td className={`${cell} figure text-center font-normal`}>{number}</td>
      <th scope="row" className={`${cell} text-left ${companion === 0 ? 'font-bold' : 'font-semibold'}`}>
        {traveler.fullName}
      </th>
      {booking.dataAvailable ? (
        <>
          <td className={`${cell} figure font-normal whitespace-nowrap`}>{documentText(traveler.documentType, traveler.documentNumber)}</td>
          <td className={`${cell} font-normal`}>
            <Born birthDate={traveler.birthDate} tripDate={tripDate} />
          </td>
          <td className={`${cell} figure font-normal`}>
            {traveler.phone || traveler.email ? (
              <>
                {traveler.phone && <span className="block whitespace-nowrap">{traveler.phone}</span>}
                {traveler.email && <span className="block text-[9pt] text-ink-2 [overflow-wrap:anywhere]">{traveler.email}</span>}
              </>
            ) : (
              <Dash />
            )}
          </td>
          <td className={`${cell} figure font-normal whitespace-nowrap`}>{traveler.emergencyPhone || <Dash />}</td>
        </>
      ) : (
        <td colSpan={4} className={`${cell} font-normal text-ink-2`}>
          {NO_DATA_AFTER_30_DAYS}
        </td>
      )}
      <td className={`${cell} figure font-normal`}>
        <span className="whitespace-nowrap">{booking.code}</span>
        {companion === 0 && (
          <>
            {' '}
            <span className="block text-ink-2">
              {booking.pax} {plural(booking.pax, 'persona', 'personas')}
            </span>
          </>
        )}
      </td>
      <AttendanceCells />
    </tr>
  );
}

/**
 * La hoja que sale al imprimir (o «Guardar como PDF») la lista de una salida: solo se ve al imprimir, en el lugar de la
 * pantalla. Un renglón por persona de las reservas pagadas (con líneas en blanco para los acompañantes que Diverso no
 * tiene), las casillas de llegada y firma para completar a mano, y aparte las reservas por pagar con su nombre corto.
 */
export default function PrintManifest({ sheet, now }: { sheet: DepartureSheet; now: Date }) {
  const { plan, date, bookings } = sheet;
  const titleId = useId();
  const unpaidId = useId();
  const manifest = departureManifest(bookings);
  const { confirmed } = departureTotals(bookings);
  const place = [plan.destino, plan.categoria && categoryLabel(plan.categoria)].filter(Boolean).join(' · ');
  const time = departureTimeText(plan.hora_salida);

  return (
    <section data-testid="print-manifest" aria-labelledby={titleId} className="hidden text-[10pt] leading-snug text-ink print:block">
      <header className="flex items-end justify-between gap-4 border-b-2 border-ink pb-1.5">
        {plan.agencies ? (
          <p className="text-[12pt] leading-tight">
            <b>{plan.agencies.nombre}</b>{' '}
            <span className="block text-[10pt] text-ink-2">RNT {plan.agencies.numero_rnt}</span>
          </p>
        ) : (
          <span />
        )}
        <p className="text-right text-[10pt] text-ink-2">{generatedText(now)}</p>
      </header>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-4">
        <h2 id={titleId} className="text-[14pt] leading-tight font-bold">
          Lista de viajeros
        </h2>
        <p className="text-[10pt] text-ink-2">
          Un renglón por persona.{manifest.blankRows > 0 && ' Las filas en blanco son acompañantes sin datos en Diverso.'}
        </p>
      </div>

      <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 border-b border-line pb-2">
        <Info term="Plan" className="flex-[1.45]" detail={place}>
          {plan.titulo}
        </Info>
        <Info term="Fecha y hora" className="flex-[1.25]" detail={time}>
          {longDate(date.fecha)}
        </Info>
        {plan.punto_encuentro && (
          <Info term="Punto de encuentro" className="flex-[1.7]">
            {plan.punto_encuentro}
          </Info>
        )}
        {plan.duracion_texto && (
          <Info term="Duración" className="flex-[0.6]">
            {plan.duracion_texto}
          </Info>
        )}
        <Info term="Cupos" className="flex-[0.8]" detail={`${reservedSeats(date)} ${plural(reservedSeats(date), 'reservado', 'reservados')}`}>
          {date.cupo_total}
        </Info>
      </dl>

      {manifest.paid.length > 0 && (
        <table className="mt-2 w-full table-fixed border-collapse border-b-[1.5px] border-ink text-left">
          <caption className="sr-only">
            Lista de viajeros de la salida del {shortDate(date.fecha)} a las {time}, con casillas para marcar la llegada y la firma
          </caption>
          <thead>
            <tr>
              {COLUMNS.map(({ title, width, className }) => (
                <th
                  key={title}
                  scope="col"
                  className={`${width} ${className ?? ''} border-y-[1.5px] border-ink bg-sunken px-2 py-1 align-bottom text-[8pt] font-bold tracking-wide text-ink-2 uppercase`}
                >
                  {title}
                </th>
              ))}
            </tr>
          </thead>
          {manifest.paid.map(({ booking, rows }) => (
            <tbody key={booking.bookingId}>
              {rows.map((row) => (
                <ManifestRowView key={row.number} row={row} booking={booking} tripDate={date.fecha} />
              ))}
            </tbody>
          ))}
        </table>
      )}

      {manifest.pending.length > 0 && (
        <section aria-labelledby={unpaidId} className="mt-2.5 break-inside-avoid rounded-[4px_14px_4px_14px] border border-dashed border-edge px-3 py-2">
          <h3 id={unpaidId} className="font-bold">
            Por pagar (no incluidas en el seguro)
          </h3>
          <ul className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-0.5">
            {manifest.pending.map((booking) => (
              <li key={booking.bookingId} className="inline-flex flex-wrap items-center gap-x-3">
                <b>{booking.buyer.fullName}</b>{' '}
                <span>
                  {booking.pax} {plural(booking.pax, 'persona', 'personas')}
                </span>{' '}
                <span className="figure text-ink-2">{booking.code}</span>{' '}
                <span className="pill pill-warning border border-ink">Pendiente de pago</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-ink-2">
            Solo se muestra el nombre corto: los datos completos se habilitan cuando la reserva se paga. Si se paga antes de la salida, genera la planilla de nuevo.
          </p>
        </section>
      )}

      {manifest.paid.length === 0 && manifest.pending.length === 0 && <p className="mt-4">Todavía nadie reserva esta salida.</p>}

      <footer className="mt-3 flex items-center justify-between gap-4 border-t-2 border-ink pt-1.5">
        {manifest.paid.length > 0 ? (
          <p className="font-bold">
            {`${confirmed} ${plural(confirmed, 'viajero', 'viajeros')} · ${manifest.paid.length} ${plural(manifest.paid.length, 'reserva', 'reservas')}`}
          </p>
        ) : (
          <span />
        )}
        <p className="flex items-center gap-2 text-ink-2">
          <Icon path={ICONS.shield} className="size-4 text-primary" />
          Datos compartidos para operar el viaje y el seguro (Ley 1581).
        </p>
      </footer>
    </section>
  );
}
