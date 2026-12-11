/** Modelo puro del comparador (demostración con precios ilustrativos): sin DOM, para poder probarlo. */
import { formatCOP } from '@/lib/format';

/** Rango del selector «¿Cuántos viajan?». */
export const MIN_TRAVELERS = 1;
export const MAX_TRAVELERS = 6;
export const DEFAULT_TRAVELERS = 2;

/** Lo mínimo que el comparador necesita saber de un plan. */
export interface PlanPricing {
  id: string;
  pricePerPerson: number;
  /** Cupos disponibles en este momento. */
  seats: number;
}

export interface PlanQuote<P extends PlanPricing = PlanPricing> {
  plan: P;
  total: number;
  /** Hay cupos para todo el grupo. */
  available: boolean;
  /** Por qué no alcanza; `null` si alcanza. */
  message: string | null;
}

export interface Comparison<P extends PlanPricing = PlanPricing> {
  /** Una cotización por plan, en el mismo orden en que llegaron. */
  quotes: PlanQuote<P>[];
  /** El plan más barato entre los que alcanzan; `null` si ninguno alcanza. */
  bestId: string | null;
}

/** Total = precio por persona × viajeros. Un plan sin cupos suficientes queda fuera y nunca es el mejor. */
export function comparePlans<P extends PlanPricing>(plans: readonly P[], travelers: number): Comparison<P> {
  const quotes = plans.map((plan): PlanQuote<P> => {
    const available = plan.seats >= travelers;
    return {
      plan,
      total: plan.pricePerPerson * travelers,
      available,
      message: available ? null : `No alcanza: ${plan.seats === 1 ? 'queda 1 cupo' : `quedan ${plan.seats} cupos`}`,
    };
  });
  let best: PlanQuote<P> | null = null;
  for (const quote of quotes) {
    if (quote.available && (!best || quote.plan.pricePerPerson < best.plan.pricePerPerson)) best = quote;
  }
  return { quotes, bestId: best ? best.plan.id : null };
}

export function peopleLabel(count: number): string {
  return `${count} ${count === 1 ? 'persona' : 'personas'}`;
}

/**
 * Frase para quien no mira los números (y para la región viva que anuncian los lectores de pantalla). Devuelve HTML
 * con <b>: solo lleva números y ids de plan que salen de nuestro propio marcado, nunca texto escrito por la persona.
 */
export function describeComparison(comparison: Comparison, travelers: number): string {
  const people = `<b>${peopleLabel(travelers)}</b>`;
  const best = comparison.quotes.find((quote) => quote.plan.id === comparison.bestId);
  if (!best) return `Ningún plan tiene cupos para ${people}.`;
  const left = comparison.quotes
    .filter((quote) => quote.message)
    .map((quote) => `El Plan ${quote.plan.id} ${quote.message!.charAt(0).toLowerCase()}${quote.message!.slice(1)}.`);
  return `Para ${people}, el mejor precio es el <b>Plan ${best.plan.id}</b>: ${formatCOP(best.total)} en total. ${left.join(' ')}`.trim();
}
