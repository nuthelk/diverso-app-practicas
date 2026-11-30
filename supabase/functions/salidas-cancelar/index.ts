// salidas-cancelar — la agencia dueña (o el admin) cancela una salida (plan_dates) con un motivo que verán los
// viajeros: «si el plan no sale, te devolvemos tu dinero». La función SQL cancelar_salida (0021) autoriza al usuario
// del JWT, cancela todas las reservas vivas y crea un reembolso del 100 % por cada pago aprobado; aquí solo se piden
// a Wompi (sandbox) los que quedaron «pendiente», de a 3 en paralelo y con un presupuesto de ~60 s. Lo que falla o no
// alcanza sigue «pendiente»: volver a llamar con el mismo plan_date_id lo reanuda («Reintentar reembolsos» del
// panel). Es idempotente: en un reintento no se crean reembolsos y el motivo se ignora (puede omitirse).
// Los reembolsos «pago_tardio» de un pago que Wompi apruebe después los procesan el webhook y pagos-verificar.
//
// POST { plan_date_id, motivo? } → 200 { plan_date_id, ya_cancelada, motivo, reservas, personas, total_reembolso,
//   reembolsos: { aprobados, pendientes, rechazados },
//   detalle_reembolsos: [{ refund_id, booking_codigo, monto, estado:'aprobado'|'pendiente'|'rechazado' }] }
// Errores: 401 NO_AUTENTICADO, 403 NO_AUTORIZADO, 404 FECHA_NO_EXISTE, 400 SOLICITUD_INVALIDA | MOTIVO_INVALIDO,
//   409 FECHA_YA_SALIO, 503 SOLO_MODO_PRUEBA.
import { ApiError, exigirPost, json, leerJson, manejar, UUID } from "../_shared/http.ts";
import { contexto } from "../_shared/runtime.ts";
import { rpc, usuarioDesdeJwt } from "../_shared/db.ts";
import { procesarReembolso } from "../_shared/pagos.ts";
import { countRefundsByStatus, type RefundLine, settleRefunds } from "../_shared/refund-batch.ts";

const REFUND_CONCURRENCY = 3;
const REFUND_BUDGET_MS = 60_000;

Deno.serve(manejar(async (req) => {
  exigirPost(req);
  const { env, wompi } = contexto();
  const caller = await usuarioDesdeJwt(env, req);

  const body = await leerJson(req);
  const planDateId = body.plan_date_id;
  if (typeof planDateId !== "string" || !UUID.test(planDateId)) throw new ApiError(400, "SOLICITUD_INVALIDA");
  // Sin motivo solo vale en un reintento: la primera vez, cancelar_salida responde MOTIVO_INVALIDO.
  const reason = body.motivo ?? null;
  if (reason !== null && typeof reason !== "string") throw new ApiError(400, "SOLICITUD_INVALIDA");

  // El actor es SIEMPRE el usuario del JWT: nunca se lee del cuerpo.
  const cancellation = await rpc(env, "cancelar_salida", {
    p_plan_date_id: planDateId,
    p_actor_id: caller.id,
    p_motivo: reason,
  });

  const refunds = await settleRefunds(
    cancellation.reembolsos as RefundLine[],
    (refundId) => procesarReembolso(env, wompi, refundId),
    { concurrency: REFUND_CONCURRENCY, budgetMs: REFUND_BUDGET_MS },
  );

  return json(200, {
    plan_date_id: cancellation.plan_date_id,
    ya_cancelada: cancellation.ya_cancelada,
    motivo: cancellation.motivo,
    reservas: cancellation.reservas,
    personas: cancellation.personas,
    total_reembolso: cancellation.total_reembolso,
    reembolsos: countRefundsByStatus(refunds),
    detalle_reembolsos: refunds,
  });
}));
