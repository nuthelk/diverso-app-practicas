import { act, renderHook } from '@testing-library/react-native';

import { AgencySummary, type PublicReview } from '@/core';
import { REVIEWS_PAGE_SIZE, useAgencyReviewsViewModel } from '@/features/agencies/view-models/useAgencyReviewsViewModel';

import { FakeCatalogRepository, FakeReviews, testPlan, testReview } from '../../../support/fake-catalog-repository';
import { createGate, flushMicrotasks } from '../../../support/gate';

/**
 * `useAgencyReviewsViewModel` (`/agencia/:id/resenas`): la agencia y la primera página de sus reseñas a
 * la vez, los filtros por plan (solo los planes con reseñas), «Cargar más» con `p_desde`, vacío,
 * errores y respuestas tardías. Repositorios falsos.
 */

const agency = new AgencySummary({ id: 'ag-1', name: 'Guatapé Destinos SAS', city: 'Guatapé', rating: 4.6, reviewsTotal: 25 });
const PLANS = [
  testPlan({ id: 'p-3', title: 'El Peñol de noche', reviewsCount: 0 }),
  testPlan({ id: 'p-2', title: 'Malecón y lancha', reviewsCount: 3 }),
  testPlan({ id: 'p-1', title: 'Guatapé clásico', reviewsCount: 22 }),
];
/** 25 reseñas, más recientes primero: r-01…r-25; las r-08, r-16 y r-24 son de p-2, el resto de p-1. */
const ALL: PublicReview[] = Array.from({ length: 25 }, (_, i) => {
  const n = String(i + 1).padStart(2, '0');
  return testReview({ id: `r-${n}`, planId: (i + 1) % 8 === 0 ? 'p-2' : 'p-1' });
});

let catalog: FakeCatalogRepository;
let reviews: FakeReviews;

beforeEach(() => {
  catalog = new FakeCatalogRepository({ publicAgencies: [agency], plansByAgency: { 'ag-1': PLANS } });
  reviews = new FakeReviews([], { byAgency: { 'ag-1': ALL } });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

async function setup(agencyId = 'ag-1') {
  return renderHook(() => useAgencyReviewsViewModel({ catalog, reviews, agencyId }));
}

async function loaded(agencyId = 'ag-1') {
  const r = await setup(agencyId);
  await act(() => r.result.current.load());
  return r;
}

test(`páginas de ${REVIEWS_PAGE_SIZE}`, () => {
  expect(REVIEWS_PAGE_SIZE).toBe(20);
});

describe('carga', () => {
  test('antes de cargar: cargando, sin agencia ni reseñas, y nada pedido', async () => {
    const { result } = await setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.agency).toBeNull();
    expect(result.current.items).toEqual([]);
    expect(catalog.requestedAgencyIds).toEqual([]);
    expect(reviews.agencyQueries).toEqual([]);
  });

  test('pide a la vez la agencia y la primera página de todas sus reseñas', async () => {
    const { result } = await setup();
    const gate = (catalog.gate = createGate());
    let pending!: Promise<void>;
    await act(async () => {
      pending = result.current.load();
      await flushMicrotasks();
    });
    // La agencia todavía no llegó y las reseñas ya se pidieron.
    expect(reviews.agencyQueries).toEqual([{ agencyId: 'ag-1', planId: null, limit: 20, offset: 0 }]);
    await act(async () => {
      gate.resolve();
      await pending;
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.agency?.name).toBe('Guatapé Destinos SAS');
    expect(result.current.items).toHaveLength(20);
    expect(ids(result.current.items).slice(0, 2)).toEqual(['r-01', 'r-02']);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.selectedPlanId).toBeNull();
    expect(result.current.showPlanLink).toBe(true);
    expect(result.current.error).toBeNull();
  });

  test('si falla la agencia: mensaje para el usuario y detalle técnico; reintentar (load) lo arregla', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await loaded();

    expect(result.current.error).toBe('No pudimos cargar las reseñas. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.errorDetails).toBe('Error: sin red');
    expect(result.current.agency).toBeNull();
    expect(result.current.loading).toBe(false);

    catalog.failure = null;
    await act(() => result.current.load());
    expect(result.current.error).toBeNull();
    expect(result.current.agency).not.toBeNull();
    expect(result.current.items).toHaveLength(20);
  });

  test('si solo fallan las reseñas, la agencia llega igual (cabecera y filtros) y el error queda para la lista', async () => {
    reviews.failure = new Error('sin red');
    const { result } = await loaded();

    expect(result.current.agency?.name).toBe('Guatapé Destinos SAS');
    expect(result.current.filters).toHaveLength(3);
    expect(result.current.items).toEqual([]);
    expect(result.current.error).toBe('No pudimos cargar las reseñas. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.hasMore).toBe(false);

    reviews.failure = null;
    await act(() => result.current.load());
    expect(result.current.error).toBeNull();
    expect(result.current.items).toHaveLength(20);
  });

  test('agencia que no existe o no está habilitada: notFound, sin error', async () => {
    const { result } = await loaded('nope');
    expect(result.current.notFound).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.items).toEqual([]);
  });

  test('recargar conserva el filtro elegido y vuelve a la primera página', async () => {
    const { result } = await loaded();
    await act(() => result.current.selectPlan('p-2'));
    await act(() => result.current.load());

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: 'p-2', limit: 20, offset: 0 });
    expect(result.current.selectedPlanId).toBe('p-2');
    expect(ids(result.current.items)).toEqual(['r-08', 'r-16', 'r-24']);
  });

  test('una recarga que falla conserva las reseñas ya cargadas', async () => {
    const { result } = await loaded();
    reviews.failure = new Error('sin red');
    await act(() => result.current.load());

    expect(result.current.agency).not.toBeNull();
    expect(result.current.items).toHaveLength(20);
  });

  test('la lista expuesta es de solo lectura', async () => {
    const { result } = await loaded();
    expect(() => (result.current.items as PublicReview[]).push(testReview())).toThrow();
  });
});

