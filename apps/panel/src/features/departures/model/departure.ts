/**
 * La página de una salida (`lista_viajeros_salida`, migraciones 0031 y 0033): la lista de viajeros por reserva, la llegada
 * de cada persona, las cifras del pie, la ventana del check-in y la edad que cuenta el día de la salida. Todo es puro: la
 * hora la pone quien llama.
 */

import { addDays } from '@/features/overview/model/dates';
import { ageOn, isMinorOn } from '@/features/plan-insights/model/buyer-details';
import { isPaid, type BookingStatus, type PlanBuyer, type Traveler } from '@/features/plan-insights/model/buyers';
import { bogotaDate, type Plan, type PlanDate } from '@/features/plans/model/plan';
import { reservedSeats } from '@/features/plans/model/plan-dates';
import { plural } from '@/shared/lib/format';

/** Lo registrado de la llegada de una persona: null sin registrar, true llegó y false no se presentó. */
export type Attendance = boolean | null;

/** Un cupo de una reserva con datos: quien compra o un acompañante, y lo registrado de su llegada. */
export interface DepartureSeat {
  /** El `orden` de la base: 0 es quien compra; 1..pax−1, sus acompañantes. */
  order: number;
  /** Quién es; null: un cupo pagado sin acompañante registrado (reserva vieja o de una cuenta eliminada). Se marca igual. */
  traveler: Traveler | null;
  attendance: Attendance;
  /** timestamptz: cuándo se registró su llegada; null sin registrar. */
  attendanceAt: string | null;
}

/** Lo que se registra de un cupo: la llegada y su hora. */
export type SeatMark = Pick<DepartureSeat, 'attendance' | 'attendanceAt'>;

/** Una reserva de la salida: quien compra, sus cupos y cuántas de sus personas llegaron. */
export interface DepartureBooking {
  bookingId: string;
  code: string;
  status: BookingStatus;
  pax: number;
  /** Cuántas personas llegaron (el total que mantiene la base): null si nadie está registrado; si no, de 0 a `pax`. */
  arrived: number | null;
  /** Hay datos completos: reserva pagada y, si ya se completó, de hace 30 días o menos. Si no, `buyer` solo trae el nombre corto. */
  dataAvailable: boolean;
  buyer: Traveler;
  /**
   * Con datos, un cupo por persona (son `pax`), por orden: el primero es quien compra (el mismo `buyer`). Sin datos, vacío:
   * la base no dice quién llegó, solo el total (`arrived`).
   */
  seats: DepartureSeat[];
}

/** Todo lo de la página: el plan (con su agencia), la fecha y las reservas de la salida. */
export interface DepartureSheet {
  plan: Plan;
  date: PlanDate;
  bookings: DepartureBooking[];
  /** Lo que pagaron las reservas pagadas de la salida; sin él (no se pudo leer) la cifra «Recaudado» no se muestra. */
  collected?: number;
}

/** Lo que pagaron las reservas pagadas (confirmadas y completadas) de una fecha, de la lectura de las reservas del plan. */
export function collectedOn(buyers: PlanBuyer[], planDateId: string): number {
  return buyers.filter((b) => b.planDateId === planDateId && isPaid(b)).reduce((total, b) => total + b.amount, 0);
}

/** Cuántos días después de la salida se puede seguir registrando la llegada (la misma regla de `registrar_asistencia`). */
export const CHECKIN_DAYS_AFTER = 2;

/** `before`: aún no es el día; `open`: del día de la salida a 2 días después; `closed`: ya pasó. Todo en hora de Bogotá. */
export type CheckinWindow = 'before' | 'open' | 'closed';

export function checkinWindow(tripDate: string, now = new Date()): CheckinWindow {
  const today = bogotaDate(now);
  if (today < tripDate) return 'before';
  return today > addDays(tripDate, CHECKIN_DAYS_AFTER) ? 'closed' : 'open';
}

/** Por qué no se puede registrar la llegada; null si la ventana está abierta. */
export function checkinNotice(window: CheckinWindow): string | null {
  if (window === 'before') return 'El check-in se abre el día de la salida.';
  if (window === 'closed') return `El check-in se cerró: solo se puede registrar hasta ${CHECKIN_DAYS_AFTER} días después de la salida.`;
  return null;
}

/** La edad con la que viaja (la del día de la salida, no la de hoy) y si aún es menor de edad; null sin fecha de nacimiento. */
export function ageAtDeparture(birthDate: string | null, tripDate: string): { years: number; minor: boolean } | null {
  return birthDate ? { years: ageOn(birthDate, tripDate), minor: isMinorOn(birthDate, tripDate) } : null;
}

