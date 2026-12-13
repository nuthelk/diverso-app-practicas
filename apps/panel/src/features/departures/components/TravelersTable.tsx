import Avatar from '@/shared/ui/Avatar';
import DataTable, { type Column } from '@/shared/ui/DataTable';
import StatusPill from '@/shared/ui/StatusPill';
import { plural, shortDate } from '@/shared/lib/format';
import { departureTimeText } from '@/features/plan-insights/model/departures';
import { documentText } from '@/features/plan-insights/model/buyer-details';
import { isPaid } from '@/features/plan-insights/model/buyers';
import {
  ageAtDeparture,
  ageText,
  canMarkAll,
  checkinNotice,
  missingCompanions,
  NO_DATA_AFTER_30_DAYS,
  seatKey,
  seatName,
  type Attendance,
  type CheckinWindow,
  type DepartureBooking,
  type DepartureSeat,
  type DepartureSheet,
} from '../model/departure';
import AttendanceControl from './AttendanceControl';

const COLUMNS: Column[] = [
  { key: 'traveler', title: 'Viajero', primary: true },
  { key: 'pax', title: 'Personas', num: true },
  { key: 'document', title: 'Documento' },
  { key: 'age', title: 'Edad' },
  { key: 'contact', title: 'Contacto' },
  { key: 'emergency', title: 'Emergencia' },
  { key: 'status', title: 'Estado' },
  { key: 'checkin', title: 'Llegada' },
];

/**
 * Una fila de la tabla: una persona. La de quien compra lleva los datos de la reserva y, justo debajo, van sus
 * acompañantes como subfilas (con datos o, si el cupo no tiene a nadie registrado, sin ellos). `seat` es null en la única
 * fila de una reserva sin datos (sin pagar, o pagada hace más de 30 días): ahí no hay cupos ni check-in. `last` marca la
 * última fila de la reserva: ahí va la fila de aviso (faltan acompañantes, sin datos).
 */
interface Row {
  booking: DepartureBooking;
  seat: DepartureSeat | null;
  last: boolean;
}

const rowsOf = (bookings: DepartureBooking[]): Row[] =>
  bookings.flatMap((booking): Row[] =>
    booking.seats.length > 0
      ? booking.seats.map((seat, index) => ({ booking, seat, last: index === booking.seats.length - 1 }))
      : [{ booking, seat: null, last: true }],
  );

const rowKey = ({ booking, seat }: Row) => seatKey(booking.bookingId, seat?.order ?? 0);

const Missing = ({ text = 'No registrado' }: { text?: string }) => <span className="text-ink-3">{text}</span>;

/** Sin dato por la regla de la base o porque el viajero no lo llenó: «—» a la vista y «Sin dato» para el lector de pantalla. */
const Dash = () => (
  <>
    <span className="text-ink-3" aria-hidden="true">
      —
    </span>
    <span className="sr-only">Sin dato</span>
  </>
);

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

/**
 * «Lista de viajeros»: una fila por persona, con su propio check-in: quien compra (con los datos de la reserva) y, justo
 * debajo, sus acompañantes como subfilas. Las reservas sin pagar solo traen el nombre corto y no tienen check-in. Es la
 * vista de pantalla: lo que se imprime es `PrintManifest`.
 */
