import { act, renderHook } from '@testing-library/react-native';

import { ExperienceCategory, CatalogSort, localDate, Plan, PlanDate, PlanStatus, utcDate } from '@/core';
import { clearCompared, compareSelection, toggleCompared } from '@/features/catalog/compare-selection';
import { MAX_COMPARE, useCatalogViewModel } from '@/features/catalog/view-models/useCatalogViewModel';

import { FakeCatalogRepository, testPlan } from '../../../support/fake-catalog-repository';
import { createGate } from '../../../support/gate';

/**
 * `useCatalogViewModel` con un catálogo falso: carga, error, vacío, filtros (una sola consulta por
 * comando), selección para comparar y protección tras desmontar. Port 1:1 de
 * `catalog_view_model_test.dart`.
 */

let catalog: FakeCatalogRepository;

beforeEach(() => {
  // La selección para comparar vive toda la sesión (no se vacía al desmontar Explorar).
  clearCompared();
  catalog = new FakeCatalogRepository({
    plans: [testPlan({ id: 'a' }), testPlan({ id: 'b' }), testPlan({ id: 'c' })],
    availableDestinations: ['Guatapé', 'Jardín'],
  });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

/** Monta el hook y registra la secuencia de `cargando` que ve la vista (sus «notificaciones»). */
async function setup() {
  const loadingStates: boolean[] = [];
  const r = await renderHook(() => {
    const vm = useCatalogViewModel({ catalog });
    if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
    return vm;
  });
  return { ...r, loadingStates };
}

const ids = (plans: readonly { id: string }[]) => plans.map((p) => p.id);

describe('carga', () => {
  test('antes de cargar: cargando y sin datos', async () => {
    const { result } = await setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.plans).toEqual([]);
    expect(result.current.destinations).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(catalog.searches).toEqual([]);
  });

  test('éxito: planes y destinos, sin error, y notifica cargando → listo', async () => {
    const { result, loadingStates } = await setup();
    loadingStates.length = 0;

    await act(() => result.current.load());

    expect(ids(result.current.plans)).toEqual(['a', 'b', 'c']);
    expect(result.current.destinations).toEqual(['Guatapé', 'Jardín']);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.errorDetails).toBeNull();
    // Arranca en `true`: el primer cambio que ve la vista es el paso a «listo».
    expect(loadingStates).toEqual([false]);
  });

  test('vacío: sin planes y sin error (la vista muestra «Sin resultados»)', async () => {
    catalog.plans = [];
    const { result } = await setup();

    await act(() => result.current.load());

    expect(result.current.plans).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  test('error: mensaje para el usuario y detalle técnico; conserva lo anterior', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    catalog.failure = new Error('sin red');

    await act(() => result.current.load());

    expect(result.current.error).toBe('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.errorDetails).toContain('sin red');
    expect(result.current.loading).toBe(false);
    expect(ids(result.current.plans)).toEqual(['a', 'b', 'c']);
  });

  test('reintentar tras un error limpia el error', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());
    expect(result.current.error).not.toBeNull();
    catalog.failure = null;

    await act(() => result.current.load());

    expect(result.current.error).toBeNull();
    expect(result.current.errorDetails).toBeNull();
    expect(result.current.plans).toHaveLength(3);
  });

  test('si falla `destinos` falla toda la carga (se piden en serie)', async () => {
    const { result } = await setup();
    const destinationsSpy = jest.spyOn(catalog, 'destinations').mockRejectedValue(new Error('sin red'));

    await act(() => result.current.load());

    expect(destinationsSpy).toHaveBeenCalledTimes(1);
    expect(result.current.error).not.toBeNull();
  });
});

