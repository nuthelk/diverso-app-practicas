/** Lógica pura de la cola de verificación de agencias (Admin) y de su estado (Resumen). */

import { proseDate } from '@/shared/lib/format';
import { daysUntilExpiry, rntValidity, type Agency } from './agency';

export type AgencyFilter = 'pending' | 'attention' | 'verified' | 'rejected' | 'all';

/** Verificada pero con RNT vencido, por vencer o sin vigencia registrada. */
export function needsAttention(a: Agency, today = new Date()): boolean {
  return a.estado_verificacion === 'verificado' && rntValidity(a, today) !== 'valid';
}

export function agencyCounts(agencies: Agency[], today = new Date()): Record<AgencyFilter, number> {
  return {
    pending: agencies.filter((a) => a.estado_verificacion === 'pendiente').length,
    attention: agencies.filter((a) => needsAttention(a, today)).length,
    verified: agencies.filter((a) => a.estado_verificacion === 'verificado').length,
    rejected: agencies.filter((a) => a.estado_verificacion === 'rechazado').length,
    all: agencies.length,
  };
}

/** Agencias de una cola, filtradas por nombre, RNT o ciudad. */
export function filterAgencies(
  agencies: Agency[],
  filter: AgencyFilter,
  search: string,
  today = new Date(),
): Agency[] {
  const q = search.trim().toLowerCase();
  return agencies
    .filter((a) => {
      switch (filter) {
        case 'pending':
          return a.estado_verificacion === 'pendiente';
        case 'attention':
          return needsAttention(a, today);
        case 'verified':
          return a.estado_verificacion === 'verificado';
        case 'rejected':
          return a.estado_verificacion === 'rechazado';
        default:
          return true;
      }
    })
    .filter(
      (a) =>
        !q ||
        a.nombre.toLowerCase().includes(q) ||
        a.numero_rnt.includes(q) ||
        a.ciudad.toLowerCase().includes(q),
    );
}

export type NoticeTone = 'warning' | 'error' | 'info';

/**
 * Qué pasa con la verificación o el RNT de la agencia y qué tiene que hacer; null si está al día.
 * Fuente única: lo muestran el banner del panel y los avisos del Resumen.
 */
export function verificationNotice(a: Agency, today = new Date()): { tone: NoticeTone; text: string } | null {
  if (a.estado_verificacion === 'rechazado') {
    return {
      tone: 'error',
      text: `La verificación de tu agencia fue rechazada${a.motivo_rechazo ? `: ${a.motivo_rechazo}` : '.'} Corrige tus datos y escríbenos para revisarla de nuevo.`,
    };
  }
  if (a.estado_verificacion === 'pendiente') {
    return {
      tone: 'info',
      text: `Tu agencia está en verificación (RNT ${a.numero_rnt}). Puedes preparar planes como borrador; se publicarán cuando el equipo Diverso confirme tu registro.`,
    };
  }
  const validity = rntValidity(a, today);
  if (validity === 'expired') {
    return {
      tone: 'error',
      text: 'El RNT de tu agencia está vencido: tus planes no se muestran ni reciben reservas. Renueva el registro y envíanos el soporte.',
    };
  }
  if (validity === 'missing') {
    return {
      tone: 'error',
      text: 'Tu agencia no tiene registrada la vigencia del RNT, así que tus planes no se muestran. Envíanos el certificado vigente para habilitarla.',
    };
  }
  if (validity === 'expiring') {
    const days = daysUntilExpiry(a, today)!;
    return {
      tone: 'warning',
      text:
        days === 0
          ? 'Tu RNT vence hoy. Renuévalo hoy mismo para no dejar de vender.'
          : `Tu RNT vence el ${proseDate(a.rnt_vigente_hasta!)} (en ${days} ${days === 1 ? 'día' : 'días'}). Renuévalo a tiempo para no dejar de vender.`,
    };
  }
  return null;
}

/** Texto y tinta (con contraste AA en claro y oscuro) de la vigencia del RNT en la tarjeta de cada agencia. */
export function validityText(a: Agency, today = new Date()): { text: string; className: string } {
  const days = daysUntilExpiry(a, today);
  switch (rntValidity(a, today)) {
    case 'expired':
      return { text: `RNT vencido hace ${Math.abs(days!)} ${Math.abs(days!) === 1 ? 'día' : 'días'}`, className: 'text-heliconia' };
    case 'expiring':
      return {
        text: days === 0 ? 'RNT vence hoy' : `RNT vence en ${days} ${days === 1 ? 'día' : 'días'}`,
        className: 'text-prueba-ink',
      };
    case 'missing':
      return { text: 'Sin vigencia registrada', className: 'text-tinta-2' };
    default:
      return {
        text: `RNT vigente hasta el ${proseDate(a.rnt_vigente_hasta!)}`,
        className: 'text-helecho',
      };
  }
}
