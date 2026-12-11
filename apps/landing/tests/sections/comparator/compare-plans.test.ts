import { describe, expect, it } from 'vitest';
import { EXAMPLE_PLANS } from '@/lib/example-plans';
import { comparePlans, describeComparison, peopleLabel } from '@/sections/comparator/compare-plans';

const quoteOf = (travelers: number, id: string) => {
  const quote = comparePlans(EXAMPLE_PLANS, travelers).quotes.find((q) => q.plan.id === id);
  if (!quote) throw new Error(`No hay plan ${id}`);
  return quote;
};

describe('comparePlans', () => {
  it.each([1, 2])('con %i viajeros el mejor es B', (travelers) => {
    expect(comparePlans(EXAMPLE_PLANS, travelers).bestId).toBe('B');
  });

  it('con 1 viajero cada total es el precio por persona', () => {
    expect(quoteOf(1, 'B').total).toBe(145000);
  });

  it('con 2 viajeros B suma $290.000, C $330.000 y A $378.000', () => {
    expect(quoteOf(2, 'B').total).toBe(290000);
    expect(quoteOf(2, 'C').total).toBe(330000);
    expect(quoteOf(2, 'A').total).toBe(378000);
  });

  it('con 3 viajeros B todavía alcanza y suma $435.000', () => {
    const quote = quoteOf(3, 'B');
    expect(quote.available).toBe(true);
    expect(quote.total).toBe(435000);
    expect(comparePlans(EXAMPLE_PLANS, 3).bestId).toBe('B');
  });

  it('con 4 viajeros B queda fuera con su mensaje y gana C con $660.000', () => {
    const result = comparePlans(EXAMPLE_PLANS, 4);
    const b = quoteOf(4, 'B');
    expect(b.available).toBe(false);
    expect(b.message).toBe('No alcanza: quedan 3 cupos');
    expect(result.bestId).toBe('C');
    expect(quoteOf(4, 'C').total).toBe(660000);
    expect(quoteOf(4, 'A').total).toBe(756000);
  });

  it('con 6 viajeros C suma $990.000', () => {
    expect(quoteOf(6, 'C').total).toBe(990000);
  });

  it('un plan disponible no trae mensaje', () => {
    expect(quoteOf(2, 'A').message).toBeNull();
  });

  it('nunca marca como mejor un plan que no alcanza', () => {
    for (let travelers = 1; travelers <= 6; travelers++) {
      const { bestId, quotes } = comparePlans(EXAMPLE_PLANS, travelers);
      const best = quotes.find((q) => q.plan.id === bestId);
      expect(best?.available).toBe(true);
    }
  });

  it('sin ningún plan con cupos no hay mejor plan', () => {
    expect(comparePlans(EXAMPLE_PLANS, 21).bestId).toBeNull();
  });

  it('conserva el orden de los planes recibidos', () => {
    expect(comparePlans(EXAMPLE_PLANS, 2).quotes.map((q) => q.plan.id)).toEqual(['A', 'B', 'C']);
  });

  it('dice «queda 1 cupo» en singular', () => {
    const plans = [{ id: 'X', name: 'X', pricePerPerson: 1000, seats: 1 }];
    expect(comparePlans(plans, 2).quotes[0]?.message).toBe('No alcanza: queda 1 cupo');
  });
});

describe('describeComparison', () => {
  it('anuncia el mejor plan y su total', () => {
    expect(describeComparison(comparePlans(EXAMPLE_PLANS, 2), 2)).toBe(
      'Para <b>2 personas</b>, el mejor precio es el <b>Plan B</b>: $ 290.000 en total.',
    );
  });

  it('menciona los planes que no alcanzan', () => {
    expect(describeComparison(comparePlans(EXAMPLE_PLANS, 4), 4)).toBe(
      'Para <b>4 personas</b>, el mejor precio es el <b>Plan C</b>: $ 660.000 en total. El Plan B no alcanza: quedan 3 cupos.',
    );
  });

  it('avisa cuando ningún plan alcanza', () => {
    expect(describeComparison(comparePlans(EXAMPLE_PLANS, 21), 21)).toBe(
      'Ningún plan de ejemplo tiene cupos para <b>21 personas</b>.',
    );
  });
});

describe('peopleLabel', () => {
  it('usa singular y plural', () => {
    expect(peopleLabel(1)).toBe('1 persona');
    expect(peopleLabel(4)).toBe('4 personas');
  });
});
