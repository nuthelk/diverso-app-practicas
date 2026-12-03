import { act, renderHook } from '@testing-library/react-native';

import { Agency, AgencySummary, AgencySort, ExperienceCategory, Plan, PlanStatus, RatingDistribution, VerificationStatus, type PublicReview } from '@/core';
import { LATEST_REVIEWS, useAgencyViewModel } from '@/features/agencies/view-models/useAgencyViewModel';
import { useAgenciesViewModel } from '@/features/agencies/view-models/useAgenciesViewModel';

import { FakeCatalogRepository, FakeReviews, testPlan, testReview } from '../../../support/fake-catalog-repository';
import { createGate, flushMicrotasks } from '../../../support/gate';

/**
 * View models de la pestaña «Agencias» y de la página de una agencia con un catálogo falso:
 * carga, vacío, error, orden (sin re-consultar) y protección tras desmontar. Port 1:1 de
 * `agencias_view_model_test.dart` y `agencia_view_model_test.dart`.
 */

const rutas = new AgencySummary({
  id: 'ag-rutas',
  name: 'Rutas de Antioquia Cultural',
  city: 'Medellín',
  planCount: 2,
  rating: 4.5,
  reviewsTotal: 2,
});
const eco = new AgencySummary({ id: 'ag-eco', name: 'EcoAndes Viajes', city: 'Envigado', planCount: 5 });
const cafe = new AgencySummary({
  id: 'ag-cafe',
  name: 'Café y Montaña Tours',
  city: 'Jardín',
  planCount: 3,
  rating: 5.0,
  reviewsTotal: 3,
});

