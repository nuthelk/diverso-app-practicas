import { supabase } from '@/shared/api/supabase';
import { bogotaDate } from '@/features/plans/model/plan';
import { agencyReviews } from '@/features/reviews/api/reviews.api';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { BookingCancellation, CancellationOrigin, Refund, RefundOrigin, RefundStatus } from '../model/cancellations';

/**
 * Lo que Estadísticas lee además de las ventas, los planes y las reseñas: el origen de las cancelaciones y los
 * reembolsos. Todo es lectura que la agencia ya tenía con RLS (`bookings_select_interested` y
 * `refunds_select_interested`, vía `is_plan_agency_booking_owner`): no hizo falta ninguna migración.
 */

/** Los ids van en la URL (`in.(…)`): de a 100 la consulta no se acerca al límite de largo de una URL. */
const CHUNK = 100;

/** El servidor topa cada página de `resenas_agencia` en 50. */
const REVIEWS_PAGE = 50;

/** Tope de páginas de reseñas (2.500): una agencia no llega ahí, pero un bucle no debe poder ser infinito. */
const MAX_REVIEW_PAGES = 50;

interface BookingOriginRow {
  id: string;
  cancelacion_origen: CancellationOrigin | null;
}

interface RefundRow {
  id: string;
  booking_id: string;
  monto: number | string;
  porcentaje: number;
  estado: RefundStatus;
  origen: RefundOrigin;
  simulado: boolean;
  created_at: string;
}

/** Columnas de `refunds` que la agencia puede leer (pedir `*` falla: `raw` no se concede, 0003). */
const REFUND_COLUMNS = 'id, booking_id, monto, porcentaje, estado, origen, simulado, created_at';

function chunks(ids: string[]): string[][] {
  const list: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) list.push(ids.slice(i, i + CHUNK));
  return list;
}

/** Corre la consulta para cada tanda de ids y junta las filas; el primer error se propaga. */
async function inChunks<T>(ids: string[], query: (chunk: string[]) => PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  const results = await Promise.all(
    chunks(ids).map(async (chunk) => {
      const { data, error } = await query(chunk);
      if (error) throw error;
      return (data ?? []) as T[];
    }),
  );
  return results.flat();
}

/** Quién canceló cada una de esas reservas (`bookings.cancelacion_origen`). */
export async function cancellationOrigins(bookingIds: string[]): Promise<BookingCancellation[]> {
  const rows = await inChunks<BookingOriginRow>(bookingIds, (chunk) =>
    supabase.from('bookings').select('id, cancelacion_origen').in('id', chunk),
  );
  return rows.map((r) => ({ bookingId: r.id, origin: r.cancelacion_origen }));
}

/** Los reembolsos de esas reservas (de cualquier origen: el modelo decide cuáles cuentan). */
export async function bookingRefunds(bookingIds: string[]): Promise<Refund[]> {
  const rows = await inChunks<RefundRow>(bookingIds, (chunk) => supabase.from('refunds').select(REFUND_COLUMNS).in('booking_id', chunk));
  return rows.map((r) => ({
    id: r.id,
    bookingId: r.booking_id,
    amount: Number(r.monto),
    percent: r.porcentaje,
    status: r.estado,
    origin: r.origen,
    simulated: r.simulado,
    createdAt: r.created_at,
  }));
}

/**
 * Las reseñas de la agencia escritas desde [from] (día de Bogotá) hasta hoy. `resenas_agencia` no filtra por fecha:
 * se piden páginas (la más nueva primero) hasta pasar ese día y se descartan las más viejas.
 */
export async function reviewsSince(from: string): Promise<AgencyReview[]> {
  const list: AgencyReview[] = [];
  for (let page = 0; page < MAX_REVIEW_PAGES; page++) {
    const rows = await agencyReviews({ limit: REVIEWS_PAGE, offset: page * REVIEWS_PAGE });
    list.push(...rows);
    const last = rows.at(-1);
    if (rows.length < REVIEWS_PAGE || !last || bogotaDate(new Date(last.created_at)) < from) break;
  }
  return list.filter((r) => bogotaDate(new Date(r.created_at)) >= from);
}
