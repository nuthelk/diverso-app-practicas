/**
 * Las líneas de tendencia de las cinco cifras clave: un punto por tramo del gráfico de ingresos (los mismos meses o
 * semanas), calculadas en el cliente con lo que ya se lee. Ocupación y calificación solo ponen punto en los tramos que
 * tienen dato (con salidas vigentes o con reseñas escritas en ese tramo), para que un tramo vacío no baje la línea a cero.
 */

import type { Plan } from '@/features/plans/model/plan';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import { totalOccupancy } from './occupancy';
import { ratingSummary, reviewsIn } from './ratings';
import type { RevenueBucket } from './revenue';

export interface FigureTrends {
  net: number[];
  bookings: number[];
  travelers: number[];
  occupancy: number[];
  rating: number[];
}

const present = (values: (number | null)[]) => values.filter((v): v is number => v !== null);

export function figureTrends(buckets: RevenueBucket[], plans: Plan[], reviews: AgencyReview[]): FigureTrends {
  return {
    net: buckets.map((b) => b.net),
    bookings: buckets.map((b) => b.bookings),
    travelers: buckets.map((b) => b.travelers),
    occupancy: present(buckets.map((b) => totalOccupancy(plans, b).rate)),
    rating: present(buckets.map((b) => ratingSummary(reviewsIn(reviews, b)).average)),
  };
}
