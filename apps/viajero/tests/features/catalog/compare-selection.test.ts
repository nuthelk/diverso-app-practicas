import { act, renderHook } from '@testing-library/react-native';

import {
  clearCompared,
  compareSelection,
  isCompared,
  keepComparedIn,
  toggleCompared,
  useCompareSelection,
} from '@/features/catalog/compare-selection';
import { MAX_COMPARE } from '@/router';

import { testPlan } from '../../support/fake-catalog-repository';

/**
 * Selección para comparar compartida entre Explorar (tarjetas y bandeja) y la ficha (botón de
 * vidrio «Agregar a comparar»): una sola lista en memoria, en el orden en que se eligió, con el
 * máximo del comparador.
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
