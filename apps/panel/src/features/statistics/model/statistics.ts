/**
 * Todo lo que muestra Estadísticas, calculado de los datos del período y del anterior del mismo largo (lo que trae
 * `useStatistics`). Las definiciones de cada cifra están en su módulo: `sales-figures`, `revenue`, `occupancy`,
 * `payment-methods`, `cancellations` y `ratings`.
 */

import type { Agency } from '@/features/agencies/model/agency';
import { bogotaDate, type Plan } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { SaleRow } from '@/features/sales/model/sales';
import { decimal1, plural } from '@/shared/lib/format';
import { cancellationSummary, type BookingCancellation, type CancellationSummary, type Refund } from './cancellations';
import { decimalChange, percentChange, pointsChange, type Change } from './comparison';
import { compactCop, percentText } from './format';
import { cancelledDepartures, occupancyByPlan, totalOccupancy, type Occupancy, type PlanOccupancy } from './occupancy';
import { paymentMethodShares, walletShare, type MethodShare } from './payment-methods';
import { periodSummary, type DateRange, type StatsPeriod } from './period';
import { ratingSummary, reviewsIn, type RatingSummary } from './ratings';
import { averagePerUnit, bucketUnit, currentBucketIndex, revenueBuckets, type BucketUnit, type RevenueBucket } from './revenue';
import { salesFigures, type SalesFigures } from './sales-figures';
import { figureTrends, type FigureTrends } from './trends';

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

export type FigureKey = 'net' | 'bookings' | 'travelers' | 'occupancy' | 'rating';

/**
 * Una cifra clave: valor, cambio frente al período anterior (en todas, subir es bueno), la aclaración que va bajo el
 * cambio (lo de antes y, si ayuda, de dónde sale) y su línea de tendencia (un punto por tramo del gráfico).
 */
export interface KeyFigure {
  key: FigureKey;
  label: string;
  value: string;
  change: Change;
  sub: string;
  series: number[];
}

export interface StatisticsView {
  summary: string;
  /** No hay ventas, salidas ni reseñas en ninguno de los dos períodos. */
  empty: boolean;
  figures: KeyFigure[];
  revenue: {
    unit: BucketUnit;
    buckets: RevenueBucket[];
    /** Índice del tramo que contiene hoy (el que sigue en curso); null si hoy cae fuera del período. */
    current: number | null;
    total: number;
    reference: number;
    previousTotal: number;
  };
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

function keyFigures(
  current: SalesFigures,
  previous: SalesFigures,
  occupancy: Occupancy,
  previousOccupancy: Occupancy,
  ratings: RatingSummary,
  previousRatings: RatingSummary,
  trends: FigureTrends,
): KeyFigure[] {
  return [
    {
      key: 'net',
      label: 'Ingresos netos',
      value: compactCop(current.net),
      change: percentChange(current.net, previous.net),
      sub: `antes ${compactCop(previous.net)}`,
      series: trends.net,
    },
    {
      key: 'bookings',
      label: 'Reservas pagadas',
      value: whole.format(current.bookings),
      change: percentChange(current.bookings, previous.bookings),
      sub: `antes ${whole.format(previous.bookings)}`,
      series: trends.bookings,
    },
    {
      key: 'travelers',
      label: 'Viajeros',
      value: whole.format(current.travelers),
      change: percentChange(current.travelers, previous.travelers),
      sub: `antes ${whole.format(previous.travelers)}`,
      series: trends.travelers,
    },
    {
      key: 'occupancy',
      label: 'Ocupación promedio',
      value: occupancy.rate === null ? '—' : percentText(occupancy.rate),
      change: pointsChange(occupancy.rate, previousOccupancy.rate),
      sub: [
        previousOccupancy.rate === null ? 'sin salidas antes' : `antes ${percentText(previousOccupancy.rate)}`,
        occupancy.offered > 0 && `${whole.format(occupancy.taken)} de ${whole.format(occupancy.offered)} cupos`,
      ]
        .filter(Boolean)
        .join(' · '),
      series: trends.occupancy,
    },
    {
      key: 'rating',
      label: 'Calificación promedio',
      value: ratings.average === null ? '—' : decimal1(ratings.average),
      change: decimalChange(ratings.average, previousRatings.average),
      sub: [
        previousRatings.average === null ? 'sin reseñas antes' : `antes ${decimal1(previousRatings.average)}`,
        ratings.count > 0 && `${ratings.count} ${plural(ratings.count, 'reseña', 'reseñas')}`,
      ]
        .filter(Boolean)
        .join(' · '),
      series: trends.rating,
    },
  ];
}

/** Todo lo que muestra la página; [today] decide qué tramo del gráfico sigue en curso. */
export function statisticsView(data: StatisticsData, today = new Date()): StatisticsView {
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
  const buckets = revenueBuckets(data.sales, period);

  return {
    summary: periodSummary(data.agency?.nombre ?? 'Tu agencia', period, previous),
    empty:
      data.sales.length === 0 &&
      data.previousSales.length === 0 &&
      occupancy.departures === 0 &&
      previousOccupancy.departures === 0 &&
      data.reviews.length === 0,
    figures: keyFigures(current, before, occupancy, previousOccupancy, ratings, previousRatings, figureTrends(buckets, data.plans, data.reviews)),
    revenue: {
      unit,
      buckets,
      current: currentBucketIndex(buckets, bogotaDate(today)),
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