let catalog: FakeCatalogRepository;
beforeEach(() => {
  catalog = new FakeCatalogRepository({
    publicAgencies: [rutas, eco, cafe],
    plansByAgency: { 'ag-rutas': [testPlan({ id: 'plan-1' }), testPlan({ id: 'plan-2' })] },
  });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

describe('AgenciesViewModel', () => {
  async function setup() {
    const loadingStates: boolean[] = [];
    let renders = 0;
    const r = await renderHook(() => {
      renders++;
      const vm = useAgenciesViewModel({ catalog });
      if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
      return vm;
    });
    return { ...r, loadingStates, renders: () => renders };
  }

  describe('carga', () => {
    test('antes de cargar: cargando y sin datos', async () => {
      const { result } = await setup();
      expect(result.current.loading).toBe(true);
      expect(result.current.agencies).toEqual([]);
      expect(result.current.hasAgencies).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.sort).toBe(AgencySort.score);
      expect(catalog.agencyQueries).toBe(0);
    });

    test('éxito: agencias, sin error, y notifica cargando → listo', async () => {
      const { result, loadingStates } = await setup();
      await act(() => result.current.load());

      expect(result.current.agencies).toHaveLength(3);
      expect(result.current.hasAgencies).toBe(true);
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.errorDetails).toBeNull();
      expect(loadingStates).toEqual([true, false]);
    });

    test('vacío: sin agencias y sin error (la vista muestra «Aún no hay agencias»)', async () => {
      catalog.publicAgencies = [];
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.agencies).toEqual([]);
      expect(result.current.hasAgencies).toBe(false);
      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBeNull();
    });

    test('error: mensaje para el usuario y detalle técnico, sin agencias', async () => {
      catalog.failure = new Error('sin red');
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.error).toBe('No pudimos cargar las agencias. Revisa tu conexión e intenta de nuevo.');
      expect(result.current.errorDetails).toContain('sin red');
      expect(result.current.agencies).toEqual([]);
      expect(result.current.loading).toBe(false);
    });

    test('reintentar tras un error: limpia el error y muestra las agencias', async () => {
      catalog.failure = new Error('sin red');
      const { result } = await setup();
      await act(() => result.current.load());
      catalog.failure = null;
      await act(() => result.current.load());

      expect(result.current.error).toBeNull();
      expect(result.current.errorDetails).toBeNull();
      expect(result.current.agencies).toHaveLength(3);
    });

    test('una recarga que falla conserva las agencias ya cargadas', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      catalog.failure = new Error('sin red');
      await act(() => result.current.load());

      expect(result.current.error).not.toBeNull();
      expect(result.current.agencies).toHaveLength(3);
    });

    test('la lista expuesta es de solo lectura', async () => {
      const { result } = await setup();
      await act(() => result.current.load());

      expect(() => (result.current.agencies as AgencySummary[]).push(eco)).toThrow();
    });
  });

  describe('orden', () => {
    test('por defecto, por puntaje: mayor primero y las «Nueva» al final', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      expect(ids(result.current.agencies)).toEqual(['ag-cafe', 'ag-rutas', 'ag-eco']);
    });

    test('más planes: de más a menos planes', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setSort(AgencySort.mostPlans));

      expect(result.current.sort).toBe(AgencySort.mostPlans);
      expect(ids(result.current.agencies)).toEqual(['ag-eco', 'ag-cafe', 'ag-rutas']);
    });

    test('nombre: alfabético sin tildes ni mayúsculas', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setSort(AgencySort.name));

      expect(ids(result.current.agencies)).toEqual(['ag-cafe', 'ag-eco', 'ag-rutas']);
    });

    test('cambiar el orden notifica y no vuelve a consultar', async () => {
      const { result, renders } = await setup();
      await act(() => result.current.load());
      const before = renders();

      await act(() => result.current.setSort(AgencySort.name));

      expect(renders()).toBe(before + 1);
      expect(catalog.agencyQueries).toBe(1);
    });

    test('elegir el orden que ya está activo no notifica', async () => {
      const { result, renders } = await setup();
      await act(() => result.current.load());
      const before = renders();

      await act(() => result.current.setSort(AgencySort.score));

      expect(renders()).toBe(before);
    });

    test('el orden elegido se conserva al recargar', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setSort(AgencySort.name));
      await act(() => result.current.load());

      expect(result.current.sort).toBe(AgencySort.name);
      expect(ids(result.current.agencies)).toEqual(['ag-cafe', 'ag-eco', 'ag-rutas']);
    });
  });

  describe('búsqueda (L28)', () => {
    test('antes de buscar: sin texto, todas y el total de la lista', async () => {
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.query).toBe('');
      expect(result.current.searching).toBe(false);
      expect(result.current.total).toBe(3);
      expect(result.current.noMatches).toBe(false);
    });

    test('filtra al escribir, en memoria (sin volver a consultar), por nombre y municipio sin tildes', async () => {
      const { result } = await setup();
      await act(() => result.current.load());

      await act(() => result.current.setQuery('jardin'));
      expect(ids(result.current.agencies)).toEqual(['ag-cafe']);
      expect(result.current.searching).toBe(true);
      expect(result.current.total).toBe(3);

      await act(() => result.current.setQuery('VIAJES'));
      expect(ids(result.current.agencies)).toEqual(['ag-eco']);
      expect(catalog.agencyQueries).toBe(1);
    });

    test('se combina con el orden elegido, en los dos sentidos', async () => {
      const { result } = await setup();
      await act(() => result.current.load());

      // «an» está en las tres: Rutas de ANtioquia, EcoANdes y MontAÑa (sin tilde, «montana»).
      await act(() => result.current.setQuery('an'));
      expect(ids(result.current.agencies)).toEqual(['ag-cafe', 'ag-rutas', 'ag-eco']);
      await act(() => result.current.setSort(AgencySort.mostPlans));
      expect(ids(result.current.agencies)).toEqual(['ag-eco', 'ag-cafe', 'ag-rutas']);
      await act(() => result.current.setQuery('rutas'));
      expect(ids(result.current.agencies)).toEqual(['ag-rutas']);
      await act(() => result.current.setQuery(''));
      expect(ids(result.current.agencies)).toEqual(['ag-eco', 'ag-cafe', 'ag-rutas']);
    });

    test('sin coincidencias: lista vacía y `noMatches` (no es «Aún no hay agencias»)', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setQuery('xyz'));

      expect(result.current.agencies).toEqual([]);
      expect(result.current.hasAgencies).toBe(true);
      expect(result.current.noMatches).toBe(true);
    });

    test('`clearQuery` vuelve a todas, en el orden elegido', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setSort(AgencySort.name));
      await act(() => result.current.setQuery('xyz'));

      await act(() => result.current.clearQuery());

      expect(result.current.query).toBe('');
      expect(result.current.noMatches).toBe(false);
      expect(ids(result.current.agencies)).toEqual(['ag-cafe', 'ag-eco', 'ag-rutas']);
    });

    test('solo espacios no es buscar (todas, sin «N de M»)', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setQuery('   '));

      expect(result.current.searching).toBe(false);
      expect(result.current.agencies).toHaveLength(3);
    });

    test('lo escrito antes de que lleguen las agencias se aplica al llegar, y sobrevive a una recarga', async () => {
      const { result } = await setup();
      await act(() => result.current.setQuery('medellin'));
      await act(() => result.current.load());
      expect(ids(result.current.agencies)).toEqual(['ag-rutas']);

      await act(() => result.current.load());
      expect(ids(result.current.agencies)).toEqual(['ag-rutas']);
    });

    test('escribir lo mismo no notifica', async () => {
      const { result, renders } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setQuery('rutas'));
      const before = renders();

      await act(() => result.current.setQuery('rutas'));

      expect(renders()).toBe(before);
    });

    test('la lista filtrada también es de solo lectura', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      await act(() => result.current.setQuery('rutas'));

      expect(() => (result.current.agencies as AgencySummary[]).push(eco)).toThrow();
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
});

