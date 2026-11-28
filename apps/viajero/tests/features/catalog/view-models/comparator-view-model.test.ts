import { act, renderHook } from '@testing-library/react-native';

import { ExperienceCategory, localDate, Plan, PlanDate, PlanStatus, utcDate } from '@/core';
import { useComparatorViewModel, useComparisonViewModel } from '@/features/catalog/view-models/useComparatorViewModel';

import { FakeCatalogRepository } from '../../../support/fake-catalog-repository';
import { createGate } from '../../../support/gate';

/**
 * `useComparatorViewModel`: carga por ids en orden, sin ids no consulta, los planes que ya se
 * tenían solo se usan si son los de la URL, y el error se recupera. Port 1:1 de
 * `comparator_view_model_test.dart`.
 */

const plan = (id: string) =>
  new Plan({
    id,
    agencyId: 'ag-1',
    title: `Plan ${id}`,
    destination: 'Guatapé',
    category: ExperienceCategory.adventure,
    priceCop: 150000,
    status: PlanStatus.published,
  });

let catalog: FakeCatalogRepository;
beforeEach(() => {
  catalog = new FakeCatalogRepository({ details: Object.fromEntries(['a', 'b', 'c'].map((id) => [id, plan(id)])) });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

function setup(ids: string[], initialPlans?: Plan[]) {
  return renderHook(() => useComparatorViewModel({ catalog, ids, initialPlans }));
}

const idsOf = (plans: readonly Plan[] | null) => plans?.map((p) => p.id);

test('carga los planes por id, en el orden de los ids', async () => {
  const { result } = await setup(['b', 'a']);
  expect(result.current.loading).toBe(true);

  await act(() => result.current.load());

  expect(result.current.loading).toBe(false);
  expect(idsOf(result.current.plans)).toEqual(['b', 'a']);
  expect(result.current.error).toBeNull();
});

test('sin ids no hay nada que cargar', async () => {
  const { result } = await setup([]);
  expect(result.current.loading).toBe(false);
  expect(result.current.plans).toEqual([]);
  await act(() => result.current.load());
  expect(catalog.requestedPlanIds).toEqual([]);
});

test('los planes que ya se tenían (mismos ids) evitan la consulta', async () => {
  const { result } = await setup(['a', 'b'], [plan('a'), plan('b')]);
  expect(result.current.loading).toBe(false);
  await act(() => result.current.load());
  expect(catalog.requestedPlanIds).toEqual([]);
  expect(idsOf(result.current.plans)).toEqual(['a', 'b']);
});

test('si los planes que se tenían no son los de la URL, se pide lo que dice la URL', async () => {
  const { result } = await setup(['a', 'c'], [plan('a'), plan('b')]);
  expect(result.current.loading).toBe(true);
  await act(() => result.current.load());
  expect(catalog.requestedPlanIds).toEqual(['a', 'c']);
  expect(idsOf(result.current.plans)).toEqual(['a', 'c']);
});

test('los mismos ids en otro orden tampoco cuentan: se pide lo que dice la URL', async () => {
  const { result } = await setup(['b', 'a'], [plan('a'), plan('b')]);
  expect(result.current.loading).toBe(true);
  await act(() => result.current.load());
  expect(catalog.requestedPlanIds).toEqual(['b', 'a']);
});

test('si falla queda con el mensaje y «cargar» de nuevo se recupera', async () => {
  catalog.failure = new Error('sin red');
  const { result } = await setup(['a', 'b']);

  await act(() => result.current.load());
  expect(result.current.plans).toBeNull();
  expect(result.current.loading).toBe(false);
  expect(result.current.error).toBe('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.');

  catalog.failure = null;
  await act(() => result.current.load());
  expect(result.current.error).toBeNull();
  expect(result.current.plans).toHaveLength(2);
});

test('una respuesta que llega después de desmontar no lanza', async () => {
  const { result, unmount } = await setup(['a']);
  const gate = (catalog.gate = createGate());
  const pending = result.current.load();

  await unmount();
  gate.resolve();

  await expect(pending).resolves.toBeUndefined();
});

describe('useComparisonViewModel: la comparación ya cargada (T11)', () => {
  /** Jueves 26 de noviembre de 2026, 12:00 en Bogotá. */
  const clock = () => utcDate(2026, 11, 26, 17);
  let seq = 0;
  const priced = (id: string, priceCop: number, spots?: number) =>
    new Plan({
      id,
      agencyId: 'ag-1',
      title: `Plan ${id}`,
      destination: 'Guatapé',
      category: ExperienceCategory.adventure,
      priceCop,
      status: PlanStatus.published,
      departureMinutes: 7 * 60,
      dates:
        spots === undefined
          ? []
          : [new PlanDate({ id: `d${++seq}`, planId: id, date: localDate(2026, 11, 29), totalSpots: 30, availableSpots: spots })],
    });

  const setupComparison = (plans: readonly Plan[]) => renderHook(() => useComparisonViewModel({ plans, clock }));

  test('«¿Cuántos viajan?» arranca en 2 y va de 1 al mínimo de cupos de los planes comparados', async () => {
    const { result } = await setupComparison([priced('a', 100000, 5), priced('b', 120000, 3)]);
    expect(result.current.travelers).toBe(2);
    expect(result.current.maxTravelers).toBe(3);

    await act(() => result.current.setTravelers(3));
    expect(result.current.travelers).toBe(3);
    await act(() => result.current.setTravelers(4));
    expect(result.current.travelers).toBe(3);
    await act(() => result.current.setTravelers(0));
    expect(result.current.travelers).toBe(1);
  });

  test('si el mínimo de cupos es 1, viaja una persona (no arranca en 2)', async () => {
    const { result } = await setupComparison([priced('a', 100000, 1), priced('b', 120000, 8)]);
    expect(result.current.maxTravelers).toBe(1);
    expect(result.current.travelers).toBe(1);
  });

  test('las filas salen para las personas elegidas: «Total para N personas»', async () => {
    const { result } = await setupComparison([priced('a', 100000, 10), priced('b', 120000, 10)]);
    const total = () => result.current.rows.find((r) => r.icon === 'total')!;
    expect(total().title).toBe('Total para 2 personas');
    expect(total().values).toEqual(['200000', '240000']);

    await act(() => result.current.setTravelers(5));

    expect(total().title).toBe('Total para 5 personas');
    expect(total().values).toEqual(['500000', '600000']);
  });

  test('«Mejor precio»: el de menor precio y, con empate, los dos', async () => {
    const single = await setupComparison([priced('a', 150000), priced('b', 120000), priced('c', 130000)]);
    expect(single.result.current.bestPriceIds).toEqual(['b']);
    expect(single.result.current.isBestPrice(priced('b', 0))).toBe(true);

    const tie = await setupComparison([priced('a', 120000), priced('b', 120000), priced('c', 130000)]);
    expect(tie.result.current.bestPriceIds).toEqual(['a', 'b']);
    expect(tie.result.current.isBestPrice(priced('c', 0))).toBe(false);
  });
});
