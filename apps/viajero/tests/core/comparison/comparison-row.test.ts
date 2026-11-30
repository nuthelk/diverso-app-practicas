import { bestPriceIds, buildComparisonRows, MAX_GROUP_SIZE, travelersLimit } from '@/core/comparison/comparison-row';
import { ExperienceCategory, PlanStatus } from '@/core/models/enums';
import { Plan, PlanDate } from '@/core/models/plan';
import { localDate, dateToIso, utcDate } from '@/core/utils/dates';
import { todayInBogota } from '@/core/utils/bogota-time';

const plan = ({
  reviews = 0,
  rating = 0,
  price = 100000,
  ...rest
}: { reviews?: number; rating?: number; price?: number } & Partial<ConstructorParameters<typeof Plan>[0]> = {}) =>
  new Plan({
    id: 'p',
    agencyId: 'a',
    title: 'Plan',
    destination: 'Jericó',
    category: ExperienceCategory.culture,
    priceCop: price,
    status: PlanStatus.published,
    averageRating: rating,
    reviewsCount: reviews,
    ...rest,
  });

test('Plan.isNew: sin reseñas aunque el promedio venga en 0', () => {
  expect(plan().isNew).toBe(true);
  expect(plan({ reviews: 2, rating: 4.5 }).isNew).toBe(false);
});

test('el comparador dice «Nueva» para un plan sin reseñas y conserva el formato con reseñas', () => {
  const rows = buildComparisonRows([plan(), plan({ reviews: 3, rating: 4.5 })]);
  const rating = rows.find((f) => f.icon === 'rating')!;
  expect(rating.values).toEqual(['Nueva', '4.5 ★ (3)']);
});

describe('buildComparisonRows (extra del port)', () => {
  test('sin planes no hay filas; con planes, las 10 filas en el orden de Dart', () => {
    expect(buildComparisonRows([])).toEqual([]);
    expect(buildComparisonRows([plan()]).map((f) => f.icon)).toEqual([
      'price',
      'total',
      'duration',
      'destination',
      'rating',
      'transport',
      'food',
      'lodging',
      'spots',
      'cancellation',
    ]);
  });

  test('precio y total como número crudo redondeado (toStringAsFixed(0)), total en singular con 1 persona', () => {
    const rows = buildComparisonRows([plan({ price: 165000 }), plan({ price: 99999.5 })]);
    expect(rows[0]!.title).toBe('Precio final por persona');
    expect(rows[0]!.values).toEqual(['165000', '100000']);
    expect(rows[1]!.title).toBe('Total para 2 personas');
    expect(rows[1]!.values).toEqual(['330000', '199999']);
    expect(buildComparisonRows([plan()], { pax: 1 })[1]!.title).toBe('Total para 1 persona');
  });

  test('incluidos, próximos cupos y cancelación', () => {
    const today = todayInBogota();
    const inThreeDays = localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + 3);
    const withDate = plan({
      includesTransport: true,
      cancellationPolicy: 'Gratis hasta 48 h antes',
      dates: [new PlanDate({ id: 'd', planId: 'p', date: inThreeDays, totalSpots: 10, availableSpots: 7 })],
    });
    const rows = buildComparisonRows([withDate, plan()]);
    const row = (k: string) => rows.find((f) => f.icon === k)!.values;
    expect(row('transport')).toEqual(['✓ Incluido', '—']);
    expect(row('food')).toEqual(['—', '—']);
    expect(row('spots')).toEqual([`7 el ${inThreeDays.getDate()}/${inThreeDays.getMonth() + 1}`, 'Sin fechas']);
    expect(row('cancellation')).toEqual(['Gratis hasta 48 h antes', '—']);
    expect(dateToIso(inThreeDays)).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  test('«Próximos cupos» salta la salida que la agencia canceló (T5)', () => {
    const today = todayInBogota();
    const inTwoDays = localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + 2);
    const inFiveDays = localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + 5);
    const withCancelled = plan({
      dates: [
        new PlanDate({ id: 'c', planId: 'p', date: inTwoDays, totalSpots: 10, availableSpots: 10, cancelledAt: new Date(), cancellationReason: 'Lluvias' }),
        new PlanDate({ id: 'd', planId: 'p', date: inFiveDays, totalSpots: 10, availableSpots: 4 }),
      ],
    });
    const onlyCancelled = plan({
      dates: [new PlanDate({ id: 'c', planId: 'p', date: inTwoDays, totalSpots: 10, availableSpots: 10, cancelledAt: new Date(), cancellationReason: 'Lluvias' })],
    });
    const spots = buildComparisonRows([withCancelled, onlyCancelled]).find((f) => f.icon === 'spots')!.values;
    expect(spots).toEqual([`4 el ${inFiveDays.getDate()}/${inFiveDays.getMonth() + 1}`, 'Sin fechas']);
  });
});

