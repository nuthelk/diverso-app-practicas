import { vi } from 'vitest';
import type { Agency } from '@/features/agencies/model/agency';
import type { Plan, PlanDate } from '@/features/plans/model/plan';
import type {
  AffectedTraveler,
  CancellationPreview,
  CancellationResult,
} from '@/features/plans/model/departure-cancellation';
import type { BookingTravelers, PlanBuyer, Traveler } from '@/features/plan-insights/model/buyers';
import type { Attendance, DepartureBooking, DepartureSheet } from '@/features/departures/model/departure';
import type { SaleRow } from '@/features/sales/model/sales';
import type { PayoutAccountSummary, Settlement, SettlementItem } from '@/features/settlements/model/settlements';

/** Texto visible normalizado (espacios, saltos de línea y NBSP → un espacio). */
export function text(el: Element | null): string {
  return (el?.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').trim();
}

export function agency(partial: Partial<Agency> = {}): Agency {
  return {
    id: 'ag-1',
    nombre: 'Aventuras Antioquia',
    numero_rnt: '123456',
    matricula_camara_comercio: '987654',
    ciudad: 'Medellín',
    telefono: '3001234567',
    email: 'hola@aventuras.co',
    whatsapp: '3001234567',
    descripcion: '',
    comision_pct: 12,
    estado_verificacion: 'verificado',
    rnt_vigente_hasta: '2027-03-31',
    verificado_at: null,
    motivo_rechazo: null,
    ...partial,
  };
}

export function planDate(partial: Partial<PlanDate> & Pick<PlanDate, 'fecha'>): PlanDate {
  return {
    id: `fecha-${partial.fecha}`,
    plan_id: 'plan',
    cupo_total: 10,
    cupo_disponible: 10,
    cancelada_at: null,
    motivo_cancelacion: null,
    ...partial,
  };
}

/** Un viajero de la vista previa: Ana M., 2 personas, pagó 400.000 (confirmada, sin reembolso todavía). */
export function affectedTraveler(partial: Partial<AffectedTraveler> = {}): AffectedTraveler {
  return {
    code: 'DV-AAAA1111',
    shortName: 'Ana M.',
    pax: 2,
    status: 'confirmada',
    amountPaid: 400000,
    refundStatus: null,
    ...partial,
  };
}

/** Vista previa de una salida futura con una reserva pagada (Ana M.) y una sin pagar (Luis P.), sin anticipo. */
export function cancellationPreview(partial: Partial<CancellationPreview> = {}): CancellationPreview {
  return {
    planDateId: 'f-1',
    date: '2099-01-10',
    departureTime: '06:00',
    departed: false,
    cancelled: false,
    cancelledAt: null,
    reason: null,
    travelers: [
      affectedTraveler(),
      affectedTraveler({ code: 'DV-BBBB2222', shortName: 'Luis P.', pax: 1, status: 'pendiente_pago', amountPaid: 0 }),
    ],
    people: 3,
    refundTotal: 400000,
    advanceDelivered: 0,
    ...partial,
  };
}

/** Respuesta de `salidas-cancelar` la primera vez: 2 reservas (3 personas), un reembolso aprobado. */
export function cancellationResult(partial: Partial<CancellationResult> = {}): CancellationResult {
  return {
    planDateId: 'f-1',
    alreadyCancelled: false,
    reason: 'El río está crecido y no es seguro.',
    bookings: 2,
    people: 3,
    refundTotal: 400000,
    refunds: { approved: 1, pending: 0, rejected: 0 },
    refundDetails: [{ refundId: 'rf-1', bookingCode: 'DV-AAAA1111', amount: 400000, status: 'aprobado' }],
    ...partial,
  };
}

export function plan(title: string, dates: PlanDate[]): Plan {
  return {
    id: title,
    agency_id: 'ag-1',
    titulo: title,
    destino: 'Antioquia',
    categoria: 'aventura',
    resumen: '',
    descripcion: '',
    duracion_texto: '1 día',
    punto_encuentro: '',
    punto_encuentro_lat: null,
    punto_encuentro_lng: null,
    precio_cop: 100000,
    incluye: [],
    incluye_transporte: true,
    incluye_comida: false,
    incluye_hospedaje: false,
    itinerario: [],
    politica_cancelacion: '',
    politica_notas: '',
    horas_cancelacion_gratuita: 48,
    horas_reembolso_parcial: null,
    porcentaje_reembolso_parcial: null,
    hora_salida: '06:00:00',
    fotos: [],
    estado: 'publicado',
    rating_promedio: 4.5,
    reviews_count: 3,
    agencies: null,
    plan_dates: dates,
  };
}

export function sale(partial: Partial<SaleRow> & Pick<SaleRow, 'booking_id'>): SaleRow {
  return {
    codigo: `DV-${partial.booking_id}`,
    plan_titulo: 'Guatapé',
    fecha: '2026-10-30',
    pax: 2,
    monto_total: 100000,
    comision: 12000,
    saldo_agencia: 88000,
    booking_estado: 'confirmada',
    pago_estado: 'aprobado',
    referencia: null,
    ...partial,
  };
}

/** Una reserva de `compradores_plan`: Laura V., 2 personas, pagó con tarjeta (confirmada, con datos disponibles). */
export function planBuyer(partial: Partial<PlanBuyer> & Pick<PlanBuyer, 'bookingId'>): PlanBuyer {
  const status = partial.status ?? 'confirmada';
  return {
    code: `DV-${partial.bookingId}`,
    planDateId: 'fecha-2026-10-30',
    date: '2026-10-30',
    shortName: 'Laura V.',
    pax: 2,
    amount: 100000,
    commission: 12000,
    agencyBalance: 88000,
    status,
    method: 'tarjeta',
    createdAt: '2026-10-10T15:00:00Z',
    detailsAvailable: status === 'confirmada' || status === 'completada',
    ...partial,
  };
}

/** Un viajero de `viajeros_reserva`: por defecto Laura Vélez Restrepo, quien compra. */
export function traveler(partial: Partial<Traveler> = {}): Traveler {
  return {
    fullName: 'Laura Vélez Restrepo',
    documentType: 'cc',
    documentNumber: '1037654321',
    birthDate: '1996-03-14',
    phone: '300 482 1177',
    emergencyPhone: '3115550101',
    email: 'laura.velez@gmail.com',
    ...partial,
  };
}

/** Los viajeros de la reserva de Laura (2 personas), como los arma `viajeros_reserva`: ella y un acompañante adulto. */
export function bookingTravelers(partial: Partial<BookingTravelers> = {}): BookingTravelers {
  return {
    buyer: traveler(),
    companions: [
      traveler({
        fullName: 'Sebastián Vélez Ríos',
        documentNumber: '1020304050',
        birthDate: '1994-07-02',
        phone: '3201112233',
        emergencyPhone: '3115550101',
        email: null,
      }),
    ],
    ...partial,
  };
}

/** Cuándo quedó registrada la llegada de un cupo de `departureBooking`: las 6:48 a. m. de Bogotá del día de la salida. */
export const CHECKIN_TIME = '2026-10-25T11:48:00Z';

/** Lo que se puede decir de una reserva de la lista: sus campos y, en lugar de los cupos, quiénes la acompañan y la llegada de cada persona. */
type DepartureBookingParts = Partial<Omit<DepartureBooking, 'seats'>> &
  Pick<DepartureBooking, 'bookingId'> & {
    /** Los acompañantes registrados, por orden; los cupos que falten hasta `pax` quedan sin datos (reserva vieja). */
    companions?: Traveler[];
    /** La llegada de cada cupo, por orden (0 es quien compra); los que no se digan quedan sin registrar. */
    attendance?: Attendance[];
  };

/**
 * Una reserva pagada de la lista de viajeros: Laura V., 2 personas (ella y un acompañante adulto), sin check-in registrado.
 * Arma un cupo por persona, como la base: quien compra, sus acompañantes y los cupos sin datos. `arrived` sale de
 * `attendance` con la regla de la base (cuántos llegaron, o null si nadie está registrado), salvo que se dé.
 */
export function departureBooking(partial: DepartureBookingParts): DepartureBooking {
  const { companions, attendance = [], ...fields } = partial;
  const pax = fields.pax ?? 2;
  const buyer = fields.buyer ?? traveler();
  const dataAvailable = fields.dataAvailable ?? true;
  const registered = companions ?? bookingTravelers().companions.slice(0, pax - 1);
  const people = [buyer, ...registered, ...Array<null>(Math.max(0, pax - 1 - registered.length)).fill(null)];
  const seats = dataAvailable
    ? people.map((person, order) => {
        const mark = attendance[order] ?? null;
        return { order, traveler: person, attendance: mark, attendanceAt: mark === null ? null : CHECKIN_TIME };
      })
    : [];
  return {
    code: `DIV-${fields.bookingId}`,
    status: 'confirmada',
    pax,
    arrived: seats.some((seat) => seat.attendance !== null) ? seats.filter((seat) => seat.attendance).length : null,
    dataAvailable,
    buyer,
    seats,
    ...fields,
  };
}

/** Una reserva sin pagar de la lista de viajeros: Valentina R., 2 personas, solo con el nombre corto y sin cupos. */
export function pendingDepartureBooking(partial: DepartureBookingParts): DepartureBooking {
  return departureBooking({
    status: 'pendiente_pago',
    dataAvailable: false,
    buyer: traveler({
      fullName: 'Valentina R.',
      documentType: null,
      documentNumber: null,
      birthDate: null,
      phone: null,
      emergencyPhone: null,
      email: null,
    }),
    ...partial,
  });
}

/** Una reserva completada hace más de 30 días: pagada, pero la base ya no comparte sus datos (solo el nombre corto). */
export function expiredDataDepartureBooking(partial: DepartureBookingParts): DepartureBooking {
  return pendingDepartureBooking({ status: 'completada', ...partial });
}

/** La salida de hoy (domingo 25-oct-2026, 9:00 a. m.) de «Comuna 13 + cable tour»: 13 cupos, 9 ocupados, con agencia y punto de encuentro. */
export function departureSheet(partial: { date?: string; bookings?: DepartureBooking[] } = {}): DepartureSheet {
  const date = planDate({ id: 'f-1', plan_id: 'p-1', fecha: partial.date ?? '2026-10-25', cupo_total: 13, cupo_disponible: 4 });
  return {
    plan: {
      ...plan('Comuna 13 + cable tour', [date]),
      id: 'p-1',
      hora_salida: '09:00:00',
      destino: 'Medellín',
      categoria: 'urbano',
      duracion_texto: '5 horas',
      punto_encuentro: 'Estación San Javier, salida 2 (Metro línea J)',
      agencies: agency({ nombre: 'Aventuras Antioquia', numero_rnt: '123456' }),
    },
    date,
    bookings: partial.bookings ?? [],
  };
}

export function settlement(partial: Partial<Settlement> = {}): Settlement {
  return {
    id: 'liq-1',
    agency_id: 'ag-1',
    tipo: 'semanal',
    periodo_inicio: '2026-02-02',
    periodo_fin: '2026-02-08',
    monto_bruto: 400000,
    comision: 48000,
    monto_neto: 352000,
    anticipos_descontados: 79200,
    monto_a_pagar: 272800,
    estado: 'pendiente',
    compensada_en: null,
    referencia_prueba: null,
    ejecutada_at: null,
    created_at: '2026-02-09T11:00:00Z',
    ...partial,
  };
}

export function settlementItem(partial: Partial<SettlementItem> = {}): SettlementItem {
  return {
    id: 'it-1',
    liquidacion_id: 'liq-1',
    booking_id: 'bk-1',
    tipo: 'servicio',
    monto_bruto: 100000,
    comision: 12000,
    monto_neto: 88000,
    bookings: { codigo: 'DV-AAAA', pax: 2, plan_dates: { fecha: '2026-02-04', plans: { titulo: 'Guatapé' } } },
    ...partial,
  };
}

export function payoutAccountSummary(partial: Partial<PayoutAccountSummary> = {}): PayoutAccountSummary {
  return {
    agency_id: 'ag-1',
    banco: 'Bancolombia',
    tipo_cuenta: 'ahorros',
    ultimos4: '4321',
    titular: 'EcoAndes SAS',
    updated_at: '2026-02-01T10:00:00Z',
    ...partial,
  };
}

/** Hoy fijo para los tests que dependen de la fecha: domingo 25-oct-2026, 12:00 locales. */
export const TODAY = new Date(2026, 9, 25, 12, 0, 0);

/** El tsconfig del panel no trae los tipos de Node: solo se usa `process.env.TZ`. */
declare const process: { env: Record<string, string | undefined> };

/**
 * Ejecuta `fn` con el reloj del navegador en otra zona horaria (restaura la anterior al terminar):
 * las reglas de Bogotá (UTC−5 fijo) no deben cambiar con la zona de quien abre el panel.
 */
export function inTimeZone<T>(zone: string, fn: () => T): T {
  // Se restaura la zona resuelta, no el valor de TZ: borrar la variable no devuelve la zona del sistema.
  const previous = Intl.DateTimeFormat().resolvedOptions().timeZone;
  process.env.TZ = zone;
  try {
    return fn();
  } finally {
    process.env.TZ = previous;
  }
}

/**
 * Simula el tamaño de pantalla (`matchMedia`): con `celular` verdadero coincide el `max-width` y las pantallas con
 * lista de tarjetas la dibujan en lugar de la tabla. Quien la use llama `vi.unstubAllGlobals()` al terminar.
 */
export function mockScreen(mobile: boolean): void {
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: mobile,
    media,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

/** Domingo 25-oct-2026, 12:00 en Bogotá (17:00 UTC): el HOY de los tests que dependen de la zona de Bogotá. */
export const TODAY_BOGOTA = new Date(Date.UTC(2026, 9, 25, 17, 0, 0));
