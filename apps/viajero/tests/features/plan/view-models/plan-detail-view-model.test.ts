import { act, renderHook } from '@testing-library/react-native';

import { PlanDate, Review, type Plan } from '@/core';
import { MAX_REVIEWS, usePlanDetailViewModel } from '@/features/plan/view-models/usePlanDetailViewModel';

import { FakeCatalogRepository, testPlanDate, testPlan, FakeReviews } from '../../../support/fake-catalog-repository';
import { createGate } from '../../../support/gate';

/**
 * `usePlanDetailViewModel` con repositorios falsos: carga plan + reseñas (una consulta de cada
 * una, a la vez), error (también si fallan las reseñas), plan sin fechas, selección de fecha
 * derivada y protección tras desmontar. Port de `plan_detail_view_model_test.dart`; desde L28,
 * además, el plan que ya tenía la tarjeta se pinta de una y se refresca en segundo plano.
 */

const makeReview = (id: string) =>
  new Review({ id, bookingId: `b-${id}`, planId: 'plan-1', travelerId: `v-${id}`, rating: 5, createdAt: new Date(2026, 9, 1) });

let catalog: FakeCatalogRepository;
let reviews: FakeReviews;

beforeEach(() => {
  catalog = new FakeCatalogRepository({
    details: {
      'plan-1': testPlan({
        reviewsCount: 2,
        dates: [testPlanDate('f-3', { days: 9 }), testPlanDate('f-1'), testPlanDate('f-2', { days: 5 })],
      }),
    },
  });
  reviews = new FakeReviews([makeReview('r1'), makeReview('r2')]);
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

async function setup({ initial = null, notify }: { initial?: Plan | null; notify?: (text: string) => void } = {}) {
  const loadingStates: boolean[] = [];
  let renders = 0;
  const r = await renderHook(() => {
    renders++;
    const vm = usePlanDetailViewModel({ catalog, reviews, planId: 'plan-1', initial, notify });
    if (loadingStates[loadingStates.length - 1] !== vm.loading) loadingStates.push(vm.loading);
    return vm;
  });
  return { ...r, loadingStates, renders: () => renders };
}

const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id);

describe('carga', () => {
  test('antes de cargar: cargando, sin plan ni error', async () => {
    const { result } = await setup();
    expect(result.current.loading).toBe(true);
    expect(result.current.plan).toBeNull();
    expect(result.current.reviews).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.dates).toEqual([]);
    expect(result.current.selectedDate).toBeNull();
  });

  test('éxito: plan y reseñas con una consulta de cada una, cargando → listo', async () => {
    const { result, loadingStates } = await setup();
    await act(() => result.current.load());

    expect(result.current.plan!.id).toBe('plan-1');
    expect(ids(result.current.reviews)).toEqual(['r1', 'r2']);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(catalog.requestedPlanIds).toEqual(['plan-1']);
    expect(reviews.requestedPlanIds).toEqual(['plan-1']);
    expect(reviews.limits).toEqual([MAX_REVIEWS]);
    expect(MAX_REVIEWS).toBe(4);
    expect(loadingStates).toEqual([true, false]);
  });

  test('vacío: plan sin fechas ni reseñas', async () => {
    catalog.details.set('plan-1', testPlan());
    reviews.reviews = [];
    const { result } = await setup();
    await act(() => result.current.load());

    expect(result.current.plan).not.toBeNull();
    expect(result.current.reviews).toEqual([]);
    expect(result.current.dates).toEqual([]);
    expect(result.current.selectedDate).toBeNull();
    expect(result.current.error).toBeNull();
  });

  test('error al cargar el plan: mensaje para el usuario y sin plan', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());

    expect(result.current.error).toBe('Revisa tu conexión e intenta de nuevo.');
    expect(result.current.plan).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  test('error al cargar las reseñas: toda la ficha falla, como antes', async () => {
    reviews.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());

    expect(result.current.error).not.toBeNull();
    expect(result.current.plan).toBeNull();
  });

  test('reintentar tras un error carga el plan y limpia el error', async () => {
    catalog.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());
    catalog.failure = null;
    await act(() => result.current.load());

    expect(result.current.error).toBeNull();
    expect(result.current.plan!.id).toBe('plan-1');
  });

  test('pide el plan y las reseñas A LA VEZ: las reseñas no esperan a que llegue el plan', async () => {
    const { result } = await setup();
    const gate = (catalog.gate = createGate());
    let done: Promise<void> | undefined;
    await act(async () => {
      done = result.current.load();
    });

    // El plan sigue en camino y las reseñas ya se pidieron (antes, en serie, esperaban al plan).
    expect(catalog.requestedPlanIds).toEqual(['plan-1']);
    expect(reviews.requestedPlanIds).toEqual(['plan-1']);
    expect(result.current.loading).toBe(true);

    await act(async () => {
      gate.resolve();
      await done;
    });
    expect(result.current.plan!.id).toBe('plan-1');
    expect(ids(result.current.reviews)).toEqual(['r1', 'r2']);
  });
});

