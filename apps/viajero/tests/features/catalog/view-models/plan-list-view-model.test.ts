import { act, renderHook } from '@testing-library/react-native';

import { AgencySummary, ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate, type PlanData } from '@/core';
import { usePlanListViewModel, type PlanListScope } from '@/features/catalog/view-models/usePlanListViewModel';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';

/**
 * `usePlanListViewModel` (T8): la lista genérica de planes de una agencia (`/agencia/[id]/planes`)
 * o de una sección de Explorar (`/planes/[seccion]`). Carga una vez y filtra, ordena y cuenta en el
 * cliente (texto sin tildes, chip de categoría, la hoja de filtros y el orden cíclico). Con los
 * planes de `FinalPlanesAgencia` y el reloj del jueves 26 de noviembre de 2026, 12:00 en Bogotá.
 */

const THURSDAY = utcDate(2026, 11, 26, 17);
const clock = () => THURSDAY;

let seq = 0;
const departure = (day: number, spots = 12) => {
  seq++;
  return new PlanDate({ id: `d${seq}`, planId: 'p', date: localDate(2026, 11, day), totalSpots: 30, availableSpots: spots });
};

const plan = (id: string, title: string, overrides: Partial<PlanData> = {}) =>
  new Plan({
    id,
    agencyId: 'ag',
    title,
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 100000,
    status: PlanStatus.published,
    departureMinutes: 7 * 60,
    durationText: '1 día',
    durationHours: 12,
    dates: [departure(29)],
    ...overrides,
  });

/** Los tres del mockup, en el orden en que los manda el doble (no el de calificación). */
const finde = plan('finde', 'Fin de semana en Guatapé — 2 días', {
  durationText: '2 días / 1 noche',
  durationHours: 36,
  includesLodging: true,
  priceCop: 475000,
  averageRating: 4.5,
  reviewsCount: 6,
  dates: [departure(29, 22), departure(32)],
});
const parapente = plan('parapente', 'Guatapé Premium con vuelo panorámico', {
  category: ExperienceCategory.adventure,
  priceCop: 389000,
  averageRating: 5,
  reviewsCount: 5,
  dates: [departure(29, 15)],
});
const penol = plan('penol', 'El Peñol y malecón — medio día', {
  durationText: 'Medio día',
  durationHours: 5,
  priceCop: 119000,
  averageRating: 4.33,
  reviewsCount: 3,
  destination: 'El Peñol',
  dates: [departure(29, 19), departure(33)],
});
const PLANS = [finde, parapente, penol];

const agency = new AgencySummary({ id: 'ag', name: 'Guatapé Destinos SAS', city: 'Guatapé' });

let catalog: FakeCatalogRepository;