describe('filtros', () => {
  test('buscar envía el texto escrito; escribir solo no consulta', async () => {
    const { result } = await setup();
    await act(() => result.current.load());

    await act(() => result.current.setText('guatape'));
    expect(result.current.text).toBe('guatape');
    expect(catalog.searches).toHaveLength(1);

    await act(() => result.current.search());
    expect(catalog.searches).toHaveLength(2);
    expect(catalog.searches.at(-1)!.text).toBe('guatape');
  });

  test('toggleCategory selecciona y, con la misma, deselecciona', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleCategory(ExperienceCategory.adventure));
    expect(result.current.category).toBe(ExperienceCategory.adventure);
    expect(catalog.searches.at(-1)!.category).toBe(ExperienceCategory.adventure);

    await act(() => result.current.toggleCategory(ExperienceCategory.adventure));
    expect(result.current.category).toBeNull();
    expect(catalog.searches.at(-1)!.category).toBeNull();
  });

  test('applyFilters: destino, precio y fecha con UNA sola consulta', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    const date = new Date(2026, 11, 24);

    await act(() => result.current.applyFilters({ destination: 'Guatapé', maxPrice: 150000, date }));

    expect(catalog.searches).toHaveLength(2);
    expect(catalog.destinationQueries).toBe(2);
    const filters = catalog.searches.at(-1)!;
    expect(filters.destination).toBe('Guatapé');
    expect(filters.maxPrice).toBe(150000);
    expect(filters.date).toEqual(date);
    expect(result.current.destination).toBe('Guatapé');
    expect(result.current.maxPrice).toBe(150000);
    expect(result.current.date).toEqual(date);
    expect(result.current.activeFilterCount).toBe(3);
  });

  test('applyFilters sin valores quita los tres filtros, también con una consulta', async () => {
    const { result } = await setup();
    await act(() => result.current.applyFilters({ destination: 'Guatapé', maxPrice: 1, date: new Date(2026, 11, 24) }));
    const before = catalog.searches.length;

    await act(() => result.current.applyFilters());

    expect(catalog.searches).toHaveLength(before + 1);
    expect(result.current.activeFilterCount).toBe(0);
    expect(result.current.destination).toBeNull();
  });

  test('applyFilters notifica una sola carga (cargando → listo)', async () => {
    const { result, loadingStates } = await setup();
    await act(() => result.current.load());
    loadingStates.length = 0;
    const gate = (catalog.gate = createGate());

    let applying!: Promise<void>;
    await act(async () => {
      applying = result.current.applyFilters({ destination: 'Jardín' });
    });
    await act(async () => {
      gate.resolve();
      await applying;
    });

    expect(loadingStates).toEqual([true, false]);
  });

  test('PRESERVE: setDestination, setMaxPrice, setDate y clearFilters consultan una vez', async () => {
    const { result } = await setup();
    await act(() => result.current.setDestination('Jardín'));
    expect(catalog.searches.at(-1)!.destination).toBe('Jardín');
    await act(() => result.current.setMaxPrice(90000));
    expect(catalog.searches.at(-1)!.maxPrice).toBe(90000);
    await act(() => result.current.setDate(new Date(2026, 11, 1)));
    expect(catalog.searches.at(-1)!.date).toEqual(new Date(2026, 11, 1));
    expect(catalog.searches).toHaveLength(3);
    expect(result.current.activeFilterCount).toBe(3);

    await act(() => result.current.clearFilters());

    expect(catalog.searches).toHaveLength(4);
    expect(result.current.activeFilterCount).toBe(0);
  });

  test('setSort consulta con el nuevo orden', async () => {
    const { result } = await setup();
    await act(() => result.current.setSort(CatalogSort.priceAsc));

    expect(result.current.sort).toBe(CatalogSort.priceAsc);
    expect(catalog.searches.at(-1)!.sort).toBe(CatalogSort.priceAsc);
  });

  test('filtrosActivos no cuenta la categoría ni el texto', async () => {
    const { result } = await setup();
    await act(() => result.current.setText('café'));
    await act(() => result.current.toggleCategory(ExperienceCategory.relax));
    expect(result.current.activeFilterCount).toBe(0);
  });
});

