import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useReduceMotion } from '@/ui/theme';

/**
 * `useReduceMotion()` (D-h): sigue a «Reducir movimiento» del sistema y REACCIONA al cambio, a
 * diferencia de `useReducedMotion()` de Reanimated (que lee el valor al arrancar). Arranca con ese
 * valor de Reanimated para no animar un cuadro de más mientras llega la consulta.
 */
let mockReducedAtStartup = false;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReducedAtStartup,
}));

type Listener = (enabled: boolean) => void;

let listeners: Listener[] = [];
let subscriptions = 0;
let removals = 0;

function systemChanges(enabled: boolean) {
  for (const listener of listeners) listener(enabled);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  mockReducedAtStartup = false;
  listeners = [];
  subscriptions = 0;
  removals = 0;
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((event: string, listener: Listener) => {
    if (event === 'reduceMotionChanged') {
      subscriptions++;
      listeners.push(listener);
    }
    return {
      remove: () => {
        removals++;
        listeners = listeners.filter((l) => l !== listener);
      },
    };
  }) as never);
});

afterEach(() => jest.restoreAllMocks());

/** Deja resolver la consulta a `AccessibilityInfo`. */
const flush = () => act(async () => {});

test('lee «Reducir movimiento» del sistema al montar', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const { result } = await renderHook(() => useReduceMotion());
  await flush();
  expect(result.current).toBe(true);
  expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled();
});

test('reacciona cuando la persona lo cambia con la app abierta', async () => {
  const { result } = await renderHook(() => useReduceMotion());
  await flush();
  expect(result.current).toBe(false);

  await act(async () => systemChanges(true));
  expect(result.current).toBe(true);

  await act(async () => systemChanges(false));
  expect(result.current).toBe(false);
});

test('mientras llega la consulta usa el valor que Reanimated leyó al arrancar', async () => {
  mockReducedAtStartup = true;
  const query = deferred<boolean>();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(query.promise);

  const { result } = await renderHook(() => useReduceMotion());
  expect(result.current).toBe(true);

  await act(async () => query.resolve(false));
  expect(result.current).toBe(false);
});

test('un cambio que llega antes que la respuesta de la consulta manda (la respuesta es vieja)', async () => {
  const query = deferred<boolean>();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockReturnValue(query.promise);

  const { result } = await renderHook(() => useReduceMotion());
  await act(async () => systemChanges(true));
  await act(async () => query.resolve(false));
  expect(result.current).toBe(true);
});

test('varios componentes comparten una sola suscripción, que se quita con el último', async () => {
  const first = await renderHook(() => useReduceMotion());
  const second = await renderHook(() => useReduceMotion());
  await flush();
  expect(subscriptions).toBe(1);

  await act(async () => systemChanges(true));
  expect([first.result.current, second.result.current]).toEqual([true, true]);

  await first.unmount();
  expect(removals).toBe(0);
  await second.unmount();
  expect(removals).toBe(1);
});

test('si la consulta falla se queda con el valor de arranque', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('sin servicio'));
  const { result } = await renderHook(() => useReduceMotion());
  await flush();
  expect(result.current).toBe(false);
});
