import { formatCOP } from '@/lib/format';
import { $, $$ } from '@/scripts/dom.client';
import { tween } from '@/scripts/motion.client';
import { comparePlans, describeComparison, peopleLabel, type PlanPricing } from './compare-plans';

/**
 * Cablea el comparador de demostración: lee los planes de los `data-*` de cada `.plan` (que salen de DEMO_PLANS),
 * recalcula con `comparePlans` al mover el selector y anima los totales.
 */
export function initComparator(): void {
  const range = $<HTMLInputElement>('#travelers');
  const out = $('#travelers-out');
  const summary = $('#cmp-summary');
  if (!range || !out || !summary) return;

  const cards = $$('.plan');
  const plans: PlanPricing[] = cards.map((card) => ({
    id: card.dataset.plan ?? '',
    pricePerPerson: Number(card.dataset.price),
    seats: Number(card.dataset.seats),
  }));
  // Lo que cada tarjeta muestra ahora, para animar desde ahí. El HTML estático sale con 2 viajeros.
  const shown = new Map(cards.map((card, i) => [card, plans[i]!.pricePerPerson * Number(range.defaultValue)]));
  let announce: ReturnType<typeof setTimeout>;

  function render(travelers: number, speak = true) {
    const comparison = comparePlans(plans, travelers);
    cards.forEach((card, i) => {
      const quote = comparison.quotes[i]!;
      const total = $('[data-total]', card)!;
      const label = $('.plan-total-label', card)!;
      const warn = $('[data-warn]', card)!;
      card.classList.toggle('is-out', !quote.available);
      card.classList.toggle('is-best', quote.plan.id === comparison.bestId);
      $('.plan-badge', card)!.hidden = quote.plan.id !== comparison.bestId;
      $('[data-n]', card)!.textContent = peopleLabel(travelers);
      total.hidden = label.hidden = !quote.available;
      warn.hidden = quote.available;
      warn.textContent = quote.message ?? '';
      if (quote.available) {
        tween(total, shown.get(card)!, quote.total, 520, formatCOP);
        shown.set(card, quote.total);
      }
    });
    out!.textContent = peopleLabel(travelers);
    range!.setAttribute('aria-valuetext', peopleLabel(travelers));
    range!.style.setProperty('--fill', ((travelers - 1) / (Number(range!.max) - Number(range!.min))) * 100 + '%');
    // Mensaje para lectores de pantalla y para quien no mira los números; espera a que el control deje de moverse.
    clearTimeout(announce);
    if (speak) announce = setTimeout(() => (summary!.innerHTML = describeComparison(comparison, travelers)), 350);
  }

  range.addEventListener('input', () => render(Number(range.value)));
  render(Number(range.value), false);
}
