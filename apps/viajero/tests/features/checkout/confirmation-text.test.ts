import { ItineraryStep, Payment, PaymentMethodOption, PaymentStatus } from '@/core';
import { itineraryPreview, MAX_ITINERARY_STEPS, paidWithLabel, travelersLabel } from '@/features/checkout/confirmation-text';

/**
 * Textos de la confirmación (`FinalConfirmacion`, T12): «Pagado con Nequi, ref. … (prueba)», el
 * itinerario cortado en los primeros pasos con «+ N pasos más en la app» y las personas.
 */

const payment = (method: PaymentMethodOption, reference: string) =>
  new Payment({
    id: 'p-1',
    bookingId: 'res-1',
    method,
    status: PaymentStatus.approved,
    amount: 330000,
    reference,
    provider: 'wompi',
    simulated: false,
  });

const steps = (n: number) => Array.from({ length: n }, (_, i) => new ItineraryStep({ time: `0${i}:00`, activity: `Paso ${i + 1}` }));

describe('paidWithLabel', () => {
  test('medio y referencia de la prueba, con la coma del mockup', () => {
    expect(paidWithLabel(payment(PaymentMethodOption.nequi, 'SIM-DIV-FUT01'))).toBe('Pagado con Nequi, ref. SIM-DIV-FUT01 (prueba)');
    expect(paidWithLabel(payment(PaymentMethodOption.card, 'DIV-ABC123-1'))).toBe('Pagado con Tarjeta, ref. DIV-ABC123-1 (prueba)');
  });

  test('sin referencia, sin «ref.»', () => {
    expect(paidWithLabel(payment(PaymentMethodOption.daviplata, ''))).toBe('Pagado con Daviplata (prueba)');
  });
});

describe('itineraryPreview', () => {
  test('hasta 5 pasos, sin aviso', () => {
    expect(MAX_ITINERARY_STEPS).toBe(5);
    expect(itineraryPreview(steps(5))).toEqual({ steps: steps(5), moreLabel: null });
    expect(itineraryPreview([])).toEqual({ steps: [], moreLabel: null });
  });

  test('con 6 corta en los 5 primeros y dice «+ 1 paso más en la app» (singular)', () => {
    const preview = itineraryPreview(steps(6));
    expect(preview.steps.map((s) => s.activity)).toEqual(['Paso 1', 'Paso 2', 'Paso 3', 'Paso 4', 'Paso 5']);
    expect(preview.moreLabel).toBe('+ 1 paso más en la app');
  });

  test('con 8, «+ 3 pasos más en la app»', () => {
    expect(itineraryPreview(steps(8)).moreLabel).toBe('+ 3 pasos más en la app');
  });
});

test('travelersLabel: «1 persona» y «2 personas»', () => {
  expect(travelersLabel(1)).toBe('1 persona');
  expect(travelersLabel(2)).toBe('2 personas');
});