export const ageText = (years: number) => `${years} ${plural(years, 'año', 'años')}`;

/** «Hoy», «Faltan 5 días» (o «Falta 1 día») y «Ya salió», con el día de calendario de Bogotá. */
export function departureStateText(tripDate: string, now = new Date()): string {
  const [ty, tm, td] = tripDate.split('-').map(Number);
  const [ny, nm, nd] = bogotaDate(now).split('-').map(Number);
  const days = Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(ny, nm - 1, nd)) / 86_400_000);
  if (days === 0) return 'Hoy';
  if (days < 0) return 'Ya salió';
  return days === 1 ? 'Falta 1 día' : `Faltan ${days} días`;
}

/** «9 de 13 · 4 libres»: cupos tomados, cupos de la salida y los que quedan. */
export function occupancyText(date: Pick<PlanDate, 'cupo_total' | 'cupo_disponible'>): string {
  const free = Math.max(0, date.cupo_disponible);
  return `${reservedSeats(date)} de ${date.cupo_total} · ${free} ${plural(free, 'libre', 'libres')}`;
}

/**
 * Cuántos acompañantes de una reserva con datos no están registrados: sus cupos sin persona. Sin datos (sin pagar, o
 * pagada hace más de 30 días) no hay cupos por la regla de la base, no porque falten.
 */
export function missingCompanions(booking: DepartureBooking): number {
  return booking.seats.filter((seat) => !seat.traveler).length;
}

/** Cómo se nombra a la persona de un cupo: su nombre o, sin datos, «Acompañante 2 de <quien compra>». */
export function seatName(booking: DepartureBooking, seat: DepartureSeat): string {
  return seat.traveler?.fullName ?? `Acompañante ${seat.order} de ${booking.buyer.fullName}`;
}

/** La clave de un cupo en toda la salida: para saber cuál se está guardando y cuál falló. */
export const seatKey = (bookingId: string, order: number) => `${bookingId}:${order}`;

/**
 * La reserva con la llegada de un cupo cambiada y su total recalculado con la regla de la base: cuántos cupos llegaron, o
 * null si ninguno está registrado. Un cupo que no es de la reserva no cambia nada.
 */
export function withAttendance(booking: DepartureBooking, order: number, mark: SeatMark): DepartureBooking {
  if (!booking.seats.some((seat) => seat.order === order)) return booking;
  const seats = booking.seats.map((seat) => (seat.order === order ? { ...seat, ...mark } : seat));
  const recorded = seats.some((seat) => seat.attendance !== null);
  return { ...booking, seats, arrived: recorded ? seats.filter((seat) => seat.attendance).length : null };
}

/**
 * «Marcar todos» anota como llegadas a todas las personas de la reserva: se ofrece si son varias, falta alguna por registrar
 * y ninguna quedó como «No se presentó» (a esa la marcaría como llegada).
 */
export function canMarkAll(booking: DepartureBooking): boolean {
  const marks = booking.seats.map((seat) => seat.attendance);
  return marks.length > 1 && marks.includes(null) && !marks.includes(false);
}

/** Una reserva pagada deja de compartir sus datos 30 días después del viaje (0028 y 0030). */
export const NO_DATA_AFTER_30_DAYS = 'Datos no disponibles: se comparten hasta 30 días después del viaje.';

/** «Laura Vélez Restrepo» → «Laura V.»: el nombre corto con el que la base identifica a quien aún no paga. Uno que ya es corto no cambia. */
export function shortName(fullName: string): string {
  const [first = '', second] = fullName.trim().split(/\s+/);
  if (!second) return first;
  return second.endsWith('.') ? `${first} ${second}` : `${first} ${second[0].toUpperCase()}.`;
}

/** Un renglón de la planilla impresa: una persona. */
export interface ManifestRow {
  /** N.º de la planilla: de corrido, por orden de reserva, solo con reservas pagadas. */
  number: number;
  /** Quién es; null: un acompañante que Diverso no tiene registrado, para completar a mano. */
  traveler: Traveler | null;
  /** 0 es quien compra; 1, 2… sus acompañantes, por el orden de su cupo. */
  companion: number;
}

export interface ManifestBooking {
  booking: DepartureBooking;
  rows: ManifestRow[];
}

/** Lo que entra a la planilla impresa: las reservas pagadas a un renglón por persona y, aparte, las que faltan por pagar. */
export interface Manifest {
  paid: ManifestBooking[];
  pending: DepartureBooking[];
  /** Cuántos renglones son de un acompañante sin datos. */
  blankRows: number;
}

