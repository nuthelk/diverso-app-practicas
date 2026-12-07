import Avatar from '@/shared/ui/Avatar';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import { plural, shortDate } from '@/shared/lib/format';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { documentText } from '@/features/plan-insights/model/buyer-details';
import { isPaid, type Traveler } from '@/features/plan-insights/model/buyers';
import {
  ageAtDeparture,
  ageText,
  checkinNotice,
  missingCompanions,
  type CheckinWindow,
  type DepartureSheet,
  type DepartureBooking,
} from '../model/departure';
import CheckinStepper from './CheckinStepper';

const COLUMNS: Column[] = [
  { key: 'traveler', title: 'Viajero', primary: true },
  { key: 'pax', title: 'Personas', num: true },
  { key: 'document', title: 'Documento' },
  { key: 'age', title: 'Edad' },
  { key: 'contact', title: 'Contacto' },
  { key: 'emergency', title: 'Emergencia' },
  { key: 'status', title: 'Estado' },
];

/** La pantalla cierra con el check-in; la hoja impresa, con las dos columnas vacías para completar a mano. */
const SCREEN_COLUMNS: Column[] = [...COLUMNS, { key: 'checkin', title: 'Llegada' }];
const PRINT_COLUMNS: Column[] = [...COLUMNS, { key: 'arrived', title: 'Llegó' }, { key: 'signature', title: 'Firma' }];

/** Una reserva pagada deja de compartir sus datos 30 días después del viaje (0028 y 0030). */
const NO_DATA_AFTER_30_DAYS = 'Datos no disponibles: se comparten hasta 30 días después del viaje.';

const Missing = ({ text = 'No registrado' }: { text?: string }) => <span className="text-ink-3">{text}</span>;

/** «30 años» y, si aún no cumple 18 el día de la salida, la marca «Menor de edad». */
function Age({ birthDate, tripDate }: { birthDate: string | null; tripDate: string }) {
  const age = ageAtDeparture(birthDate, tripDate);
  if (!age) return <Missing text="No registrada" />;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="figure">{ageText(age.years)}</span>
      {age.minor && <span className="pill pill-warning">Menor de edad</span>}
    </span>
  );
}

/** Los acompañantes de una reserva, uno por línea, con lo mismo que las columnas de la tabla. */
function Companion({ traveler, tripDate }: { traveler: Traveler; tripDate: string }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-5 gap-y-0.5">
      <span>
        <b>{traveler.fullName}</b> <span className="text-ink-2">Acompañante</span>
      </span>
      <span className="figure">{documentText(traveler.documentType, traveler.documentNumber)}</span>
      <Age birthDate={traveler.birthDate} tripDate={tripDate} />
      {traveler.phone && <span className="figure">{traveler.phone}</span>}
      {traveler.emergencyPhone && <span className="text-ink-2">Emergencia: {traveler.emergencyPhone}</span>}
    </li>
  );
}

/**
 * «Lista de viajeros»: una fila por reserva (quien compra) y, justo debajo, sus acompañantes. Las reservas sin pagar
 * solo traen el nombre corto y no tienen check-in. Con `printing`, la columna «Llegada» se cambia por «Llegó» y «Firma».
 */
export default function TravelersTable({
  sheet,
  checkin,
  printing,
  saving,
  failures,
  noticeId,
  onRecord,
}: {
  sheet: DepartureSheet;
  /** La ventana del check-in: solo con `open` se puede registrar. */
  checkin: CheckinWindow;
  printing: boolean;
  saving: ReadonlySet<string>;
  failures: Readonly<Record<string, string>>;
  /** Id del texto que explica por qué el check-in está deshabilitado. */
  noticeId?: string;
  onRecord: (bookingId: string, arrived: number | null) => void;
}) {
  const { plan, date, bookings } = sheet;
  const tripDate = date.fecha;

  function cell(booking: DepartureBooking, column: Column) {
    const { buyer } = booking;
    const hasData = booking.dataAvailable;
    switch (column.key) {
      case 'traveler':
        return (
          <span className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="print:hidden">
              <Avatar initials={buyer.fullName} size={32} />
            </span>
            <span>
              <span className="block font-bold leading-snug">{buyer.fullName}</span>
              <span className="figure block text-detail font-normal text-ink-2">{booking.code}</span>
            </span>
          </span>
        );
      case 'pax':
        return booking.pax;
      case 'document':
        return hasData ? <span className="figure whitespace-nowrap">{documentText(buyer.documentType, buyer.documentNumber)}</span> : <Missing text="—" />;
      case 'age':
        return hasData ? <Age birthDate={buyer.birthDate} tripDate={tripDate} /> : <Missing text="—" />;
      case 'contact':
        return hasData ? (
          <span>
            {buyer.phone ? <span className="figure block">{buyer.phone}</span> : <Missing />}
            {buyer.email && <span className="block text-detail font-normal text-ink-2">{buyer.email}</span>}
          </span>
        ) : (
          <Missing text="—" />
        );
      case 'emergency':
        return hasData ? buyer.emergencyPhone ? <span className="figure">{buyer.emergencyPhone}</span> : <Missing /> : <Missing text="—" />;
      case 'status':
        return <StatusPill status={booking.status} />;
      case 'checkin':
        return hasData ? (
          <CheckinStepper
            booking={booking}
            enabled={checkin === 'open'}
            busy={saving.has(booking.bookingId)}
            error={failures[booking.bookingId]}
            describedBy={checkin === 'open' ? undefined : noticeId}
            onChange={(arrived) => onRecord(booking.bookingId, arrived)}
          />
        ) : (
          <span className="text-detail text-ink-2">
            {/* Pagada sin datos (más de 30 días): la ventana ya cerró y ese es el motivo que importa. */}
            {isPaid(booking) ? (checkinNotice(checkin) ?? NO_DATA_AFTER_30_DAYS) : 'Sin check-in hasta que pague'}
          </span>
        );
      case 'arrived':
        return <span className="block h-9 min-w-20" />;
      default:
        return <span className="block h-9 min-w-40" />;
    }
  }

  function detail(booking: DepartureBooking) {
    if (!booking.dataAvailable) {
      if (isPaid(booking)) return <p className="text-ink-2">{NO_DATA_AFTER_30_DAYS}</p>;
      return (
        <p className="text-ink-2">
          <b className="text-ink">Sin datos hasta que pague.</b> No está en la lista del seguro.
        </p>
      );
    }
    const missing = missingCompanions(booking);
    if (booking.companions.length === 0 && missing === 0) return null;
    return (
      <div className="grid gap-1">
        {booking.companions.length > 0 && (
          <ul aria-label={`Acompañantes de ${booking.buyer.fullName}`} className="grid gap-1.5">
            {booking.companions.map((companion, i) => (
              <Companion key={i} traveler={companion} tripDate={tripDate} />
            ))}
          </ul>
        )}
        {missing > 0 && (
          <p className="text-ink-2">
            Faltan los datos de {missing} {plural(missing, 'acompañante', 'acompañantes')}
          </p>
        )}
      </div>
    );
  }

  return (
    <DataTable
      caption={`Viajeros de la salida del ${shortDate(tripDate)} a las ${departureTimeText(plan.hora_salida)}: una fila por reserva, con documento, edad, contacto, estado y check-in.`}
      columns={printing ? PRINT_COLUMNS : SCREEN_COLUMNS}
      rows={bookings}
      rowKey={(booking) => booking.bookingId}
      cell={cell}
      detail={detail}
      empty={<p className="py-6">Todavía nadie reserva esta salida.</p>}
    />
  );
}