describe('selección para comparar', () => {
  test(`agrega, quita y respeta el máximo de ${MAX_COMPARE}`, async () => {
    catalog.plans = ['a', 'b', 'c', 'd'].map((id) => testPlan({ id }));
    const { result } = await setup();
    await act(() => result.current.load());
    const [a, b, c, d] = result.current.plans;

    await act(() => {
      result.current.toggleCompare(a!);
      result.current.toggleCompare(b!);
      result.current.toggleCompare(c!);
      result.current.toggleCompare(d!);
    });

    expect(ids(result.current.selection)).toEqual(['a', 'b', 'c']);
    expect(result.current.isComparing(d!)).toBe(false);

    await act(() => result.current.toggleCompare(b!));
    expect(ids(result.current.selection)).toEqual(['a', 'c']);
    expect(result.current.isComparing(b!)).toBe(false);

    await act(() => result.current.clearCompare());
    expect(result.current.selection).toEqual([]);
  });

  test('al recargar se descartan los seleccionados que ya no aparecen', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    await act(() => {
      result.current.toggleCompare(result.current.plans[0]!);
      result.current.toggleCompare(result.current.plans[1]!);
    });
    catalog.plans = [testPlan({ id: 'b' })];

    await act(() => result.current.load());

    expect(ids(result.current.selection)).toEqual(['b']);
  });

  test('es la misma selección que usa la ficha del plan (se comparte entre pantallas)', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    const first = result.current.plans[0]!;

    // La ficha agrega el plan desde su botón de vidrio.
    await act(() => {
      toggleCompared(first);
    });

    expect(ids(result.current.selection)).toEqual([first.id]);
    expect(result.current.isComparing(first)).toBe(true);
    expect(compareSelection()).toEqual(result.current.selection);
  });

  test('Explorar no la vacía al desmontarse: la dueña es la sesión (T11)', async () => {
    const { result, unmount } = await setup();
    await act(() => result.current.load());
    await act(() => result.current.toggleCompare(result.current.plans[0]!));

    await unmount();

    expect(ids(compareSelection())).toEqual(['a']);
  });

  test('una consulta con categoría no suelta los elegidos que quedan fuera de los resultados (T11)', async () => {
    catalog.plans = [testPlan({ id: 'a' }), testPlan({ id: 'b' })];
    const { result } = await setup();
    await act(() => result.current.load());
    await act(() => {
      result.current.toggleCompare(result.current.plans[0]!);
      result.current.toggleCompare(result.current.plans[1]!);
    });
    // Con el chip, el servidor devuelve solo «b» (con datos nuevos): «a» no se despublicó, quedó afuera.
    catalog.plans = [testPlan({ id: 'b', title: 'Título nuevo' })];

    await act(() => result.current.toggleCategory(ExperienceCategory.relax));

    expect(ids(result.current.selection)).toEqual(['a', 'b']);
    expect(result.current.selection[1]!.title).toBe('Título nuevo');
  });
});