describe('AgencyViewModel', () => {
  let reviews: FakeReviews;
  beforeEach(() => {
    reviews = new FakeReviews([], {
      byAgency: {
        'ag-rutas': [
          testReview({ id: 'r1', planId: 'plan-1', rating: 5 }),
          testReview({ id: 'r2', planId: 'plan-2', rating: 4 }),
          testReview({ id: 'r3', planId: 'plan-1', rating: 5 }),
          testReview({ id: 'r4', planId: 'plan-2', rating: 1 }),
        ],
      },
      distributions: { 'ag-rutas': new RatingDistribution({ 5: 2, 4: 1, 1: 1 }) },
    });
  });

  async function setup(agencyId = 'ag-rutas') {
    const loadingStates: boolean[] = [];
    const r = await renderHook(() => {
      const vm = useAgencyViewModel({ catalog, reviews, agencyId });
      if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
      return vm;
    });
    return { ...r, loadingStates };
  }

  test('antes de cargar: cargando y sin datos', async () => {
    const { result } = await setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.agency).toBeNull();
    expect(result.current.plans).toEqual([]);
    expect(result.current.notFound).toBe(false);
    expect(result.current.error).toBeNull();
    expect(catalog.requestedAgencyIds).toEqual([]);
  });

  test('éxito: la agencia y sus planes, pedidos por id, y notifica cargando → listo', async () => {
    const { result, loadingStates } = await setup();
    await act(() => result.current.load());

    expect(result.current.agency?.id).toBe('ag-rutas');
    expect(ids(result.current.plans)).toEqual(['plan-1', 'plan-2']);
    expect(result.current.notFound).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.errorDetails).toBeNull();
    expect(catalog.requestedAgencyIds).toEqual(['ag-rutas']);
    expect(loadingStates).toEqual([true, false]);
  });

  describe('rntNumber (tarjeta «Agencia verificada · Registro Nacional de Turismo {rnt}»)', () => {
    // `agencias_publicas` no trae el RNT; los planes embebidos sí (`plans[0].agency`).
    const withAgency = (id: string, rntNumber: string) =>
      new Plan({
        id,
        agencyId: 'ag-rutas',
        title: id,
        destination: 'Guatapé',
        category: ExperienceCategory.culture,
        priceCop: 100000,
        status: PlanStatus.published,
        agency: new Agency({
          id: 'ag-rutas',
          name: 'Rutas de Antioquia Cultural',
          rntNumber,
          commercialRegistration: '999',
          verificationStatus: VerificationStatus.verified,
        }),
      });

    test('antes de cargar es null', async () => {
      const { result } = await setup();
      expect(result.current.rntNumber).toBeNull();
    });

    test('sale de la agencia embebida en el primer plan', async () => {
      catalog.plansByAgency.set('ag-rutas', [withAgency('plan-1', '71932'), withAgency('plan-2', '71932')]);
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.rntNumber).toBe('71932');
    });

    test('si el primer plan no trae la agencia (o trae el RNT vacío), usa el siguiente que sí', async () => {
      catalog.plansByAgency.set('ag-rutas', [testPlan({ id: 'plan-1' }), withAgency('plan-2', ''), withAgency('plan-3', '55120')]);
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.rntNumber).toBe('55120');
    });

    test('sin planes o sin agencia embebida es null (la tarjeta no inventa un número)', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      expect(result.current.rntNumber).toBeNull();

      catalog.plansByAgency.clear();
      await act(() => result.current.load());
      expect(result.current.rntNumber).toBeNull();
    });
  });

  test('agencia sin planes publicados: existe y la lista está vacía', async () => {
    catalog.plansByAgency.clear();
    const { result } = await setup();
    await act(() => result.current.load());

    expect(result.current.agency).not.toBeNull();
    expect(result.current.plans).toEqual([]);
    expect(result.current.notFound).toBe(false);
  });

  test('agencia que no existe o no está habilitada: notFound, sin error', async () => {
    const { result } = await setup('ag-fantasma');
    await act(() => result.current.load());

    expect(result.current.notFound).toBe(true);
    expect(result.current.agency).toBeNull();
    expect(result.current.plans).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  test('error: mensaje para el usuario y detalle técnico, sin agencia', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());

    expect(result.current.error).toBe('No pudimos cargar la agencia. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.errorDetails).toContain('sin red');
    expect(result.current.agency).toBeNull();
    expect(result.current.notFound).toBe(false);
    expect(result.current.loading).toBe(false);
  });

  test('reintentar tras un error: limpia el error y muestra la agencia', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());
    catalog.failure = null;
    await act(() => result.current.load());

    expect(result.current.error).toBeNull();
    expect(result.current.errorDetails).toBeNull();
    expect(result.current.agency?.id).toBe('ag-rutas');
  });

  test('una recarga que falla conserva la agencia ya cargada', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    catalog.failure = new Error('sin red');
    await act(() => result.current.load());

    expect(result.current.error).not.toBeNull();
    expect(result.current.agency?.id).toBe('ag-rutas');
    expect(result.current.plans).toHaveLength(2);
  });

  test('la lista de planes expuesta es de solo lectura', async () => {
    const { result } = await setup();
    await act(() => result.current.load());

    expect(() => (result.current.plans as Plan[]).push(testPlan())).toThrow();
  });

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

  describe('reseñas de la agencia', () => {
    const reviewIds = (xs: readonly PublicReview[]) => xs.map((x) => x.id);

    test('antes de cargar: sin reseñas ni distribución, y nada pedido', async () => {
      const { result } = await setup();
      expect(result.current.latestReviews).toEqual([]);
      expect(result.current.ratingDistribution).toBeNull();
      expect(result.current.reviewsError).toBe(false);
      expect(reviews.agencyQueries).toEqual([]);
      expect(reviews.distributionQueries).toEqual([]);
    });

    test(`con reseñas: las ${LATEST_REVIEWS} más recientes (de todos sus planes) y la distribución, de esa agencia`, async () => {
      expect(LATEST_REVIEWS).toBe(3);
      const { result } = await setup();
      await act(() => result.current.load());

      expect(reviews.agencyQueries).toEqual([{ agencyId: 'ag-rutas', planId: null, limit: 3, offset: 0 }]);
      expect(reviews.distributionQueries).toEqual(['ag-rutas']);
      expect(reviewIds(result.current.latestReviews)).toEqual(['r1', 'r2', 'r3']);
      expect(result.current.ratingDistribution?.buckets.map((b) => b.count)).toEqual([2, 1, 0, 0, 1]);
      expect(result.current.reviewsLoading).toBe(false);
      expect(result.current.reviewsError).toBe(false);
    });

    test('la cabecera no espera a las reseñas: la agencia se muestra y las reseñas siguen en camino', async () => {
      const { result } = await setup();
      const gate = (reviews.gate = createGate());
      let pending!: Promise<void>;
      await act(async () => {
        pending = result.current.load();
        await flushMicrotasks();
      });

      expect(result.current.agency?.id).toBe('ag-rutas');
      expect(result.current.loading).toBe(false);
      expect(result.current.reviewsLoading).toBe(true);
      expect(result.current.latestReviews).toEqual([]);

      await act(async () => {
        gate.resolve();
        await pending;
      });
      expect(result.current.reviewsLoading).toBe(false);
      expect(reviewIds(result.current.latestReviews)).toEqual(['r1', 'r2', 'r3']);
    });

    test('una agencia sin reseñas no las pide', async () => {
      const { result } = await setup('ag-eco');
      await act(() => result.current.load());

      expect(result.current.agency?.id).toBe('ag-eco');
      expect(reviews.agencyQueries).toEqual([]);
      expect(reviews.distributionQueries).toEqual([]);
      expect(result.current.reviewsLoading).toBe(false);
      expect(result.current.reviewsError).toBe(false);
    });

    test('si fallan las reseñas, la agencia queda igual (sin error general) y la sección marca su error', async () => {
      reviews.failure = new Error('sin red');
      const { result } = await setup();
      await act(() => result.current.load());

      expect(result.current.agency?.id).toBe('ag-rutas');
      expect(result.current.error).toBeNull();
      expect(result.current.reviewsError).toBe(true);
      expect(result.current.reviewsLoading).toBe(false);
      expect(result.current.latestReviews).toEqual([]);
      expect(result.current.ratingDistribution).toBeNull();
    });

    test('`retryReviews` vuelve a pedir solo las reseñas y limpia el error', async () => {
      reviews.failure = new Error('sin red');
      const { result } = await setup();
      await act(() => result.current.load());
      reviews.failure = null;
      await act(() => result.current.retryReviews());

      expect(catalog.requestedAgencyIds).toEqual(['ag-rutas']);
      expect(reviews.agencyQueries).toHaveLength(2);
      expect(result.current.reviewsError).toBe(false);
      expect(reviewIds(result.current.latestReviews)).toEqual(['r1', 'r2', 'r3']);
    });

    test('recargar vuelve a pedirlas; si la recarga falla, se quedan las ya cargadas', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      reviews.failure = new Error('sin red');
      await act(() => result.current.load());

      expect(reviews.agencyQueries).toHaveLength(2);
      expect(reviewIds(result.current.latestReviews)).toEqual(['r1', 'r2', 'r3']);
      expect(result.current.ratingDistribution).not.toBeNull();
      expect(result.current.reviewsError).toBe(false);
    });

    test('la lista expuesta es de solo lectura', async () => {
      const { result } = await setup();
      await act(() => result.current.load());
      expect(() => (result.current.latestReviews as PublicReview[]).push(testReview())).toThrow();
    });

    test('unas reseñas que llegan después de desmontar no lanzan', async () => {
      const { result, unmount } = await setup();
      const gate = (reviews.gate = createGate());
      let pending!: Promise<void>;
      await act(async () => {
        pending = result.current.load();
        await flushMicrotasks();
      });
      await unmount();
      gate.resolve();
      await expect(pending).resolves.toBeUndefined();
    });
  });
});