describe('con el plan que ya tenía la tarjeta (`initial`, L28)', () => {
  /** El de la tarjeta: el mismo plan de `catalog.search`, con los cupos de cuando se cargó la lista. */
  const fromCard = () => testPlan({ reviewsCount: 2, dates: [testPlanDate('f-1', { spots: 9 })] });

  test('se pinta de una: hay plan, no está cargando y no hay error, antes de pedir nada', async () => {
    const initial = fromCard();
    const { result } = await setup({ initial });

    expect(result.current.plan).toBe(initial);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(ids(result.current.dates)).toEqual(['f-1']);
    // Las reseñas no vienen con la tarjeta: hasta que lleguen, `reviewsLoading`.
    expect(result.current.reviews).toEqual([]);
    expect(result.current.reviewsLoading).toBe(true);
    expect(catalog.requestedPlanIds).toEqual([]);
  });

  test('`load` lo refresca en segundo plano sin pasar por «cargando» y trae las reseñas', async () => {
    const { result, loadingStates } = await setup({ initial: fromCard() });
    await act(() => result.current.load());

    expect(loadingStates).toEqual([false]);
    expect(result.current.plan).toBe(catalog.details.get('plan-1'));
    expect(ids(result.current.dates)).toEqual(['f-1', 'f-2', 'f-3']);
    expect(ids(result.current.reviews)).toEqual(['r1', 'r2']);
    expect(result.current.reviewsLoading).toBe(false);
  });

  test('si el plan fresco es igual al de la tarjeta, se queda el MISMO objeto: la hoja no se vuelve a pintar entera', async () => {
    const initial = fromCard();
    // Otra instancia (otra lectura de la base) con los mismos datos.
    catalog.details.set('plan-1', fromCard());
    const { result } = await setup({ initial });
    await act(() => result.current.load());

    expect(result.current.plan).toBe(initial);
    expect(ids(result.current.reviews)).toEqual(['r1', 'r2']);
  });

  test('empezar a refrescar no vuelve a pintar (no cambia nada hasta que llega la respuesta)', async () => {
    const { result, renders } = await setup({ initial: fromCard() });
    const before = renders();
    catalog.gate = createGate();
    await act(async () => {
      void result.current.load();
    });

    expect(renders()).toBe(before);
  });

  test('si el refresco falla, el plan de la tarjeta se queda a la vista y se avisa (como el detalle de la reserva)', async () => {
    const notify = jest.fn();
    const initial = fromCard();
    reviews.failure = new Error('sin red');
    const { result } = await setup({ initial, notify });
    await act(() => result.current.load());

    expect(result.current.plan).toBe(initial);
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    expect(result.current.reviews).toEqual([]);
    expect(result.current.reviewsLoading).toBe(false);
    expect(notify).toHaveBeenCalledWith('No pudimos actualizar el plan.');
  });

  test('el plan de OTRO id no se usa: carga como siempre', async () => {
    const { result } = await setup({ initial: testPlan({ id: 'plan-9' }) });

    expect(result.current.plan).toBeNull();
    expect(result.current.loading).toBe(true);
  });

  test('sin plan de la tarjeta, un fallo sigue siendo el error de toda la ficha (no se avisa aparte)', async () => {
    const notify = jest.fn();
    catalog.failure = new Error('sin red');
    const { result } = await setup({ notify });
    await act(() => result.current.load());

    expect(result.current.error).toBe('Revisa tu conexión e intenta de nuevo.');
    expect(notify).not.toHaveBeenCalled();
  });
});

describe('fecha seleccionada', () => {
  test('por defecto la más cercana; fechas de la más próxima a la más lejana', async () => {
    const { result } = await setup();
    await act(() => result.current.load());

    expect(ids(result.current.dates)).toEqual(['f-1', 'f-2', 'f-3']);
    expect(result.current.selectedDate!.id).toBe('f-1');
  });

  test('selectDate cambia la selección y notifica', async () => {
    const { result, renders } = await setup();
    await act(() => result.current.load());
    const before = renders();

    await act(() => result.current.selectDate(result.current.dates[2]!));

    expect(result.current.selectedDate!.id).toBe('f-3');
    expect(renders()).toBe(before + 1);
  });

  test('leer la selección no la modifica ni notifica (nada se muta al leer)', async () => {
    const { result, renders } = await setup();
    await act(() => result.current.load());
    await act(() => result.current.selectDate(result.current.dates[1]!));
    const before = renders();

    for (let i = 0; i < 3; i++) {
      expect(result.current.selectedDate!.id).toBe('f-2');
      expect(result.current.dates).toHaveLength(3);
    }

    expect(renders()).toBe(before);
  });

  test('una fecha que no está entre las disponibles se ignora', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    await act(() => result.current.selectDate(result.current.dates[1]!));

    await act(() => result.current.selectDate(testPlanDate('otra')));

    expect(result.current.selectedDate!.id).toBe('f-2');
  });

  test('al recargar la selección vuelve a la primera fecha', async () => {
    const { result } = await setup();
    await act(() => result.current.load());
    await act(() => result.current.selectDate(result.current.dates[2]!));

    await act(() => result.current.load());

    expect(result.current.selectedDate!.id).toBe('f-1');
  });
});