describe('secciones y modo (D-e)', () => {
  /** Jueves 26 de noviembre de 2026, 12:00 en Bogotá; el sábado 28 y el domingo 29 son el fin de semana. */
  const thursday = utcDate(2026, 11, 26, 17);
  const weekendPlan = (id: string, day = 29) =>
    new Plan({
      id,
      agencyId: 'ag',
      title: `Plan ${id}`,
      destination: 'Guatapé',
      category: ExperienceCategory.nature,
      priceCop: 100000,
      status: PlanStatus.published,
      departureMinutes: 7 * 60,
      averageRating: 4.5,
      reviewsCount: 4,
      dates: [new PlanDate({ id: `${id}-d`, planId: id, date: localDate(2026, 11, day), totalSpots: 20, availableSpots: 9 })],
    });

  async function setupWithClock(now: { current: Date }) {
    const r = await renderHook(() => useCatalogViewModel({ catalog, clock: () => now.current }));
    return r;
  }

  const sectionKeys = (sections: readonly { key: string }[]) => sections.map((s) => s.key);

  test('sin cargar no hay secciones; al cargar salen de los planes con el reloj de la carga', async () => {
    catalog.plans = [weekendPlan('a')];
    const { result } = await setupWithClock({ current: thursday });
    expect(result.current.sections).toEqual([]);

    await act(() => result.current.load());

    expect(sectionKeys(result.current.sections)).toEqual(['weekend', 'mostBooked', 'categories']);
  });

  test('al recargar se recalculan con los planes nuevos y la hora nueva', async () => {
    const now = { current: thursday };
    catalog.plans = [weekendPlan('a')];
    const { result } = await setupWithClock(now);
    await act(() => result.current.load());
    expect(sectionKeys(result.current.sections)).toContain('weekend');

    // El lunes siguiente esa salida ya pasó: el plan no entra en ninguna sección.
    now.current = utcDate(2026, 11, 30, 17);
    await act(() => result.current.load());
    expect(result.current.sections).toEqual([]);

    // Sale el jueves 3 de diciembre: reservable, pero no este fin de semana.
    catalog.plans = [weekendPlan('b', 30 + 3)];
    await act(() => result.current.load());
    expect(sectionKeys(result.current.sections)).toEqual(['mostBooked', 'categories']);
  });

  test('comparar no recalcula las secciones (misma referencia para las listas memorizadas)', async () => {
    catalog.plans = [weekendPlan('a'), weekendPlan('b')];
    const { result } = await setupWithClock({ current: thursday });
    await act(() => result.current.load());
    const before = result.current.sections;

    await act(() => result.current.toggleCompare(result.current.plans[0]!));

    expect(result.current.sections).toBe(before);
    expect(result.current.compareIds).toEqual(['a']);
  });

  test('arranca en «sections»; escribir sin buscar no cambia el modo', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    expect(result.current.mode).toBe('sections');

    await act(() => result.current.setText('guatape'));

    expect(result.current.mode).toBe('sections');
  });

  test('buscar con texto pasa a «results»; borrar y buscar vuelve a «sections»', async () => {
    const { result } = await setup();
    await act(() => result.current.setText('guatape'));
    await act(() => result.current.search());
    expect(result.current.mode).toBe('results');

    await act(() => result.current.setText(''));
    await act(() => result.current.search());

    expect(result.current.mode).toBe('sections');
  });

  test('un texto sin nada que buscar (espacios, comodines) no es una búsqueda', async () => {
    const { result } = await setup();
    await act(() => result.current.setText('  %  '));
    await act(() => result.current.search());

    expect(result.current.mode).toBe('sections');
  });

  test('una categoría pasa a «results»; tocarla de nuevo o elegir «Todos» vuelve a «sections»', async () => {
    const { result } = await setup();
    await act(() => result.current.toggleCategory(ExperienceCategory.culture));
    expect(result.current.mode).toBe('results');
    await act(() => result.current.toggleCategory(ExperienceCategory.culture));
    expect(result.current.mode).toBe('sections');

    await act(() => result.current.selectCategory(ExperienceCategory.relax));
    expect(result.current.category).toBe(ExperienceCategory.relax);
    expect(result.current.mode).toBe('results');
    await act(() => result.current.selectCategory(null));
    expect(result.current.category).toBeNull();
    expect(result.current.mode).toBe('sections');
  });

  test('selectCategory con la que ya está elegida no vuelve a consultar', async () => {
    const { result } = await setup();
    await act(() => result.current.selectCategory(ExperienceCategory.relax));
    const before = catalog.searches.length;

    await act(() => result.current.selectCategory(ExperienceCategory.relax));
    await act(() => result.current.selectCategory(ExperienceCategory.relax));

    expect(catalog.searches).toHaveLength(before);
    expect(catalog.searches.at(-1)!.category).toBe(ExperienceCategory.relax);
  });

  test('un filtro de la hoja pasa a «results»; quitarlos vuelve a «sections»', async () => {
    const { result } = await setup();
    await act(() => result.current.applyFilters({ maxPrice: 200000 }));
    expect(result.current.mode).toBe('results');

    await act(() => result.current.clearFilters());

    expect(result.current.mode).toBe('sections');
  });

  test('cycleSort: Mejor calificados → Menor precio → Mayor precio → Mejor calificados, consultando cada vez', async () => {
    const { result } = await setup();
    const sorts: CatalogSort[] = [];
    for (let i = 0; i < 3; i++) {
      await act(() => result.current.cycleSort());
      sorts.push(result.current.sort);
      expect(catalog.searches.at(-1)!.sort).toBe(result.current.sort);
    }

    expect(sorts).toEqual([CatalogSort.priceAsc, CatalogSort.priceDesc, CatalogSort.rating]);
  });
});

describe('desmontar (dispose)', () => {
  test('una carga que termina después de desmontar no lanza', async () => {
    const { result, unmount } = await setup();
    const gate = (catalog.gate = createGate());
    const pending = result.current.load();

    await unmount();
    gate.resolve();

    await expect(pending).resolves.toBeUndefined();
  });

  test('un error tardío después de desmontar tampoco lanza', async () => {
    const { result, unmount } = await setup();
    const gate = (catalog.gate = createGate());
    catalog.failure = new Error('sin red');
    const pending = result.current.load();

    await unmount();
    gate.resolve();

    await expect(pending).resolves.toBeUndefined();
  });
});
