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
  NO_DATA_AFTER_30_DAYS,
  type CheckinWindow,
  type DepartureBooking,
  type DepartureSheet,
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
  { key: 'checkin', title: 'Llegada' },
];

/**
 * Una fila de la tabla: la reserva (quien compra) o uno de sus acompañantes, que va justo debajo como subfila. `last` marca
 * la última fila de la reserva: ahí va la fila de aviso (faltan acompañantes, sin datos).
 */
type Row = { booking: DepartureBooking; last: boolean } & ({ companion: null } | { companion: Traveler; index: number });

const rowsOf = (bookings: DepartureBooking[]): Row[] =>
  bookings.flatMap((booking) => {
    // Un acompañante solo se muestra con datos completos: sin ellos la lista de la base viene vacía.
    const companions = booking.dataAvailable ? booking.companions : [];
    return [
      { booking, companion: null, last: companions.length === 0 } as Row,
      ...companions.map((companion, index) => ({ booking, companion, index, last: index === companions.length - 1 }) as Row),
    ];
  });

const rowKey = (row: Row) => (row.companion ? `${row.booking.bookingId}:${row.index}` : row.booking.bookingId);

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
 * «Lista de viajeros»: una fila por reserva (quien compra) y, justo debajo, sus acompañantes como subfilas. Las reservas sin
 * pagar solo traen el nombre corto y no tienen check-in. Es la vista de pantalla: lo que se imprime es `PrintManifest`.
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
}: {
  sheet: DepartureSheet;
  /** Las reservas que se ven (ya filtradas y buscadas). */
  bookings: DepartureBooking[];
  /** La ventana del check-in: solo con `open` se puede registrar. */
  checkin: CheckinWindow;
  saving: ReadonlySet<string>;
  failures: Readonly<Record<string, string>>;
  /** Id del texto que explica por qué el check-in está deshabilitado. */
  noticeId?: string;
  /** Qué se ve sin filas: nadie reservó, o el filtro y la búsqueda no dejan nada. */
  empty: string;
  onRecord: (bookingId: string, arrived: number | null) => void;
}) {
  const { plan, date } = sheet;
  const tripDate = date.fecha;

  function companionCell(row: Row & { companion: Traveler }, column: Column) {
    const { companion, booking } = row;
    switch (column.key) {
      case 'traveler':
        return (
          <span className="relative block pl-7">
            <i
              aria-hidden="true"
              className="absolute -top-3.5 left-2 h-[26px] w-3 rounded-bl-soft border-b-[1.5px] border-l-[1.5px] border-line-strong max-[820px]:hidden"
            ></i>
            <span className="block font-semibold">{companion.fullName}</span>{' '}
            <small className="block text-note font-normal whitespace-nowrap text-ink-3">Acompañante de {booking.buyer.fullName}</small>
          </span>
        );
      case 'document':
        return <span className="figure whitespace-nowrap">{documentText(companion.documentType, companion.documentNumber)}</span>;
      case 'age':
        return <Age birthDate={companion.birthDate} tripDate={tripDate} />;
      case 'contact':
        return companion.phone ? <span className="figure">{companion.phone}</span> : <Dash />;
      case 'emergency':
        return companion.emergencyPhone ? <span className="figure">{companion.emergencyPhone}</span> : <Dash />;
      case 'checkin':
        return <span className="text-detail text-ink-3">Llega con {booking.buyer.fullName.split(' ')[0]}</span>;
      default:
        return <Dash />;
    }
  }

  function bookingCell(booking: DepartureBooking, column: Column) {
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
      caption={`Viajeros de la salida del ${shortDate(tripDate)} a las ${departureTimeText(plan.hora_salida)}: una fila por reserva, con documento, edad, contacto, estado y check-in.`}
      columns={COLUMNS}
      rows={rowsOf(bookings)}
      rowKey={rowKey}
      cell={(row, column) => (row.companion ? companionCell(row, column) : bookingCell(row.booking, column))}
      detail={note}
      empty={<p className="py-6">{empty}</p>}
    />
  );
}
