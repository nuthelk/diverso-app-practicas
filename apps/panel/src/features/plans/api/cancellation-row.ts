/**
 * Salida cancelada: el paso de lo que devuelven `vista_previa_cancelar_salida` (RPC) y `salidas-cancelar` (Edge
 * Function), con las claves en español de la base, al modelo del panel. Único lugar donde viven esos nombres.
 */

import { shortTime } from '../model/policy';
import type { CancellationPreview, CancellationResult, RefundStatus } from '../model/departure-cancellation';

/** `vista_previa_cancelar_salida(p_plan_date_id)` (0021). */
export interface PreviewRow {
  plan_date_id: string;
  fecha: string;
  /** time de Postgres: «06:00:00». */
  hora_salida: string;
  ya_partio: boolean;
  cancelada: boolean;
  cancelada_at: string | null;
  motivo: string | null;
  viajeros: {
    codigo: string;
    nombre_corto: string;
    pax: number;
    estado: string;
    monto_pagado: number | string;
    reembolso_estado: RefundStatus | null;
  }[];
  personas: number;
  total_reembolso: number | string;
  anticipo_entregado: number | string;
}

/** Cuerpo 200 de `salidas-cancelar` (T2, L4). */
export interface CancellationBody {
  plan_date_id: string;
  ya_cancelada: boolean;
  motivo: string;
  reservas: number;
  personas: number;
  total_reembolso: number | string;
  reembolsos: { aprobados: number; pendientes: number; rechazados: number };
  detalle_reembolsos: { refund_id: string; booking_codigo: string; monto: number | string; estado: RefundStatus }[];
}

/** Los `numeric` de Postgres llegan como número en el JSON; si alguno llega como texto, se convierte igual. */
const amount = (v: number | string | null | undefined) => Number(v ?? 0);

export function previewFromRow(row: PreviewRow): CancellationPreview {
  return {
    planDateId: row.plan_date_id,
    date: row.fecha,
    departureTime: shortTime(row.hora_salida),
    departed: row.ya_partio,
    cancelled: row.cancelada,
    cancelledAt: row.cancelada_at,
    reason: row.motivo,
    travelers: (row.viajeros ?? []).map((v) => ({
      code: v.codigo,
      shortName: v.nombre_corto,
      pax: v.pax,
      status: v.estado,
      amountPaid: amount(v.monto_pagado),
      refundStatus: v.reembolso_estado,
    })),
    people: row.personas,
    refundTotal: amount(row.total_reembolso),
    advanceDelivered: amount(row.anticipo_entregado),
  };
}

export function resultFromBody(body: CancellationBody): CancellationResult {
  return {
    planDateId: body.plan_date_id,
    alreadyCancelled: body.ya_cancelada,
    reason: body.motivo,
    bookings: body.reservas,
    people: body.personas,
    refundTotal: amount(body.total_reembolso),
    refunds: {
      approved: body.reembolsos.aprobados,
      pending: body.reembolsos.pendientes,
      rejected: body.reembolsos.rechazados,
    },
    refundDetails: (body.detalle_reembolsos ?? []).map((d) => ({
      refundId: d.refund_id,
      bookingCode: d.booking_codigo,
      amount: amount(d.monto),
      status: d.estado,
    })),
  };
}
