/**
 * Las reservas de un plan en su página (funciones `compradores_plan`, migración 0028, y `viajeros_reserva`, 0030): el modelo
 * de cada reserva y las cifras del período. Una reserva cuenta en el período por el día en que se HIZO (`created_at`,
 * día de Bogotá), no por el día del viaje; las ventas son las reservas pagadas: confirmadas y completadas.
 */

import { MONTHS } from '@/features/overview/model/dates';
import { bogotaDate } from '@/features/plans/model/plan';
import { methodLabel, methodShares, walletShare, type MethodShare } from '@/features/statistics/model/payment-methods';
import { inRange, presetPeriod, type DateRange } from '@/features/statistics/model/period';
import { proseDate } from '@/shared/lib/format';

/** Valores del enum `booking_status` (contrato con Supabase). */
export type BookingStatus = 'pendiente_pago' | 'confirmada' | 'completada' | 'cancelada';

/** Una reserva del plan, solo con el nombre corto: lo de la persona se pide aparte (`BuyerDetails`). */
export interface PlanBuyer {
  bookingId: string;
  code: string;
  planDateId: string;
  /** yyyy-mm-dd: el día del viaje. */
  date: string;
  /** «Laura V.». */
  shortName: string;
  pax: number;
  amount: number;
  commission: number;
  agencyBalance: number;
  status: BookingStatus;
  /** Valor del enum `payment_method`; null si la reserva no tiene pago. */
  method: string | null;
  /** timestamptz: cuándo se hizo la reserva. */
  createdAt: string;
  /** Hay datos completos que pedir (reservas pagadas). */
  detailsAvailable: boolean;
}

/** Los datos completos de un viajero de una reserva pagada: quien compra o uno de sus acompañantes. Nunca trae la foto. */
export interface Traveler {
  fullName: string;
  /** Valor del enum `document_type`: cc, ce, ti, pasaporte, ppt o rc. Null si no lo ha llenado. */
  documentType: string | null;
  documentNumber: string | null;
  /** yyyy-mm-dd. */
  birthDate: string | null;
  phone: string | null;
  /** Celular del contacto de emergencia. */
  emergencyPhone: string | null;
  /** Solo quien compra tiene correo: el de sus acompañantes no se pide. */
  email: string | null;
}

/** Los viajeros de una reserva pagada: quien compra y, por orden, los acompañantes que registró (pueden faltar en reservas viejas). */
export interface BookingTravelers {
  buyer: Traveler;
  companions: Traveler[];
}

export const isPaid = (buyer: Pick<PlanBuyer, 'status'>) => buyer.status === 'confirmada' || buyer.status === 'completada';

/** Con qué se pagó, para la lista y la tabla: el método, o por qué no hay (sin pagar todavía, cancelada sin cobro). */
export function buyerMethodText(buyer: Pick<PlanBuyer, 'status' | 'method'>): string {
  if (buyer.method !== null) return methodLabel(buyer.method);
  if (isPaid(buyer)) return methodLabel(null);
  return buyer.status === 'pendiente_pago' ? 'Sin pago aún' : 'No registrado';
}

export type InsightsPeriod = 'days30' | 'months3' | 'months6' | 'all';

/** Los períodos de la página, con el texto de su opción; «Desde el inicio» no acota (la base no guarda cuándo se publicó el plan). */
export const INSIGHTS_PERIODS: { value: InsightsPeriod; label: string }[] = [
  { value: 'days30', label: '30 días' },
  { value: 'months3', label: '3 meses' },
  { value: 'months6', label: '6 meses' },
  { value: 'all', label: 'Desde el inicio' },
];

export const DEFAULT_PERIOD: InsightsPeriod = 'months3';

/** Los días del período (como los atajos de Estadísticas); null en «Desde el inicio». */
export function periodRange(period: InsightsPeriod, now = new Date()): DateRange | null {
  if (period === 'all') return null;
  const { from, to } = presetPeriod(period, now);
  return { from, to };
}

/** La línea bajo el selector: qué cuenta el período. */
export function periodText(range: DateRange | null): string {
  return range === null
    ? 'Cuenta todas las reservas del plan, desde la primera.'
    : `Cuenta las reservas hechas del ${proseDate(range.from)} al ${proseDate(range.to)}.`;
}

/** Las reservas hechas dentro del rango (sin rango, todas). */
export function buyersIn(buyers: PlanBuyer[], range: DateRange | null): PlanBuyer[] {
  return range === null ? buyers : buyers.filter((b) => inRange(bogotaDate(new Date(b.createdAt)), range));
}

export interface BuyerFigures {
  gross: number;
  bookings: number;
  travelers: number;
  commission: number;
  balance: number;
}

const sum = (buyers: PlanBuyer[], value: (b: PlanBuyer) => number) => buyers.reduce((total, b) => total + value(b), 0);

export function buyerFigures(buyers: PlanBuyer[]): BuyerFigures {
  const paid = buyers.filter(isPaid);
  return {
    gross: sum(paid, (b) => b.amount),
    bookings: paid.length,
    travelers: sum(paid, (b) => b.pax),
    commission: sum(paid, (b) => b.commission),
    balance: sum(paid, (b) => b.agencyBalance),
  };
}

export interface MonthSales {
  /** yyyy-mm del viaje. */
  key: string;
  /** «Octubre 2026». */
  label: string;
  amount: number;
  bookings: number;
}

/** «2026-10» → «Octubre 2026». */
export function monthLabel(month: string): string {
  const name = MONTHS[Number(month.slice(5, 7)) - 1];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

/** Las ventas pagadas por mes del viaje, del más viejo al más nuevo (solo los meses con ventas). */
export function salesByMonth(buyers: PlanBuyer[]): MonthSales[] {
  const months = new Map<string, MonthSales>();
  for (const b of buyers.filter(isPaid)) {
    const key = b.date.slice(0, 7);
    const month = months.get(key) ?? { key, label: monthLabel(key), amount: 0, bookings: 0 };
    month.amount += b.amount;
    month.bookings += 1;
    months.set(key, month);
  }
  return [...months.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export interface StatusCounts {
  total: number;
  paid: number;
  confirmed: number;
  completed: number;
  pending: number;
  /** Lo que valen las pendientes de pago: dinero sin cobrar. */
  pendingAmount: number;
  cancelled: number;
}

export function statusCounts(buyers: PlanBuyer[]): StatusCounts {
  const pending = buyers.filter((b) => b.status === 'pendiente_pago');
  const confirmed = buyers.filter((b) => b.status === 'confirmada').length;
  const completed = buyers.filter((b) => b.status === 'completada').length;
  return {
    total: buyers.length,
    paid: confirmed + completed,
    confirmed,
    completed,
    pending: pending.length,
    pendingAmount: sum(pending, (b) => b.amount),
    cancelled: buyers.filter((b) => b.status === 'cancelada').length,
  };
}

/** Lo que muestra «Medios de pago»: el método de cada reserva pagada. */
export function paymentMethods(buyers: PlanBuyer[]): { shares: MethodShare[]; paid: number; wallets: number } {
  const paid = buyers.filter(isPaid);
  const shares = methodShares(paid.map((b) => b.method));
  return { shares, paid: paid.length, wallets: walletShare(shares) };
}
