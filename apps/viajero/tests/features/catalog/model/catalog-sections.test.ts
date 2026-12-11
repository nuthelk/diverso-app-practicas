import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate, type PlanData } from '@/core';
import {
  buildCatalogSections,
  findPlanSection,
  SECTION_RAIL_LIMIT,
  sectionSubtitle,
  type CatalogSection,
  type CategoriesSection,
  type PlanSection,
} from '@/features/catalog/model/catalog-sections';
import { AppRoutes, PLAN_SECTION_SLUGS, planSectionFromSlug, type PlanSectionKey } from '@/router/routes';

/**
 * Secciones de Explorar (D-e), en cliente sobre lo que trae `catalog.search({})`. El reloj se
 * inyecta (`now`) y es de Bogotá (UTC-5 todo el año): nada depende de la hora del dispositivo.
 *
 * Calendario de las pruebas (como el mockup): jueves 26, viernes 27, sábado 28 y domingo 29 de
 * noviembre de 2026; lunes 30.
 */

/** Instante de las [h]:[min] en Bogotá del día dado. */
const bogota = (y: number, m: number, d: number, h = 12, min = 0) => utcDate(y, m, d, h + 5, min);

const THURSDAY = bogota(2026, 11, 26);
const FRIDAY_27 = localDate(2026, 11, 27);
const SATURDAY_28 = localDate(2026, 11, 28);
const SUNDAY_29 = localDate(2026, 11, 29);
const MONDAY_30 = localDate(2026, 11, 30);
/** Un jueves cualquiera de diciembre: una salida reservable que no es de fin de semana. */
const LATER = localDate(2026, 12, 10);

let seq = 0;
function departure(day: Date, spots = 10): PlanDate {
  seq++;
  return new PlanDate({ id: `d${seq}`, planId: 'p', date: day, totalSpots: 20, availableSpots: spots });
}

/** Plan reservable (sale el 10 de diciembre a las 07:00), de un día, 4.5 con 4 reseñas. */
function plan(id: string, overrides: Partial<PlanData> = {}): Plan {
  return new Plan({
    id,
    agencyId: 'ag',
    title: `Plan ${id}`,
    destination: 'Guatapé',
    category: ExperienceCategory.nature,
    priceCop: 100000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    durationHours: 12,
    averageRating: 4.5,
    reviewsCount: 4,
    photos: [`https://fotos.test/${id}.jpg`],
    dates: [departure(LATER)],
    ...overrides,
  });
}

function planSection(sections: readonly CatalogSection[], key: PlanSectionKey): PlanSection {
  const found = sections.find((s) => s.key === key);
  if (!found || found.key === 'categories') throw new Error(`Sin la sección ${key}`);
  return found;
}
function categoriesSection(sections: readonly CatalogSection[]): CategoriesSection | undefined {
  return sections.find((s): s is CategoriesSection => s.key === 'categories');
}
const ids = (section: PlanSection) => section.entries.map((e) => e.plan.id);
const keys = (sections: readonly CatalogSection[]) => sections.map((s) => s.key);