describe('filtros por plan', () => {
  test('«Todas» con el total de la agencia y un filtro por cada plan con reseñas (más reseñas primero)', async () => {
    const { result } = await loaded();
    expect(result.current.filters).toEqual([
      { planId: null, title: 'Todas', count: 25 },
      { planId: 'p-1', title: 'Guatapé clásico', count: 22 },
      { planId: 'p-2', title: 'Malecón y lancha', count: 3 },
    ]);
  });

  test('elegir un plan pide sus reseñas desde el principio y oculta el enlace al plan', async () => {
    const { result } = await loaded();
    await act(() => result.current.selectPlan('p-2'));

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: 'p-2', limit: 20, offset: 0 });
    expect(result.current.selectedPlanId).toBe('p-2');
    expect(ids(result.current.items)).toEqual(['r-08', 'r-16', 'r-24']);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.showPlanLink).toBe(false);
  });

  test('mientras llegan las del plan: la lista anterior se va y queda cargando', async () => {
    const { result } = await loaded();
    const gate = (reviews.gate = createGate());
    let pending!: Promise<void>;
    await act(async () => {
      pending = result.current.selectPlan('p-2');
      await flushMicrotasks();
    });
    expect(result.current.listLoading).toBe(true);
    expect(result.current.items).toEqual([]);
    expect(result.current.selectedPlanId).toBe('p-2');

    await act(async () => {
      gate.resolve();
      await pending;
    });
    expect(result.current.listLoading).toBe(false);
    expect(result.current.items).toHaveLength(3);
  });

  test('volver a «Todas» pide todas otra vez', async () => {
    const { result } = await loaded();
    await act(() => result.current.selectPlan('p-2'));
    await act(() => result.current.selectPlan(null));

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: null, limit: 20, offset: 0 });
    expect(result.current.items).toHaveLength(20);
    expect(result.current.showPlanLink).toBe(true);
  });

  test('elegir el filtro que ya está no vuelve a consultar', async () => {
    const { result } = await loaded();
    await act(() => result.current.selectPlan(null));
    expect(reviews.agencyQueries).toHaveLength(1);
  });

  test('un plan sin reseñas que mostrar: lista vacía y sin «Cargar más» (la vista muestra el vacío)', async () => {
    reviews.agencyReviews.set('ag-1', ALL.filter((r) => r.planId === 'p-1'));
    const { result } = await loaded();
    await act(() => result.current.selectPlan('p-2'));

    expect(result.current.items).toEqual([]);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.listLoading).toBe(false);
  });

  test('si fallan las del plan, error en la lista (la agencia sigue) y reintentar lo arregla', async () => {
    const { result } = await loaded();
    reviews.failure = new Error('sin red');
    await act(() => result.current.selectPlan('p-2'));

    expect(result.current.agency).not.toBeNull();
    expect(result.current.items).toEqual([]);
    expect(result.current.error).not.toBeNull();

    reviews.failure = null;
    await act(() => result.current.load());
    expect(ids(result.current.items)).toEqual(['r-08', 'r-16', 'r-24']);
    expect(result.current.error).toBeNull();
  });

  test('respuestas tardías: si se cambia de filtro antes de que llegue el anterior, manda el último', async () => {
    const { result } = await loaded();
    const slow = (reviews.gate = createGate());
    let first!: Promise<void>;
    await act(async () => {
      first = result.current.selectPlan('p-1');
      await flushMicrotasks();
    });
    reviews.gate = null;
    await act(() => result.current.selectPlan('p-2'));
    await act(async () => {
      slow.resolve();
      await first;
    });

    expect(result.current.selectedPlanId).toBe('p-2');
    expect(ids(result.current.items)).toEqual(['r-08', 'r-16', 'r-24']);
  });
});

