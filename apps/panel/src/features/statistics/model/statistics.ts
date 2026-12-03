/**
 * Todo lo que muestra Estadísticas, calculado de los datos del período y del anterior del mismo largo (lo que trae
 * `useStatistics`). Las definiciones de cada cifra están en su módulo: `sales-figures`, `revenue`, `occupancy`,
 * `payment-methods`, `cancellations` y `ratings`.
 */

import type { Agency } from '@/features/agencies/model/agency';
import type { Plan } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { SaleRow } from '@/features/sales/model/sales';
import { cop, decimal1, plural } from '@/shared/lib/format';
import { cancellationSummary, type BookingCancellation, type CancellationSummary, type Refund } from './cancellations';
import { decimalChange, percentChange, pointsChange, type Change } from './comparison';
import { compactCop, percentText } from './format';
import { cancelledDepartures, occupancyByPlan, totalOccupancy, type Occupancy, type PlanOccupancy } from './occupancy';
import { paymentMethodShares, walletShare, type MethodShare } from './payment-methods';
import { periodSummary, type DateRange, type StatsPeriod } from './period';
import { ratingSummary, reviewsIn, type RatingSummary } from './ratings';
import { averagePerUnit, bucketUnit, revenueBuckets, type BucketUnit, type RevenueBucket } from './revenue';
import { salesFigures, type SalesFigures } from './sales-figures';

/** Lo que se lee para un período: sus ventas y las del anterior, los planes, las cancelaciones y las reseñas. */
export interface StatisticsData {
  agency: Agency | null;
  period: StatsPeriod;
  previous: DateRange;
  /** Filas de `agency_sales` con viaje en el período y en el anterior. */
  sales: SaleRow[];
  previousSales: SaleRow[];
  plans: Plan[];
  /** Origen y reembolsos de las reservas canceladas de los dos períodos. */
  cancellations: BookingCancellation[];
  refunds: Refund[];
  /** Reseñas escritas desde el inicio del período anterior. */
  reviews: AgencyReview[];
}

export type FigureKey = 'net' | 'bookings' | 'travelers' | 'occupancy' | 'ticket';

/** Una cifra clave: valor, cambio frente al período anterior (en todas, subir es bueno), lo de antes y una aclaración. */
export interface KeyFigure {
  key: FigureKey;
  label: string;
  value: string;
  change: Change;
  before: string;
  note: string;
}

export interface StatisticsView {
  summary: string;
  /** No hay ventas, salidas ni reseñas en ninguno de los dos períodos. */
  empty: boolean;
  figures: KeyFigure[];
  revenue: { unit: BucketUnit; buckets: RevenueBucket[]; total: number; reference: number; previousTotal: number };
  occupancy: { plans: PlanOccupancy[]; average: number | null };
  methods: { shares: MethodShare[]; paid: number; wallets: number };
  cancellations: CancellationSummary & {
    previousRate: number | null;
    change: Change;
    cancelledDepartures: { planTitle: string; date: string }[];
  };
  ratings: RatingSummary & { previousAverage: number | null; change: Change };
}

const whole = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const pct = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

function keyFigures(
  current: SalesFigures,
  previous: SalesFigures,
  occupancy: Occupancy,
  previousOccupancy: Occupancy,
  commissionPct: number,
): KeyFigure[] {
  const lead = current.leadDays === null ? null : Math.round(current.leadDays);
  return [
    {
      key: 'net',
      label: 'Ingresos netos',
      value: compactCop(current.net),
      change: percentChange(current.net, previous.net),
      before: `antes ${compactCop(previous.net)}`,
      note: `Ventas ${compactCop(current.gross)} menos ${pct.format(commissionPct)} % de comisión`,
    },
    {
      key: 'bookings',
      label: 'Reservas',
      value: whole.format(current.bookings),
      change: percentChange(current.bookings, previous.bookings),
      before: `antes ${whole.format(previous.bookings)}`,
      note: lead === null ? 'Pagadas y no canceladas' : `Pagadas y no canceladas · anticipación media: ${lead} ${plural(lead, 'día', 'días')}`,
    },
    {
      key: 'travelers',
      label: 'Viajeros',
      value: whole.format(current.travelers),
      change: percentChange(current.travelers, previous.travelers),
      before: `antes ${whole.format(previous.travelers)}`,
      note: current.travelersPerBooking === null ? 'Sin reservas pagadas' : `${decimal1(current.travelersPerBooking)} viajeros por reserva`,
    },
    {
      key: 'occupancy',
      label: 'Ocupación media',
      value: occupancy.rate === null ? '—' : percentText(occupancy.rate),
      change: pointsChange(occupancy.rate, previousOccupancy.rate),
      before: previousOccupancy.rate === null ? 'sin salidas antes' : `antes ${percentText(previousOccupancy.rate)}`,
      note:
        occupancy.offered > 0
          ? `${whole.format(occupancy.taken)} de ${whole.format(occupancy.offered)} cupos en ${occupancy.departures} ${plural(occupancy.departures, 'salida', 'salidas')}`
          : 'Sin salidas en este período',
    },
    {
      key: 'ticket',
      label: 'Ticket promedio',
      value: current.averageTicket === null ? '—' : cop(current.averageTicket),
      change: percentChange(current.averageTicket, previous.averageTicket),
      before: previous.averageTicket === null ? 'sin ventas antes' : `antes ${cop(previous.averageTicket)}`,
      note: 'Lo que paga una reserva en total',
    },
  ];
}

export function statisticsView(data: StatisticsData): StatisticsView {
  const { period, previous } = data;
  const current = salesFigures(data.sales);
  const before = salesFigures(data.previousSales);
  const occupancy = totalOccupancy(data.plans, period);
  const previousOccupancy = totalOccupancy(data.plans, previous);
  const unit = bucketUnit(period);
  const cancellations = cancellationSummary(data.sales, data.cancellations, data.refunds);
  const previousCancellations = cancellationSummary(data.previousSales, data.cancellations, data.refunds);
  const ratings = ratingSummary(reviewsIn(data.reviews, period));
  const previousRatings = ratingSummary(reviewsIn(data.reviews, previous));
  const shares = paymentMethodShares(data.sales);

  return {
    summary: periodSummary(data.agency?.nombre ?? 'Tu agencia', period, previous),
    empty:
      data.sales.length === 0 &&
      data.previousSales.length === 0 &&
      occupancy.departures === 0 &&
      previousOccupancy.departures === 0 &&
      data.reviews.length === 0,
    figures: keyFigures(current, before, occupancy, previousOccupancy, data.agency?.comision_pct ?? 0),
    revenue: {
      unit,
      buckets: revenueBuckets(data.sales, period),
      total: current.net,
      previousTotal: before.net,
      reference: averagePerUnit(before.net, previous, unit),
    },
    occupancy: { plans: occupancyByPlan(data.plans, period), average: occupancy.rate },
    methods: { shares, paid: current.bookings, wallets: walletShare(shares) },
    cancellations: {
      ...cancellations,
      previousRate: previousCancellations.rate,
      change: pointsChange(cancellations.rate, previousCancellations.rate),
      cancelledDepartures: cancelledDepartures(data.plans, period),
    },
    ratings: { ...ratings, previousAverage: previousRatings.average, change: decimalChange(ratings.average, previousRatings.average) },
  };
}