describe('«Para este fin de semana»', () => {
  test('un jueves cuentan las salidas del sábado y el domingo siguientes, por primera salida y luego calificación', () => {
    const sections = buildCatalogSections(
      [
        plan('friday', { dates: [departure(FRIDAY_27)] }),
        plan('saturday', { dates: [departure(SATURDAY_28)] }),
        plan('sunday', { dates: [departure(SUNDAY_29)], averageRating: 5 }),
        plan('monday', { dates: [departure(MONDAY_30)] }),
        plan('saturday-best', { dates: [departure(SATURDAY_28), departure(LATER)], averageRating: 4.9 }),
      ],
      THURSDAY,
    );

    const weekend = planSection(sections, 'weekend');
    expect(weekend.title).toBe('Para este fin de semana');
    expect(ids(weekend)).toEqual(['saturday-best', 'saturday', 'sunday']);
  });

  test('cada plan lleva su salida del fin de semana (la de la insignia), aunque tenga otra antes', () => {
    const sunday = departure(SUNDAY_29, 7);
    const sections = buildCatalogSections([plan('a', { dates: [departure(FRIDAY_27), sunday, departure(LATER)] })], THURSDAY);

    expect(planSection(sections, 'weekend').entries[0]!.departure).toBe(sunday);
  });

  test('el sábado a las 20:00 una salida de hoy a las 07:00 ya partió y queda fuera', () => {
    const saturdayNight = bogota(2026, 11, 28, 20);
    const sections = buildCatalogSections(
      [
        plan('left-this-morning', { dates: [departure(SATURDAY_28)] }),
        plan('tonight', { dates: [departure(SATURDAY_28)], departureMinutes: 22 * 60 }),
        plan('tomorrow', { dates: [departure(SUNDAY_29)] }),
      ],
      saturdayNight,
    );

    expect(ids(planSection(sections, 'weekend'))).toEqual(['tonight', 'tomorrow']);
  });

  test('el domingo solo cuenta hoy (el sábado siguiente ya es el otro fin de semana)', () => {
    const sundayMorning = bogota(2026, 11, 29, 8);
    const sections = buildCatalogSections(
      [
        plan('today-10am', { dates: [departure(SUNDAY_29)], departureMinutes: 10 * 60 }),
        plan('today-7am', { dates: [departure(SUNDAY_29)] }),
        plan('next-saturday', { dates: [departure(localDate(2026, 12, 5))] }),
      ],
      sundayMorning,
    );

    expect(ids(planSection(sections, 'weekend'))).toEqual(['today-10am']);
  });

  test('una salida agotada no cuenta: entra por la otra o no entra', () => {
    const sunday = departure(SUNDAY_29, 3);
    const sections = buildCatalogSections(
      [
        plan('sold-out-saturday', { dates: [departure(SATURDAY_28, 0), sunday] }),
        plan('sold-out', { dates: [departure(SATURDAY_28, 0), departure(LATER)] }),
      ],
      THURSDAY,
    );

    const weekend = planSection(sections, 'weekend');
    expect(ids(weekend)).toEqual(['sold-out-saturday']);
    expect(weekend.entries[0]!.departure).toBe(sunday);
  });

  test('una salida que la agencia canceló no cuenta, aunque recuperó sus cupos (T5)', () => {
    const cancelled = (day: Date) => new PlanDate({ ...departure(day), cancelledAt: THURSDAY, cancellationReason: 'Lluvias' });
    const sunday = departure(SUNDAY_29, 3);
    const sections = buildCatalogSections(
      [
        plan('cancelled-saturday', { dates: [cancelled(SATURDAY_28), sunday] }),
        plan('only-cancelled', { dates: [cancelled(SATURDAY_28)] }),
      ],
      THURSDAY,
    );

    const weekend = planSection(sections, 'weekend');
    expect(ids(weekend)).toEqual(['cancelled-saturday']);
    expect(weekend.entries[0]!.departure).toBe(sunday);
    expect(weekend.subtitle).toBe('Salen el domingo 29 de noviembre');
    // Sin ninguna otra salida no se puede reservar: no entra en ninguna sección.
    expect(sections.some((s) => s.key !== 'categories' && s.entries.some((e) => e.plan.id === 'only-cancelled'))).toBe(false);
  });

  test('si todas salen el mismo día: «Salen el domingo 29 de noviembre»', () => {
    const sections = buildCatalogSections(
      [plan('a', { dates: [departure(SUNDAY_29)] }), plan('b', { dates: [departure(SUNDAY_29)] })],
      THURSDAY,
    );

    expect(planSection(sections, 'weekend').subtitle).toBe('Salen el domingo 29 de noviembre');
  });

  test('solo el sábado: «Salen el sábado 28 de noviembre»', () => {
    const sections = buildCatalogSections([plan('a', { dates: [departure(SATURDAY_28)] })], THURSDAY);

    expect(planSection(sections, 'weekend').subtitle).toBe('Salen el sábado 28 de noviembre');
  });

  test('si salen los dos días (aunque sea el mismo plan): «Salen el sábado 28 y el domingo 29 de noviembre»', () => {
    const sections = buildCatalogSections([plan('a', { dates: [departure(SATURDAY_28), departure(SUNDAY_29)] })], THURSDAY);

    expect(planSection(sections, 'weekend').subtitle).toBe('Salen el sábado 28 y el domingo 29 de noviembre');
  });

  test('con cambio de mes nombra los dos meses', () => {
    const thursdayOct29 = bogota(2026, 10, 29);
    const sections = buildCatalogSections(
      [
        plan('a', { dates: [departure(localDate(2026, 10, 31))] }),
        plan('b', { dates: [departure(localDate(2026, 11, 1))] }),
      ],
      thursdayOct29,
    );

    expect(planSection(sections, 'weekend').subtitle).toBe('Salen el sábado 31 de octubre y el domingo 1 de noviembre');
  });

  test('a las 21:00 del viernes en Bogotá (ya sábado en UTC) el fin de semana sigue siendo el de mañana', () => {
    const fridayNight = bogota(2026, 11, 27, 21);
    const sections = buildCatalogSections(
      [plan('a', { dates: [departure(SATURDAY_28)] }), plan('b', { dates: [departure(localDate(2026, 12, 5))] })],
      fridayNight,
    );

    expect(ids(planSection(sections, 'weekend'))).toEqual(['a']);
  });
});

