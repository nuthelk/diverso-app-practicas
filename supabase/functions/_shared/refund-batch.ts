// Reembolsos de una salida cancelada (salidas-cancelar, D-d): se piden de a pocos en paralelo y con un presupuesto
// de tiempo, para que una salida con muchas reservas o un Wompi lento no agoten la Edge Function. Lo que no alcanza
// o falla queda «pendiente» y lo reanuda la siguiente llamada (procesarReembolso es idempotente).
// Sin Deno: se prueba con `node --test supabase/functions/_tests/refund_batch.test.ts`.
import { ApiError } from "./http.ts";

export type RefundStatus = "aprobado" | "pendiente" | "rechazado";

/** Un reembolso de la cancelación, con las claves que devuelve cancelar_salida (contrato de la API). */
export interface RefundLine {
  refund_id: string;
  booking_codigo: string;
  monto: number;
  estado: RefundStatus;
}

export interface SettleOptions {
  concurrency: number;
  budgetMs: number;
  now?: () => number;
}

/**
 * Resuelve con `settle` cada reembolso «pendiente», de a `concurrency` a la vez, y devuelve TODAS las líneas con su
 * estado nuevo (sin mutar la entrada). Un reembolso que lanza queda «pendiente» sin detener a los demás; pasado
 * `budgetMs` no se empieza ninguno más.
 */
export async function settleRefunds(
  lines: RefundLine[],
  settle: (refundId: string) => Promise<RefundStatus>,
  { concurrency, budgetMs, now = Date.now }: SettleOptions,
): Promise<RefundLine[]> {
  const deadline = now() + budgetMs;
  const settled = lines.map((line) => ({ ...line }));
  const queue = settled.filter((line) => line.estado === "pendiente");

  const worker = async (): Promise<void> => {
    for (let line = queue.shift(); line; line = queue.shift()) {
      if (now() >= deadline) return;
      try {
        line.estado = await settle(line.refund_id);
      } catch (e) {
        // Nunca se registra el error completo: podría arrastrar cabeceras con llaves.
        console.error(`reembolso ${line.booking_codigo} queda pendiente: ${e instanceof ApiError ? e.code : "ERROR_INTERNO"}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return settled;
}

/** Lo que el panel muestra: «N reembolsos hechos, M pendientes». */
export function countRefundsByStatus(lines: RefundLine[]): { aprobados: number; pendientes: number; rechazados: number } {
  const count = (status: RefundStatus) => lines.filter((line) => line.estado === status).length;
  return { aprobados: count("aprobado"), pendientes: count("pendiente"), rechazados: count("rechazado") };
}