export default function TravelersTable({
  sheet,
  bookings,
  checkin,
  saving,
  failures,
  noticeId,
  empty,
  onRecord,
  onRecordAll,
}: {
  sheet: DepartureSheet;
  /** Las reservas que se ven (ya filtradas y buscadas). */
  bookings: DepartureBooking[];
  /** La ventana del check-in: solo con `open` se puede registrar. */
  checkin: CheckinWindow;
  /** Las claves (`seatKey`) de los cupos que se están guardando y de los que fallaron, con su motivo. */
  saving: ReadonlySet<string>;
  failures: Readonly<Record<string, string>>;
  /** Id del texto que explica por qué el check-in está deshabilitado. */
  noticeId?: string;
  /** Qué se ve sin filas: nadie reservó, o el filtro y la búsqueda no dejan nada. */
  empty: string;
  onRecord: (bookingId: string, order: number, attendance: Attendance) => void;
  /** «Marcar todos»: todas las personas de la reserva llegaron. */
  onRecordAll: (bookingId: string) => void;
}) {
  const { plan, date } = sheet;
  const tripDate = date.fecha;

  /** El check-in de una persona; en la fila de quien compra, mientras aplique, también «Marcar todos». */
  function attendanceControl(booking: DepartureBooking, seat: DepartureSeat) {
    const key = seatKey(booking.bookingId, seat.order);
    return (
      <AttendanceControl
        name={seatName(booking, seat)}
        mark={seat}
        enabled={checkin === 'open'}
        busy={saving.has(key)}
        error={failures[key]}
        describedBy={checkin === 'open' ? undefined : noticeId}
        onChange={(attendance) => onRecord(booking.bookingId, seat.order, attendance)}
        markAll={
          seat.order === 0 && canMarkAll(booking)
            ? { busy: booking.seats.some((other) => saving.has(seatKey(booking.bookingId, other.order))), run: () => onRecordAll(booking.bookingId) }
            : undefined
        }
      />
    );
  }

  function companionCell(booking: DepartureBooking, seat: DepartureSeat, column: Column) {
    const companion = seat.traveler;
    switch (column.key) {
      case 'traveler':
        return (
          <span className="relative block pl-7">
            <i
              aria-hidden="true"
              className="absolute -top-3.5 left-2 h-[26px] w-3 rounded-bl-soft border-b-[1.5px] border-l-[1.5px] border-line-strong max-[820px]:hidden"
            ></i>
            <span className={`block font-semibold ${companion ? '' : 'text-ink-2'}`}>{companion ? companion.fullName : `Acompañante ${seat.order}`}</span>{' '}
            <small className="block text-note font-normal whitespace-nowrap text-ink-3">
              {companion ? '' : 'Sin datos · '}Acompañante de {booking.buyer.fullName}
            </small>
          </span>
        );
      case 'document':
        return companion ? <span className="figure whitespace-nowrap">{documentText(companion.documentType, companion.documentNumber)}</span> : <Dash />;
      case 'age':
        return companion ? <Age birthDate={companion.birthDate} tripDate={tripDate} /> : <Dash />;
      case 'contact':
        return companion?.phone ? <span className="figure">{companion.phone}</span> : <Dash />;
      case 'emergency':
        return companion?.emergencyPhone ? <span className="figure">{companion.emergencyPhone}</span> : <Dash />;
      case 'checkin':
        return attendanceControl(booking, seat);
      default:
        return <Dash />;
    }
  }

  function bookingCell(booking: DepartureBooking, seat: DepartureSeat | null, column: Column) {
    const { buyer } = booking;
    const hasData = booking.dataAvailable;
    switch (column.key) {
      case 'traveler':
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden="true">
              <Avatar initials={buyer.fullName} size={30} tone="auto" />
            </span>
            <span>
              <span className="block leading-snug font-semibold">{buyer.fullName}</span>{' '}
              <span className="figure block text-note font-normal text-ink-3">{booking.code}</span>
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
            {buyer.email && <span className="block text-note font-normal text-ink-3">{buyer.email}</span>}
          </span>
        ) : (
          <Missing text="—" />
        );
      case 'emergency':
        return hasData ? buyer.emergencyPhone ? <span className="figure">{buyer.emergencyPhone}</span> : <Missing /> : <Missing text="—" />;
      case 'status':
        return <StatusPill status={booking.status} />;
      case 'checkin':
        return seat ? (
          attendanceControl(booking, seat)
        ) : (
          <span className="text-detail text-ink-2">
            {/* Pagada sin datos (más de 30 días): la ventana ya cerró y ese es el motivo que importa. */}
            {isPaid(booking) ? (checkinNotice(checkin) ?? NO_DATA_AFTER_30_DAYS) : 'Sin check-in hasta que pague'}
          </span>
        );
      default:
        return null;
    }
  }

  /** Lo que se explica bajo la última fila de una reserva: por qué faltan datos o cuántos acompañantes faltan. */
  function note({ booking, last }: Row) {
    if (!last) return null;
    if (!booking.dataAvailable) {
      if (isPaid(booking)) return <p className="text-ink-2">{NO_DATA_AFTER_30_DAYS}</p>;
      return (
        <p className="text-ink-2">
          <b className="text-ink">Sin datos hasta que pague.</b> No está en la lista del seguro.
        </p>
      );
    }
    const missing = missingCompanions(booking);
    return (
      missing > 0 && (
        <p className="text-ink-2">
          Faltan los datos de {missing} {plural(missing, 'acompañante', 'acompañantes')}
        </p>
      )
    );
  }

  return (
    <DataTable<Row>
      caption={`Viajeros de la salida del ${shortDate(tripDate)} a las ${departureTimeText(plan.hora_salida)}: una fila por persona, agrupadas por reserva, con documento, edad, contacto, estado y check-in.`}
      columns={COLUMNS}
      rows={rowsOf(bookings)}
      rowKey={rowKey}
      cell={({ booking, seat }, column) => (seat && seat.order > 0 ? companionCell(booking, seat, column) : bookingCell(booking, seat, column))}
      detail={note}
      empty={<p className="py-6">{empty}</p>}
    />
  );
}