describe('«Lo más reservado» (proxy: cantidad de reseñas, OK-6)', () => {
  test('solo con reseñas; de más a menos reseñas y, a igual cantidad, por calificación', () => {
    const sections = buildCatalogSections(
      [
        plan('few', { reviewsCount: 2, averageRating: 4.0 }),
        plan('many', { reviewsCount: 9, averageRating: 4.1 }),
        plan('many-better', { reviewsCount: 9, averageRating: 4.7 }),
        plan('new', { reviewsCount: 0, averageRating: 0 }),
      ],
      THURSDAY,
    );

    const mostBooked = planSection(sections, 'mostBooked');
    expect(mostBooked.title).toBe('Lo más reservado');
    expect(mostBooked.subtitle).toBe('Los que más viajeros eligen y reseñan');
    expect(ids(mostBooked)).toEqual(['many-better', 'many', 'few']);
  });
});

describe('«En pocas horas»', () => {
  test('hasta 6 horas y sin hospedaje; por calificación y luego las más cortas', () => {
    const sections = buildCatalogSections(
      [
        plan('six', { durationHours: 6 }),
        plan('six-and-a-half', { durationHours: 6.5 }),
        plan('with-lodging', { durationHours: 4, includesLodging: true }),
        plan('three-best', { durationHours: 3, averageRating: 4.9 }),
        plan('five-best', { durationHours: 5, averageRating: 4.9 }),
      ],
      THURSDAY,
    );

    const short = planSection(sections, 'shortTrips');
    expect(short.title).toBe('En pocas horas');
    expect(short.subtitle).toBe('Medio día o menos, sin dormir afuera');
    expect(ids(short)).toEqual(['three-best', 'five-best', 'six']);
  });
});