/**
 * Arma la planilla: cada reserva pagada con datos son sus cupos (quien compra, los acompañantes registrados y un hueco por
 * cada uno que falta). Una pagada sin datos (más de 30 días) solo tiene el renglón de quien compra, con su nombre corto.
 * Las pendientes no se numeran ni llevan datos.
 */
export function departureManifest(bookings: DepartureBooking[]): Manifest {
  let number = 0;
  const paid = bookings.filter(isPaid).map((booking) => {
    const people = booking.dataAvailable ? booking.seats.map((seat) => ({ traveler: seat.traveler, companion: seat.order })) : [{ traveler: booking.buyer, companion: 0 }];
    return { booking, rows: people.map((person) => ({ number: ++number, ...person })) };
  });
  return {
    paid,
    pending: bookings.filter((b) => b.status === 'pendiente_pago'),
    blankRows: paid.reduce((total, { rows }) => total + rows.filter((row) => !row.traveler).length, 0),
  };
}

export interface DepartureTotals {
  /** Personas de reservas pagadas. */
  confirmed: number;
  /** Personas pagadas que llegaron. */
  arrived: number;
  /** Personas de reservas por pagar. */
  pending: number;
  missingCompanions: number;
  reservations: number;
}

export function departureTotals(bookings: DepartureBooking[]): DepartureTotals {
  const paid = bookings.filter(isPaid);
  return {
    confirmed: paid.reduce((total, b) => total + b.pax, 0),
    arrived: paid.reduce((total, b) => total + (b.arrived ?? 0), 0),
    pending: bookings.filter((b) => b.status === 'pendiente_pago').reduce((total, b) => total + b.pax, 0),
    missingCompanions: paid.reduce((total, b) => total + missingCompanions(b), 0),
    reservations: bookings.length,
  };
}

/** «7 viajeros confirmados · 4 de 7 llegaron · 2 por pagar»; antes del día de la salida no hay llegadas que contar. */
export function totalsText(totals: DepartureTotals, window: CheckinWindow): string {
  const parts = [`${totals.confirmed} ${plural(totals.confirmed, 'viajero confirmado', 'viajeros confirmados')}`];
  if (window !== 'before') parts.push(`${totals.arrived} de ${totals.confirmed} llegaron`);
  parts.push(`${totals.pending} por pagar`);
  return parts.join(' · ');
}

/** Qué reservas ve la lista: todas, las que ya tienen gente llegada o las pagadas a las que aún les falta gente. */
export type ArrivalFilter = 'all' | 'arrived' | 'missing';

/** Cuántas PERSONAS hay en cada filtro: la lista, las que llegaron y las confirmadas que faltan por llegar. */
export function arrivalCounts(bookings: DepartureBooking[]): Record<ArrivalFilter, number> {
  const totals = departureTotals(bookings);
  return {
    all: bookings.reduce((total, b) => total + b.pax, 0),
    arrived: totals.arrived,
    missing: totals.confirmed - totals.arrived,
  };
}

/** Sin mayúsculas ni tildes: «Aristizábal» y «aristizabal» son lo mismo al buscar. */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Lo que se busca de una reserva: el código y el nombre y documento de quien compra y de sus acompañantes registrados. */
const searchable = (booking: DepartureBooking) => {
  const companions = booking.seats.slice(1).flatMap((seat) => seat.traveler ?? []);
  return fold([booking.code, ...[booking.buyer, ...companions].flatMap((t) => [t.fullName, t.documentNumber ?? ''])].join(' '));
};

/**
 * Las reservas que se ven con el filtro y la búsqueda. «Llegaron»: pagadas con alguien llegado; «Faltan»: pagadas con menos
 * llegadas que personas (sin registrar, sin presentarse o parcial). Las pendientes de pago no tienen check-in: solo están en «Todos».
 */
export function visibleBookings(bookings: DepartureBooking[], filter: ArrivalFilter, query: string): DepartureBooking[] {
  const needle = fold(query.trim());
  return bookings.filter((booking) => {
    if (needle && !searchable(booking).includes(needle)) return false;
    if (filter === 'all') return true;
    if (!isPaid(booking)) return false;
    const arrived = booking.arrived ?? 0;
    return filter === 'arrived' ? arrived > 0 : arrived < booking.pax;
  });
}

const dayFmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' });
const clockFmt = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' });

/** «6:48 a. m.» (hora de Bogotá): a qué hora se registró una llegada. */
export const clockText = (iso: string) => clockFmt.format(new Date(iso));

/** «Generada el 7 de diciembre de 2026, 3:45 p. m.» (hora de Bogotá): para el pie de la hoja impresa. */
export const generatedText = (now = new Date()) => `Generada el ${dayFmt.format(now)}, ${clockFmt.format(now)}`;
