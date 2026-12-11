import { act, renderHook } from '@testing-library/react-native';

import {
  clearCompared,
  compareSelection,
  isCompared,
  keepComparedIn,
  toggleCompared,
  useClearComparedOnSessionChange,
  useCompareSelection,
} from '@/features/catalog/model/compare-selection';
import { MAX_COMPARE } from '@/router';

import { testPlan } from '../../../support/fake-catalog-repository';

/**
 * Selección para comparar compartida entre Explorar (tarjetas y bandeja), las listas de planes
 * (T11) y la ficha (botón de vidrio «Agregar a comparar»): una sola lista en memoria, en el orden en
 * que se eligió, con el máximo del comparador. Su única dueña es la sesión: se vacía al cambiar el
 * usuario, no al desmontarse una pantalla.
 */

const ids = (plans: readonly { id: string }[]) => plans.map((p) => p.id);
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => testPlan({ id }));

afterEach(clearCompared);

test('agrega y quita en el orden en que se eligió', () => {
  expect(toggleCompared(b!)).toBe(true);
  expect(toggleCompared(a!)).toBe(true);
  expect(ids(compareSelection())).toEqual(['b', 'a']);
  expect(isCompared('a')).toBe(true);

  expect(toggleCompared(b!)).toBe(true);
  expect(ids(compareSelection())).toEqual(['a']);
  expect(isCompared('b')).toBe(false);
});

test(`el ${MAX_COMPARE + 1}.º se ignora (y lo dice)`, () => {
  [a, b, c].forEach((p) => toggleCompared(p!));

  expect(toggleCompared(d!)).toBe(false);

  expect(ids(compareSelection())).toEqual(['a', 'b', 'c']);
});

test('conservar solo los que siguen apareciendo, con sus datos nuevos', () => {
  [a, b, c].forEach((p) => toggleCompared(p!));
  const freshB = testPlan({ id: 'b', title: 'Título nuevo' });

  keepComparedIn([d!, freshB, a!]);

  expect(ids(compareSelection())).toEqual(['a', 'b']);
  expect(compareSelection()[1]!.title).toBe('Título nuevo');
});

test('tras una consulta con filtros (no es el catálogo completo) conserva los que no aparecen y refresca los demás', () => {
  [a, b, c].forEach((p) => toggleCompared(p!));
  const freshB = testPlan({ id: 'b', title: 'Título nuevo' });

  keepComparedIn([freshB], { complete: false });

  expect(ids(compareSelection())).toEqual(['a', 'b', 'c']);
  expect(compareSelection()[1]!.title).toBe('Título nuevo');
  expect(compareSelection()[0]).toBe(a);
});

test('si nada cambia, la lista es la misma (las listas memorizadas no se re-pintan)', () => {
  toggleCompared(a!);
  const before = compareSelection();

  keepComparedIn([a!, b!]);
  clearCompared();
  clearCompared();

  expect(before).toEqual([a]);
  keepComparedIn([]);
  expect(compareSelection()).toEqual([]);
});

test('vaciar', () => {
  toggleCompared(a!);
  clearCompared();
  expect(compareSelection()).toEqual([]);
});

test('el hook avisa a todos los que la miran (Explorar y la ficha ven lo mismo)', async () => {
  const explore = await renderHook(() => useCompareSelection());
  const plan = await renderHook(() => useCompareSelection());

  await act(() => {
    toggleCompared(c!);
  });

  expect(ids(explore.result.current)).toEqual(['c']);
  expect(plan.result.current).toBe(explore.result.current);
});

describe('la sesión es la dueña (T11)', () => {
  test('se vacía cuando sale el usuario o entra otro, no al montar ni con el mismo usuario', async () => {
    toggleCompared(a!);
    const session = await renderHook(({ userId }: { userId: string | null }) => useClearComparedOnSessionChange(userId), {
      initialProps: { userId: 'viajero-1' as string | null },
    });
    // Montar (o re-pintar con el mismo usuario: un refresco del token) no la toca.
    await session.rerender({ userId: 'viajero-1' });
    expect(ids(compareSelection())).toEqual(['a']);

    await act(async () => session.rerender({ userId: null }));
    expect(compareSelection()).toEqual([]);

    toggleCompared(b!);
    await act(async () => session.rerender({ userId: 'viajero-2' }));
    expect(compareSelection()).toEqual([]);
  });
});