describe('«Mejor calificados»', () => {
  test('desde 4.8 y con al menos 3 reseñas; por calificación y luego por reseñas', () => {
    const sections = buildCatalogSections(
      [
        plan('threshold', { averageRating: 4.8, reviewsCount: 3 }),
        plan('two-reviews', { averageRating: 4.8, reviewsCount: 2 }),
        plan('just-below', { averageRating: 4.79, reviewsCount: 10 }),
        plan('perfect', { averageRating: 5, reviewsCount: 3 }),
        plan('great', { averageRating: 4.9, reviewsCount: 7 }),
        plan('great-popular', { averageRating: 4.9, reviewsCount: 12 }),
      ],
      THURSDAY,
    );

    const topRated = planSection(sections, 'topRated');
    expect(topRated.title).toBe('Mejor calificados');
    expect(ids(topRated)).toEqual(['perfect', 'great-popular', 'great', 'threshold']);
    expect(topRated.subtitle).toBe('4.8 estrellas o más en reseñas verificadas');
  });

  test('«5 estrellas en reseñas verificadas» solo si todos redondean a 5.0', () => {
    const allFive = buildCatalogSections(
      [plan('a', { averageRating: 5, reviewsCount: 3 }), plan('b', { averageRating: 4.96, reviewsCount: 5 })],
      THURSDAY,
    );
    const almost = buildCatalogSections(
      [plan('a', { averageRating: 5, reviewsCount: 3 }), plan('b', { averageRating: 4.94, reviewsCount: 5 })],
      THURSDAY,
    );

    expect(planSection(allFive, 'topRated').subtitle).toBe('5 estrellas en reseñas verificadas');
    expect(planSection(almost, 'topRated').subtitle).toBe('4.8 estrellas o más en reseñas verificadas');
  });
});

describe('«Explora por categoría»', () => {
  test('solo las categorías con planes, en el orden de ExperienceCategory, con la foto del mejor calificado', () => {
    const sections = buildCatalogSections(
      [
        plan('culture-ok', { category: ExperienceCategory.culture, averageRating: 4.2 }),
        plan('culture-best', { category: ExperienceCategory.culture, averageRating: 4.9 }),
        plan('adventure', { category: ExperienceCategory.adventure, averageRating: 4.0 }),
      ],
      THURSDAY,
    );

    const categories = categoriesSection(sections)!;
    expect(categories.title).toBe('Explora por categoría');
    expect(categories.tiles).toEqual([
      { category: ExperienceCategory.adventure, photo: 'https://fotos.test/adventure.jpg' },
      { category: ExperienceCategory.culture, photo: 'https://fotos.test/culture-best.jpg' },
    ]);
  });

  test('si el mejor calificado no tiene foto se usa la del siguiente; sin ninguna, null (el emoji)', () => {
    const sections = buildCatalogSections(
      [
        plan('best-no-photo', { category: ExperienceCategory.relax, averageRating: 5, photos: [] }),
        plan('second', { category: ExperienceCategory.relax, averageRating: 4.1 }),
        plan('urban-no-photo', { category: ExperienceCategory.urban, photos: [] }),
      ],
      THURSDAY,
    );

    expect(categoriesSection(sections)!.tiles).toEqual([
      { category: ExperienceCategory.relax, photo: 'https://fotos.test/second.jpg' },
      { category: ExperienceCategory.urban, photo: null },
    ]);
  });
});

