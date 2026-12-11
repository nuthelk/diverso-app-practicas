import { ItineraryStep, Payment, PaymentMethodOption, PaymentStatus } from '@/core';
import { itineraryPreview, MAX_ITINERARY_STEPS, paidWithLabel, travelersLabel } from '@/features/checkout/model/confirmation-text';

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
  const shown = (preview: ReturnType<typeof itineraryPreview>) =>
    preview.days.map((d) => ({ day: d.day, steps: d.steps.map((s) => `${s.time} ${s.activity}`) }));

  test('hasta 5 pasos, sin aviso; un plan de un día va en un solo grupo sin día', () => {
    expect(MAX_ITINERARY_STEPS).toBe(5);
    expect(itineraryPreview(steps(5))).toEqual({ days: [{ day: null, steps: steps(5) }], moreLabel: null });
    expect(itineraryPreview([])).toEqual({ days: [], moreLabel: null });
  });

  test('con 6 corta en los 5 primeros y dice «+ 1 paso más en la app» (singular)', () => {
    const preview = itineraryPreview(steps(6));
    expect(preview.days.flatMap((d) => d.steps).map((s) => s.activity)).toEqual(['Paso 1', 'Paso 2', 'Paso 3', 'Paso 4', 'Paso 5']);
    expect(preview.moreLabel).toBe('+ 1 paso más en la app');
  });

  test('con 8, «+ 3 pasos más en la app»', () => {
    expect(itineraryPreview(steps(8)).moreLabel).toBe('+ 3 pasos más en la app');
  });

  test('ordena por hora ANTES de cortar: se ven los primeros del día, no los primeros escritos', () => {
    const unordered = ['12:00', '06:00', '13:00', '07:00', '14:00', '08:00'].map(
      (time) => new ItineraryStep({ time, activity: `A las ${time}` }),
    );
    expect(shown(itineraryPreview(unordered))).toEqual([
      { day: null, steps: ['06:00 A las 06:00', '07:00 A las 07:00', '08:00 A las 08:00', '12:00 A las 12:00', '13:00 A las 13:00'] },
    ]);
  });

  test('varios días: los pasos que se ven van agrupados por día («Día 1», «Día 2»)', () => {
    const twoDays = [
      new ItineraryStep({ day: 2, time: '06:30', activity: 'Amanecer' }),
      new ItineraryStep({ day: 1, time: '07:30', activity: 'Salida' }),
      new ItineraryStep({ day: 1, time: '11:00', activity: 'Peñol' }),
      new ItineraryStep({ day: 2, time: '13:00', activity: 'Regreso' }),
      new ItineraryStep({ day: 1, time: '18:00', activity: 'Cena' }),
      new ItineraryStep({ day: 1, time: '15:00', activity: 'Lancha' }),
    ];
    const preview = itineraryPreview(twoDays);
    expect(shown(preview)).toEqual([
      { day: 1, steps: ['07:30 Salida', '11:00 Peñol', '15:00 Lancha', '18:00 Cena'] },
      { day: 2, steps: ['06:30 Amanecer'] },
    ]);
    expect(preview.moreLabel).toBe('+ 1 paso más en la app');
  });

  test('con el largo del itinerario como máximo se ven todos (el detalle de la reserva)', () => {
    const preview = itineraryPreview(steps(8), 8);
    expect(preview.days.flatMap((d) => d.steps)).toHaveLength(8);
    expect(preview.moreLabel).toBeNull();
  });
});

test('travelersLabel: «1 persona» y «2 personas»', () => {
  expect(travelersLabel(1)).toBe('1 persona');
  expect(travelersLabel(2)).toBe('2 personas');
});
