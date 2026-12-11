import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate, type PlanData } from '@/core';
import {
  countActiveFilters,
  matchesPlanQuery,
  nextPlanListSort,
  sortEntries,
  type PlanQuery,
} from '@/features/catalog/model/plan-filters';

/**
 * Filtros y orden de las listas de planes en el cliente (T8): el mismo criterio que la consulta del
 * catálogo en el servidor (texto sin tildes sobre título, destino y resumen; categoría; destino;
 * precio máximo; una salida reservable ese día) y el orden cíclico del botón. Reloj fijo: jueves 26
 * de noviembre de 2026, 12:00 en Bogotá.
 */

const NOW = utcDate(2026, 11, 26, 17);

const departure = (day: number, spots = 10) =>
  new PlanDate({ id: `d${day}-${spots}`, planId: 'p', date: localDate(2026, 11, day), totalSpots: 20, availableSpots: spots });

const plan = (id: string, overrides: Partial<PlanData> = {}) =>
  new Plan({
    id,
    agencyId: 'ag',
    title: `Plan ${id}`,
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 100000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    dates: [departure(29)],
    ...overrides,
  });

/** Sin texto, categoría ni filtros de la hoja. */
const NO_PLAN_QUERY: PlanQuery = { text: '', category: null, destination: null, maxPrice: null, date: null };
const query = (changes: Partial<PlanQuery>): PlanQuery => ({ ...NO_PLAN_QUERY, ...changes });

describe('countActiveFilters', () => {
  test('sin filtros de la hoja es 0; texto y categoría no cuentan', () => {
    expect(countActiveFilters(NO_PLAN_QUERY)).toBe(0);
    expect(countActiveFilters(query({ text: 'café', category: ExperienceCategory.culture }))).toBe(0);
  });

  test('cuenta destino, precio y fecha', () => {
    expect(countActiveFilters(query({ destination: 'Jardín' }))).toBe(1);
    expect(countActiveFilters(query({ destination: 'Jardín', maxPrice: 200000 }))).toBe(2);
    expect(countActiveFilters(query({ destination: 'Jardín', maxPrice: 200000, date: localDate(2026, 11, 29) }))).toBe(3);
  });
});