beforeEach(() => {
  catalog = new FakeCatalogRepository({ plans: PLANS, publicAgencies: [agency], plansByAgency: { ag: PLANS } });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function setup(scope: PlanListScope) {
  const r = await renderHook(() => usePlanListViewModel({ catalog, scope, clock }));
  return r;
}

async function loaded(scope: PlanListScope = { kind: 'agency', agencyId: 'ag' }) {
  const r = await setup(scope);
  await act(() => r.result.current.load());
  return r;
}

const ids = (entries: readonly { plan: Plan }[]) => entries.map((e) => e.plan.id);

describe('una agencia', () => {
  test('antes de cargar: cargando, «Planes publicados» y sin planes ni consultas', async () => {
    const { result } = await setup({ kind: 'agency', agencyId: 'ag' });

    expect(result.current.loading).toBe(true);
    expect(result.current.title).toBe('Planes publicados');
    expect(result.current.subtitle).toBeNull();
    expect(result.current.entries).toEqual([]);
    expect(catalog.requestedAgencyIds).toEqual([]);
  });

  test('carga esa agencia: su nombre de subtítulo y sus planes por calificación («Mejor calificados»)', async () => {
    const { result } = await loaded();

    expect(catalog.requestedAgencyIds).toEqual(['ag']);
    expect(result.current.loading).toBe(false);
    expect(result.current.subtitle).toBe('Guatapé Destinos SAS');
    expect(ids(result.current.entries)).toEqual(['parapente', 'finde', 'penol']);
    expect(result.current.total).toBe(3);
    expect(result.current.sortLabel).toBe('Mejor calificados');
    expect(result.current.notFound).toBe(false);
  });

  test('chips: solo las categorías presentes, en el orden de las categorías; destinos sin repetir', async () => {
    const { result } = await loaded();

    expect(result.current.categories).toEqual([ExperienceCategory.adventure, ExperienceCategory.relax]);
    expect(result.current.destinations).toEqual(['El Peñol', 'Guatapé']);
  });

  test('una agencia que no existe (o no está habilitada) queda como no encontrada', async () => {
    const { result } = await loaded({ kind: 'agency', agencyId: 'otra' });

    expect(result.current.notFound).toBe(true);
    expect(result.current.entries).toEqual([]);
    expect(result.current.error).toBeNull();
  });
});

describe('buscar, elegir categoría y filtrar (en el cliente, sin volver a consultar)', () => {
  test('el texto filtra al escribir, sin tildes ni mayúsculas, en título, destino y resumen', async () => {
    const { result } = await loaded();

    await act(async () => result.current.setText('PENOL'));
    expect(ids(result.current.entries)).toEqual(['penol']);
    expect(result.current.text).toBe('PENOL');

    await act(async () => result.current.setText('guatape'));
    expect(ids(result.current.entries)).toEqual(['parapente', 'finde']);
    expect(catalog.requestedAgencyIds).toEqual(['ag']);
  });

  test('el chip elige la categoría; tocarlo otra vez o «Todos» vuelve a todos', async () => {
    const { result } = await loaded();

    await act(async () => result.current.toggleCategory(ExperienceCategory.adventure));
    expect(result.current.category).toBe(ExperienceCategory.adventure);
    expect(ids(result.current.entries)).toEqual(['parapente']);

    await act(async () => result.current.toggleCategory(ExperienceCategory.adventure));
    expect(result.current.category).toBeNull();
    expect(result.current.entries).toHaveLength(3);

    await act(async () => result.current.toggleCategory(ExperienceCategory.relax));
    await act(async () => result.current.toggleCategory(null));
    expect(result.current.category).toBeNull();
    expect(result.current.entries).toHaveLength(3);
  });

  test('los filtros de la hoja se aplican juntos y cuentan para la insignia', async () => {
    const { result } = await loaded();

    await act(() => result.current.applyFilters({ maxPrice: 400000, destination: 'Guatapé' }));

    expect(ids(result.current.entries)).toEqual(['parapente']);
    expect(result.current.activeFilterCount).toBe(2);
    expect(result.current.maxPrice).toBe(400000);
    expect(result.current.destination).toBe('Guatapé');
    expect(result.current.date).toBeNull();
  });

  test('la fecha deja los que tienen una salida reservable ese día', async () => {
    const { result } = await loaded();

    await act(() => result.current.applyFilters({ date: localDate(2026, 12, 3) }));
    expect(ids(result.current.entries)).toEqual(['penol']);

    await act(() => result.current.applyFilters({ date: localDate(2026, 11, 28) }));
    expect(result.current.entries).toEqual([]);
  });

  test('cada filtro se quita por separado (chips de filtros activos) y «Limpiar» los quita todos', async () => {
    const { result } = await loaded();
    await act(() => result.current.applyFilters({ maxPrice: 400000, destination: 'Guatapé', date: localDate(2026, 11, 29) }));

    await act(async () => result.current.setMaxPrice(null));
    expect(result.current.activeFilterCount).toBe(2);
    await act(async () => result.current.setDestination(null));
    await act(async () => result.current.setDate(null));
    expect(result.current.activeFilterCount).toBe(0);

    await act(() => result.current.applyFilters({ maxPrice: 400000 }));
    await act(() => result.current.clearFilters());
    expect(result.current.activeFilterCount).toBe(0);
    expect(result.current.entries).toHaveLength(3);
  });

  test('sin coincidencias la lista queda vacía pero el total no cambia («Sin resultados»)', async () => {
    const { result } = await loaded();

    await act(async () => result.current.setText('buceo'));

    expect(result.current.entries).toEqual([]);
    expect(result.current.total).toBe(3);
  });

  test('ninguno de estos cambios vuelve a consultar', async () => {
    const { result } = await loaded();

    await act(async () => result.current.setText('guatape'));
    await act(async () => result.current.toggleCategory(ExperienceCategory.relax));
    await act(() => result.current.applyFilters({ maxPrice: 500000 }));
    await act(async () => result.current.cycleSort());

    expect(catalog.requestedAgencyIds).toEqual(['ag']);
    expect(catalog.searches).toEqual([]);
  });
});

describe('orden cíclico', () => {
  test('Mejor calificados → Menor precio → Mayor precio → Mejor calificados', async () => {
    const { result } = await loaded();

    await act(async () => result.current.cycleSort());
    expect(result.current.sort).toBe('priceAsc');
    expect(result.current.sortLabel).toBe('Menor precio');
    expect(ids(result.current.entries)).toEqual(['penol', 'parapente', 'finde']);

    await act(async () => result.current.cycleSort());
    expect(result.current.sortLabel).toBe('Mayor precio');
    expect(ids(result.current.entries)).toEqual(['finde', 'parapente', 'penol']);

    await act(async () => result.current.cycleSort());
    expect(result.current.sort).toBe('featured');
    expect(result.current.sortLabel).toBe('Mejor calificados');
    expect(ids(result.current.entries)).toEqual(['parapente', 'finde', 'penol']);
  });

  test('el orden se combina con los filtros', async () => {
    const { result } = await loaded();

    await act(async () => result.current.toggleCategory(ExperienceCategory.relax));
    await act(async () => result.current.cycleSort());

    expect(ids(result.current.entries)).toEqual(['penol', 'finde']);
  });
});

describe('carga y errores', () => {
  test('error: mensaje para el usuario y detalle técnico; reintentar lo limpia', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await loaded();

    expect(result.current.error).toBe('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.errorDetails).toContain('sin red');
    expect(result.current.loading).toBe(false);

    catalog.failure = null;
    await act(() => result.current.load());
    expect(result.current.error).toBeNull();
    expect(result.current.errorDetails).toBeNull();
    expect(result.current.entries).toHaveLength(3);
  });

  test('un error al recargar conserva lo ya cargado', async () => {
    const { result } = await loaded();
    catalog.failure = new Error('sin red');

    await act(() => result.current.load());

    expect(result.current.error).not.toBeNull();
    expect(result.current.entries).toHaveLength(3);
    expect(result.current.subtitle).toBe('Guatapé Destinos SAS');
  });

  test('recargar conserva el texto, el chip, los filtros y el orden', async () => {
    const { result } = await loaded();
    await act(async () => result.current.setText('guatape'));
    await act(async () => result.current.toggleCategory(ExperienceCategory.relax));
    await act(async () => result.current.cycleSort());

    await act(() => result.current.load());

    expect(result.current.text).toBe('guatape');
    expect(result.current.category).toBe(ExperienceCategory.relax);
    expect(result.current.sort).toBe('priceAsc');
    expect(ids(result.current.entries)).toEqual(['finde']);
  });

  test('si al recargar ya no hay planes de la categoría o del destino elegidos, se sueltan', async () => {
    const { result } = await loaded();
    await act(async () => result.current.toggleCategory(ExperienceCategory.adventure));
    await act(() => result.current.applyFilters({ destination: 'El Peñol' }));
    catalog.plansByAgency.set('ag', [finde]);

    await act(() => result.current.load());

    expect(result.current.category).toBeNull();
    expect(result.current.destination).toBeNull();
    expect(ids(result.current.entries)).toEqual(['finde']);
  });
});

describe('una sección de Explorar', () => {
  test('«Para este fin de semana»: consulta el catálogo una vez, título, subtítulo calculado y cada plan con su salida', async () => {
    const { result } = await loaded({ kind: 'section', section: 'weekend' });

    expect(catalog.searches).toHaveLength(1);
    expect(catalog.requestedAgencyIds).toEqual([]);
    expect(result.current.title).toBe('Para este fin de semana');
    expect(result.current.subtitle).toBe('Salen el domingo 29 de noviembre');
    // El orden del carril: por el día de la salida y luego calificación.
    expect(ids(result.current.entries)).toEqual(['parapente', 'finde', 'penol']);
    expect(result.current.entries.map((e) => e.departure?.availableSpots)).toEqual([15, 22, 19]);
  });

  test('el primer orden es el del carril, con su nombre', async () => {
    const weekend = await loaded({ kind: 'section', section: 'weekend' });
    expect(weekend.result.current.sortLabel).toBe('Próxima salida');

    const mostBooked = await loaded({ kind: 'section', section: 'mostBooked' });
    expect(mostBooked.result.current.sortLabel).toBe('Más reservados');
    expect(ids(mostBooked.result.current.entries)).toEqual(['finde', 'parapente', 'penol']);

    const shortTrips = await loaded({ kind: 'section', section: 'shortTrips' });
    expect(shortTrips.result.current.sortLabel).toBe('Mejor calificados');
    expect(ids(shortTrips.result.current.entries)).toEqual(['penol']);

    const topRated = await loaded({ kind: 'section', section: 'topRated' });
    expect(topRated.result.current.sortLabel).toBe('Mejor calificados');
  });

  test('después del primero, el orden cíclico es el de siempre', async () => {
    const { result } = await loaded({ kind: 'section', section: 'mostBooked' });

    await act(async () => result.current.cycleSort());
    expect(result.current.sortLabel).toBe('Menor precio');
    await act(async () => result.current.cycleSort());
    expect(result.current.sortLabel).toBe('Mayor precio');
    await act(async () => result.current.cycleSort());
    expect(result.current.sortLabel).toBe('Más reservados');
  });

  test('una sección sin planes hoy no es un error: lista vacía con su título y sin subtítulo', async () => {
    catalog.plans = [penol];
    const { result } = await loaded({ kind: 'section', section: 'topRated' });

    expect(result.current.title).toBe('Mejor calificados');
    expect(result.current.subtitle).toBeNull();
    expect(result.current.entries).toEqual([]);
    expect(result.current.total).toBe(0);
    expect(result.current.notFound).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('las secciones se calculan con el reloj inyectado, no con el del dispositivo', async () => {
    jest.useFakeTimers({ now: new Date(2031, 0, 1) });
    try {
      const { result } = await loaded({ kind: 'section', section: 'weekend' });
      expect(result.current.subtitle).toBe('Salen el domingo 29 de noviembre');
    } finally {
      jest.useRealTimers();
    }
  });
});