describe('«Cargar más»', () => {
  test('pide la página siguiente (p_desde = las que ya hay) y la agrega al final', async () => {
    const { result } = await loaded();
    await act(() => result.current.loadMore());

    expect(reviews.agencyQueries.at(-1)).toEqual({ agencyId: 'ag-1', planId: null, limit: 20, offset: 20 });
    expect(result.current.items).toHaveLength(25);
    expect(ids(result.current.items).slice(18, 22)).toEqual(['r-19', 'r-20', 'r-21', 'r-22']);
    // La última página vino incompleta (5 < 20): no hay más.
    expect(result.current.hasMore).toBe(false);
  });

  test('sin más páginas no consulta', async () => {
    const { result } = await loaded();
    await act(() => result.current.selectPlan('p-2'));
    const before = reviews.agencyQueries.length;
    await act(() => result.current.loadMore());
    expect(reviews.agencyQueries).toHaveLength(before);
  });

  test('una página completa deja «Cargar más» (puede haber otra)', async () => {
    reviews.agencyReviews.set('ag-1', ALL.slice(0, 20));
    const { result } = await loaded();
    expect(result.current.hasMore).toBe(true);
    await act(() => result.current.loadMore());
    expect(result.current.items).toHaveLength(20);
    expect(result.current.hasMore).toBe(false);
  });

  test('mientras carga, otro toque no pide dos veces', async () => {
    const { result } = await loaded();
    const gate = (reviews.gate = createGate());
    let pending!: Promise<void>;
    await act(async () => {
      pending = result.current.loadMore();
      await flushMicrotasks();
    });
    expect(result.current.loadingMore).toBe(true);
    await act(async () => {
      void result.current.loadMore();
      await flushMicrotasks();
    });
    expect(reviews.agencyQueries.filter((q) => q.offset === 20)).toHaveLength(1);

    await act(async () => {
      gate.resolve();
      await pending;
    });
    expect(result.current.loadingMore).toBe(false);
  });

  test('si falla, se quedan las que había y se puede volver a intentar', async () => {
    const { result } = await loaded();
    reviews.failure = new Error('sin red');
    await act(() => result.current.loadMore());

    expect(result.current.items).toHaveLength(20);
    expect(result.current.loadMoreError).toBe(true);
    expect(result.current.hasMore).toBe(true);
    expect(result.current.error).toBeNull();

    reviews.failure = null;
    await act(() => result.current.loadMore());
    expect(result.current.items).toHaveLength(25);
    expect(result.current.loadMoreError).toBe(false);
  });

  test('no repite una reseña que ya estaba (si entró una nueva entre páginas, el desplazamiento corre una)', async () => {
    const { result } = await loaded();
    // Llega una reseña nueva arriba: la página 2 empieza con la última de la página 1.
    reviews.agencyReviews.set('ag-1', [testReview({ id: 'r-00' }), ...ALL]);
    await act(() => result.current.loadMore());

    const list = ids(result.current.items);
    expect(list).toHaveLength(25);
    expect(new Set(list).size).toBe(25);
  });

  test('una página que llega después de cambiar de filtro se descarta', async () => {
    const { result } = await loaded();
    const slow = (reviews.gate = createGate());
    let more!: Promise<void>;
    await act(async () => {
      more = result.current.loadMore();
      await flushMicrotasks();
    });
    reviews.gate = null;
    await act(() => result.current.selectPlan('p-2'));
    await act(async () => {
      slow.resolve();
      await more;
    });

    expect(ids(result.current.items)).toEqual(['r-08', 'r-16', 'r-24']);
    expect(result.current.loadingMore).toBe(false);
  });
});

test('una carga que termina después de desmontar no lanza', async () => {
  const { result, unmount } = await setup();
  const gate = (catalog.gate = createGate());
  let pending!: Promise<void>;
  await act(async () => {
    pending = result.current.load();
    await flushMicrotasks();
  });
  await unmount();
  gate.resolve();
  await expect(pending).resolves.toBeUndefined();
});