describe('matchesPlanQuery', () => {
  test('sin nada que buscar, todos pasan', () => {
    expect(matchesPlanQuery(plan('a'), NO_PLAN_QUERY, NOW)).toBe(true);
  });

  describe('texto (como `plans.busqueda`: título, destino y resumen, sin tildes ni mayúsculas)', () => {
    const penol = plan('penol', { title: 'El Peñol y malecón — medio día', destination: 'Guatapé', summary: 'Subida a la piedra y almuerzo típico.' });

    test('sin tildes ni mayúsculas en el título', () => {
      expect(matchesPlanQuery(penol, query({ text: 'PENOL' }), NOW)).toBe(true);
      expect(matchesPlanQuery(penol, query({ text: 'malecon' }), NOW)).toBe(true);
    });

    test('también el destino y el resumen', () => {
      expect(matchesPlanQuery(penol, query({ text: 'guatape' }), NOW)).toBe(true);
      expect(matchesPlanQuery(penol, query({ text: 'almuerzo típico' }), NOW)).toBe(true);
    });

    test('lo que no aparece no pasa', () => {
      expect(matchesPlanQuery(penol, query({ text: 'parapente' }), NOW)).toBe(false);
    });

    test('espacios o comodines solos no filtran; los espacios de más se ignoran', () => {
      expect(matchesPlanQuery(penol, query({ text: '   ' }), NOW)).toBe(true);
      expect(matchesPlanQuery(penol, query({ text: '%_*' }), NOW)).toBe(true);
      expect(matchesPlanQuery(penol, query({ text: '  el   peñol ' }), NOW)).toBe(true);
    });
  });

  test('categoría', () => {
    const adventure = plan('a', { category: ExperienceCategory.adventure });
    expect(matchesPlanQuery(adventure, query({ category: ExperienceCategory.adventure }), NOW)).toBe(true);
    expect(matchesPlanQuery(adventure, query({ category: ExperienceCategory.relax }), NOW)).toBe(false);
  });

  test('destino exacto', () => {
    expect(matchesPlanQuery(plan('a'), query({ destination: 'Guatapé' }), NOW)).toBe(true);
    expect(matchesPlanQuery(plan('a'), query({ destination: 'Jardín' }), NOW)).toBe(false);
  });

  test('precio máximo por persona, inclusive', () => {
    expect(matchesPlanQuery(plan('a', { priceCop: 150000 }), query({ maxPrice: 150000 }), NOW)).toBe(true);
    expect(matchesPlanQuery(plan('a', { priceCop: 150001 }), query({ maxPrice: 150000 }), NOW)).toBe(false);
  });

  describe('fecha: una salida reservable ese día', () => {
    test('con cupos ese día pasa; otro día no', () => {
      expect(matchesPlanQuery(plan('a'), query({ date: localDate(2026, 11, 29) }), NOW)).toBe(true);
      expect(matchesPlanQuery(plan('a'), query({ date: localDate(2026, 11, 28) }), NOW)).toBe(false);
    });

    test('agotada ese día no pasa', () => {
      const soldOut = plan('a', { dates: [departure(29, 0)] });
      expect(matchesPlanQuery(soldOut, query({ date: localDate(2026, 11, 29) }), NOW)).toBe(false);
    });

    test('cancelada por la agencia ese día no pasa, aunque recuperó sus cupos (T5)', () => {
      const cancelled = new PlanDate({ ...departure(29), cancelledAt: utcDate(2026, 11, 25, 15), cancellationReason: 'Lluvias' });
      expect(matchesPlanQuery(plan('a', { dates: [cancelled] }), query({ date: localDate(2026, 11, 29) }), NOW)).toBe(false);
      expect(matchesPlanQuery(plan('a', { dates: [cancelled, departure(30)] }), query({ date: localDate(2026, 11, 30) }), NOW)).toBe(true);
    });

    test('ya salió (hoy a las 07:00 y son las 12:00) no pasa', () => {
      const today = plan('a', { dates: [departure(26)] });
      expect(matchesPlanQuery(today, query({ date: localDate(2026, 11, 26) }), NOW)).toBe(false);
      expect(matchesPlanQuery(today, query({ date: localDate(2026, 11, 26) }), utcDate(2026, 11, 26, 11))).toBe(true);
    });
  });

  test('todo junto: debe cumplir cada filtro', () => {
    const p = plan('a', { title: 'Cascadas', category: ExperienceCategory.nature, priceCop: 90000 });
    const all = query({ text: 'cascadas', category: ExperienceCategory.nature, destination: 'Guatapé', maxPrice: 90000, date: localDate(2026, 11, 29) });
    expect(matchesPlanQuery(p, all, NOW)).toBe(true);
    expect(matchesPlanQuery(p, { ...all, maxPrice: 80000 }, NOW)).toBe(false);
  });
});

describe('orden', () => {
  const entries = [
    { plan: plan('a', { priceCop: 300000 }) },
    { plan: plan('b', { priceCop: 100000 }) },
    { plan: plan('c', { priceCop: 300000 }) },
    { plan: plan('d', { priceCop: 200000 }) },
  ];
  const ids = (list: readonly { plan: Plan }[]) => list.map((e) => e.plan.id);

  test('`featured` conserva el orden de origen (el del carril o el del servidor)', () => {
    expect(ids(sortEntries(entries, 'featured'))).toEqual(['a', 'b', 'c', 'd']);
  });

  test('menor y mayor precio; a igual precio, el orden de origen', () => {
    expect(ids(sortEntries(entries, 'priceAsc'))).toEqual(['b', 'd', 'a', 'c']);
    expect(ids(sortEntries(entries, 'priceDesc'))).toEqual(['a', 'c', 'd', 'b']);
  });

  test('no cambia la lista que recibe', () => {
    sortEntries(entries, 'priceAsc');
    expect(ids(entries)).toEqual(['a', 'b', 'c', 'd']);
  });

  test('el botón va en círculo: destacado → menor precio → mayor precio → destacado', () => {
    expect(nextPlanListSort('featured')).toBe('priceAsc');
    expect(nextPlanListSort('priceAsc')).toBe('priceDesc');
    expect(nextPlanListSort('priceDesc')).toBe('featured');
  });
});