describe('en general', () => {
  test(`un carril lleva como mucho ${SECTION_RAIL_LIMIT}; «Ver todos» lleva todos`, () => {
    const plans = Array.from({ length: 12 }, (_, i) => plan(`p${i}`, { reviewsCount: 20 - i }));

    const mostBooked = planSection(buildCatalogSections(plans, THURSDAY), 'mostBooked');

    expect(SECTION_RAIL_LIMIT).toBe(10);
    expect(mostBooked.entries).toHaveLength(12);
    expect(mostBooked.rail.map((e) => e.plan.id)).toEqual(ids(mostBooked).slice(0, 10));
  });

  test('las secciones vacías no se devuelven; con todas, el orden es el del mockup', () => {
    expect(buildCatalogSections([], THURSDAY)).toEqual([]);
    expect(keys(buildCatalogSections([plan('a')], THURSDAY))).toEqual(['mostBooked', 'categories']);
    expect(
      keys(
        buildCatalogSections(
          [
            plan('weekend', { dates: [departure(SUNDAY_29)], reviewsCount: 0 }),
            plan('short', { durationHours: 3, reviewsCount: 0 }),
            plan('top', { averageRating: 4.9, reviewsCount: 5 }),
          ],
          THURSDAY,
        ),
      ),
    ).toEqual(['weekend', 'mostBooked', 'shortTrips', 'categories', 'topRated']);
  });

  test('un plan sin salidas reservables (agotado o ya salido) no entra en ninguna sección', () => {
    const sections = buildCatalogSections(
      [
        plan('sold-out', { dates: [departure(LATER, 0)], averageRating: 5, durationHours: 3 }),
        plan('departed', { dates: [departure(localDate(2026, 11, 20))], averageRating: 5, durationHours: 3 }),
        plan('no-dates', { dates: [], averageRating: 5, durationHours: 3 }),
      ],
      THURSDAY,
    );

    expect(sections).toEqual([]);
  });

  test('solo depende de `now`, no del reloj del dispositivo', () => {
    const plans = [plan('a', { dates: [departure(SATURDAY_28)], averageRating: 4.9, reviewsCount: 5, durationHours: 4 })];
    const expected = buildCatalogSections(plans, THURSDAY);

    jest.useFakeTimers({ now: new Date(2031, 5, 15, 23, 59) });
    try {
      expect(buildCatalogSections(plans, THURSDAY)).toEqual(expected);
    } finally {
      jest.useRealTimers();
    }
  });

  test('findPlanSection: la sección de «Ver todos» o null si hoy no tiene planes', () => {
    const sections = buildCatalogSections([plan('a')], THURSDAY);

    expect(findPlanSection(sections, 'mostBooked')?.entries.map((e) => e.plan.id)).toEqual(['a']);
    expect(findPlanSection(sections, 'weekend')).toBeNull();
  });

  test('sectionSubtitle: el de cada sección con planes', () => {
    const entries = [{ plan: plan('a', { dates: [departure(SUNDAY_29)], averageRating: 5 }) }];

    expect(sectionSubtitle('weekend', entries, THURSDAY)).toBe('Salen el domingo 29 de noviembre');
    expect(sectionSubtitle('mostBooked', entries, THURSDAY)).toBe('Los que más viajeros eligen y reseñan');
    expect(sectionSubtitle('shortTrips', entries, THURSDAY)).toBe('Medio día o menos, sin dormir afuera');
    expect(sectionSubtitle('topRated', entries, THURSDAY)).toBe('5 estrellas en reseñas verificadas');
  });
});

describe('slug de «Ver todos» (`/planes/[seccion]`)', () => {
  test('cada sección de planes tiene su slug público en español', () => {
    expect(PLAN_SECTION_SLUGS).toEqual({
      weekend: 'fin-de-semana',
      mostBooked: 'mas-reservados',
      shortTrips: 'pocas-horas',
      topRated: 'mejor-calificados',
    });
    expect(AppRoutes.planSectionPattern).toBe('/planes/:seccion');
    expect(AppRoutes.planSection('weekend')).toBe('/planes/fin-de-semana');
    expect(AppRoutes.planSection('topRated')).toBe('/planes/mejor-calificados');
  });

  test('ida y vuelta: del slug a la sección y de vuelta', () => {
    for (const key of Object.keys(PLAN_SECTION_SLUGS) as PlanSectionKey[]) {
      expect(planSectionFromSlug(PLAN_SECTION_SLUGS[key])).toBe(key);
    }
  });

  test('un slug desconocido no es una sección (ni la de categorías, que no tiene «Ver todos»)', () => {
    for (const slug of ['x', '', 'weekend', 'categories', 'categorias', 'constructor', 'FIN-DE-SEMANA']) {
      expect(planSectionFromSlug(slug)).toBeNull();
    }
  });
});