describe('salida cancelada por la agencia (T5)', () => {
  /** La cancelación devolvió los cupos: solo `cancelada_at` dice que ya no se vende. */
  const cancelled = () =>
    new PlanDate({ ...testPlanDate('f-cancelada', { days: 2 }), cancelledAt: new Date(), cancellationReason: 'Cierre de la vía por derrumbe' });

  beforeEach(() => {
    catalog.details.set('plan-1', testPlan({ dates: [testPlanDate('f-1'), cancelled(), testPlanDate('f-2', { days: 5 })] }));
  });

  test('no está en la barra ni en «Elige la fecha», aunque sea la más cercana', async () => {
    const { result } = await setup();
    await act(() => result.current.load());

    expect(ids(result.current.dates)).toEqual(['f-1', 'f-2']);
    expect(result.current.selectedDate!.id).toBe('f-1');
    expect(result.current.dateGroups.flatMap((g) => g.options.map((o) => o.date.id))).toEqual(['f-1', 'f-2']);
  });

  test('no se puede elegir ni marcar', async () => {
    const { result } = await setup();
    await act(() => result.current.load());

    await act(() => result.current.selectDate(cancelled()));
    expect(result.current.selectedDate!.id).toBe('f-1');

    await act(() => result.current.openDateSheet());
    await act(() => result.current.pickDate(cancelled()));
    expect(result.current.pendingDate!.id).toBe('f-1');
  });
});

describe('hoja «Elige la fecha»', () => {
  const soldOut = () => testPlanDate('f-agotada', { days: 7, spots: 0 });

  beforeEach(() => {
    catalog.details.set(
      'plan-1',
      testPlan({ dates: [testPlanDate('f-3', { days: 9 }), testPlanDate('f-1'), soldOut(), testPlanDate('f-2', { days: 5, spots: 2 })] }),
    );
  });

  async function loaded() {
    const r = await setup();
    await act(() => r.result.current.load());
    return r;
  }

  test('cerrada al cargar; los grupos incluyen las agotadas (sin poder elegirse)', async () => {
    const { result } = await loaded();

    expect(result.current.dateSheetOpen).toBe(false);
    const options = result.current.dateGroups.flatMap((g) => g.options);
    expect(options.map((o) => [o.date.id, o.selectable])).toEqual([
      ['f-1', true],
      ['f-2', true],
      ['f-agotada', false],
      ['f-3', true],
    ]);
    // La barra solo ofrece las reservables.
    expect(ids(result.current.dates)).toEqual(['f-1', 'f-2', 'f-3']);
  });

  test('al abrir, la pendiente es la elegida y el botón dice «Mantener esta fecha»', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());

    expect(result.current.dateSheetOpen).toBe(true);
    expect(result.current.pendingDate!.id).toBe('f-1');
    expect(result.current.confirmLabel).toBe('Mantener esta fecha');
  });

  test('elegir otra cambia la pendiente y el botón, pero no la barra hasta confirmar', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());
    const f2 = result.current.dates[1]!;

    await act(() => result.current.pickDate(f2));

    expect(result.current.pendingDate!.id).toBe('f-2');
    expect(result.current.confirmLabel).toMatch(/^Elegir /);
    expect(result.current.selectedDate!.id).toBe('f-1');
  });

  test('una agotada no se puede elegir', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());
    const agotada = result.current.dateGroups.flatMap((g) => g.options).find((o) => !o.selectable)!.date;

    await act(() => result.current.pickDate(agotada));

    expect(result.current.pendingDate!.id).toBe('f-1');
  });

  test('confirmar cierra la hoja y deja la pendiente como elegida', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());
    await act(() => result.current.pickDate(result.current.dates[2]!));

    await act(() => result.current.confirmDate());

    expect(result.current.dateSheetOpen).toBe(false);
    expect(result.current.selectedDate!.id).toBe('f-3');
  });

  test('cerrar sin confirmar no cambia la fecha y la próxima apertura arranca de la elegida', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());
    await act(() => result.current.pickDate(result.current.dates[2]!));

    await act(() => result.current.closeDateSheet());

    expect(result.current.dateSheetOpen).toBe(false);
    expect(result.current.selectedDate!.id).toBe('f-1');
    await act(() => result.current.openDateSheet());
    expect(result.current.pendingDate!.id).toBe('f-1');
  });

  test('sin fechas reservables la hoja no se abre', async () => {
    catalog.details.set('plan-1', testPlan({ dates: [soldOut()] }));
    const { result } = await loaded();

    await act(() => result.current.openDateSheet());

    expect(result.current.dateSheetOpen).toBe(false);
    expect(result.current.dateGroups).toHaveLength(1);
  });

  test('recargar cierra la hoja', async () => {
    const { result } = await loaded();
    await act(() => result.current.openDateSheet());

    await act(() => result.current.load());

    expect(result.current.dateSheetOpen).toBe(false);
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
