import { rntValidity, suggestedValidity, type Agency } from '@/features/agencies/model/agency';
import { proseDate } from '@/shared/lib/format';
import { periodText } from '@/features/settlements/model/settlements';

export type ActionType = 'verify' | 'reject' | 'renew';

/** Fecha con la que abre el formulario: renovar una vigencia aún vigente suma un año a la actual. */
export function initialValidity(a: Agency, type: ActionType, today = new Date()): string {
  return a.rnt_vigente_hasta && rntValidity(a, today) === 'valid' && type === 'renew'
    ? suggestedValidity(new Date(a.rnt_vigente_hasta + 'T00:00:00'))
    : suggestedValidity(today);
}

export function weekGeneratedNotice(r: {
  periodo_inicio: string;
  periodo_fin: string;
  liquidaciones: number;
  items: number;
}): string {
  const week = `Semana del ${periodText(r.periodo_inicio, r.periodo_fin)}`;
  return r.liquidaciones === 0
    ? `${week}: no había nada nuevo por liquidar.`
    : `${week}: ${r.liquidaciones} liquidaciones con ${r.items} items.`;
}

export function advancesGeneratedNotice(r: { liquidaciones: number; items: number }): string {
  return r.liquidaciones === 0
    ? 'No había anticipos nuevos por generar.'
    : `Anticipos generados: ${r.liquidaciones} liquidaciones con ${r.items} reservas.`;
}

/** Lo que dice el botón que envía el formulario: la acción tal como ocurre, no «Confirmar» a secas. */
export function submitLabel(a: Agency, type: ActionType): string {
  if (type === 'verify') return 'Verificar agencia';
  if (type === 'renew') return 'Guardar vigencia';
  return a.estado_verificacion === 'verificado' ? 'Quitar verificación' : 'Rechazar agencia';
}

/** Qué cambia para la agencia al enviar el formulario, a la vista antes de confirmar. */
export function actionConsequence(a: Agency, type: ActionType, validityDate: string): string {
  const until = validityDate ? `hasta el ${proseDate(validityDate)}` : 'mientras el RNT esté vigente';
  if (type === 'renew') return `La agencia seguirá vendiendo ${until}.`;
  if (type === 'verify') {
    const opening = a.estado_verificacion === 'rechazado' ? 'Se quita el rechazo: la' : 'La';
    return `${opening} agencia podrá publicar planes y vender ${until}.`;
  }
  return a.estado_verificacion === 'verificado'
    ? 'La agencia dejará de vender: sus planes dejan de mostrarse y de recibir reservas. Verá el motivo en su panel.'
    : 'La agencia seguirá sin poder publicar planes. Verá el motivo en su panel.';
}
