/** «Así lo verá el viajero»: lo que la vista previa del formulario muestra, sacado de los valores del borrador. */

import { rntValidity, type Agency } from '@/features/agencies/model/agency';
import type { PlanDraft } from './plan';

export interface PlanPreview {
  title: string;
  /** «Jardín · 1 día»: el destino y la duración que haya escritos. */
  place: string;
  /** Null mientras no haya un precio mayor a 0. */
  price: number | null;
  summary: string;
  /** La primera foto: la portada. */
  cover: string | null;
}

export function planPreview(draft: Pick<PlanDraft, 'title' | 'destination' | 'durationText' | 'priceCop' | 'summary' | 'photos'>): PlanPreview {
  return {
    title: draft.title.trim(),
    place: [draft.destination, draft.durationText]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' · '),
    price: draft.priceCop > 0 ? draft.priceCop : null,
    summary: draft.summary.trim(),
    cover: draft.photos[0] ?? null,
  };
}

/** El sello «Verificada RNT»: la agencia está verificada y su RNT sigue vigente (o por vencer). */
export function isRntVerified(agency: Agency | null, now = new Date()): boolean {
  if (!agency || agency.estado_verificacion !== 'verificado') return false;
  const validity = rntValidity(agency, now);
  return validity === 'valid' || validity === 'expiring';
}