describe('fila «Total para N personas» (T11)', () => {
  test('multiplica el precio final de cada plan por las personas que viajan', () => {
    const plans = [plan({ price: 399000 }), plan({ price: 389000 })];

    const total = (pax: number) => buildComparisonRows(plans, { pax }).find((f) => f.icon === 'total')!;

    expect(total(2).title).toBe('Total para 2 personas');
    expect(total(2).values).toEqual(['798000', '778000']);
    expect(total(5).title).toBe('Total para 5 personas');
    expect(total(5).values).toEqual(['1995000', '1945000']);
    expect(total(1).title).toBe('Total para 1 persona');
    expect(total(1).values).toEqual(['399000', '389000']);
  });

  test('va justo debajo del precio por persona, que no cambia con las personas', () => {
    const rows = buildComparisonRows([plan({ price: 120000 })], { pax: 4 });
    expect(rows.map((f) => f.icon).slice(0, 2)).toEqual(['price', 'total']);
    expect(rows[0]!.values).toEqual(['120000']);
  });
});

describe('bestPriceIds: «Mejor precio» (T11)', () => {
  test('el plan de menor precio final por persona', () => {
    const plans = [plan({ id: 'a', price: 399000 }), plan({ id: 'b', price: 389000 }), plan({ id: 'c', price: 410000 })];
    expect(bestPriceIds(plans)).toEqual(['b']);
  });

  test('con empate en el menor precio son todos los que empatan (los dos), en el orden de la comparación', () => {
    const plans = [plan({ id: 'a', price: 150000 }), plan({ id: 'b', price: 120000 }), plan({ id: 'c', price: 120000 })];
    expect(bestPriceIds(plans)).toEqual(['b', 'c']);
  });

  test('sin planes no hay mejor precio', () => {
    expect(bestPriceIds([])).toEqual([]);
  });
});

describe('travelersLimit: tope de «¿Cuántos viajan?» (T11)', () => {
  /** Jueves 26 de noviembre de 2026, 12:00 en Bogotá. */
  const NOW = utcDate(2026, 11, 26, 17);
  let seq = 0;
  const departure = (day: number, spots: number) =>
    new PlanDate({ id: `d${++seq}`, planId: 'p', date: localDate(2026, 11, day), totalSpots: 30, availableSpots: spots });
  const withDates = (...dates: PlanDate[]) => plan({ departureMinutes: 7 * 60, dates });

  test('es el mínimo de cupos entre los planes comparados', () => {
    expect(travelersLimit([withDates(departure(28, 5)), withDates(departure(29, 3))], NOW)).toBe(3);
  });

  test('de cada plan cuenta su salida reservable con más cupos (se puede elegir otra fecha)', () => {
    const plans = [withDates(departure(28, 2), departure(29, 9)), withDates(departure(29, 12))];
    expect(travelersLimit(plans, NOW)).toBe(9);
  });

  test('no cuentan las salidas agotadas ni las que ya partieron (hora de Bogotá)', () => {
    // El 26 a las 07:00 ya salió (son las 12:00); el 27 está agotado.
    const plans = [withDates(departure(26, 25), departure(27, 0), departure(30, 4)), withDates(departure(29, 12))];
    expect(travelersLimit(plans, NOW)).toBe(4);
  });

  test('no cuentan las salidas que la agencia canceló, aunque recuperaron sus cupos (T5)', () => {
    const cancelled = new PlanDate({ ...departure(28, 30), cancelledAt: utcDate(2026, 11, 25, 15), cancellationReason: 'Lluvias' });
    expect(travelersLimit([withDates(cancelled, departure(29, 5)), withDates(departure(29, 12))], NOW)).toBe(5);
  });

  test('un plan sin salidas reservables no limita a los demás', () => {
    expect(travelersLimit([withDates(departure(27, 0)), withDates(departure(29, 6))], NOW)).toBe(6);
  });

  test(`nunca pasa de ${MAX_GROUP_SIZE} (el tope del checkout) y, sin cupos que mirar, es ${MAX_GROUP_SIZE}`, () => {
    expect(travelersLimit([withDates(departure(29, 40)), withDates(departure(29, 35))], NOW)).toBe(MAX_GROUP_SIZE);
    expect(travelersLimit([plan(), plan()], NOW)).toBe(MAX_GROUP_SIZE);
    expect(travelersLimit([], NOW)).toBe(MAX_GROUP_SIZE);
  });

  test('con un plan de un solo cupo el tope es 1 (el piso del contador)', () => {
    expect(travelersLimit([withDates(departure(29, 1)), withDates(departure(29, 8))], NOW)).toBe(1);
  });
});
