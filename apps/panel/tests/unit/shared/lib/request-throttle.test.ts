import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRequestThrottle } from '@/shared/lib/request-throttle';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

/** Una tarea que anota cuándo arrancó (ms desde el inicio del test) y termina cuando la prueba quiere. */
function recorder() {
  const started: number[] = [];
  const t0 = Date.now();
  const task =
    <T>(value: T, ms = 0) =>
    () => {
      started.push(Date.now() - t0);
      return ms === 0 ? Promise.resolve(value) : new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
    };
  return { started, task };
}

describe('createRequestThrottle · una petición por segundo, de a una', () => {
  it('la primera sale enseguida y la siguiente espera un segundo desde que arrancó la anterior', async () => {
    const schedule = createRequestThrottle(1000);
    const { started, task } = recorder();
    const a = schedule(task('a', 100));
    const b = schedule(task('b', 100));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual([0]);
    await vi.advanceTimersByTimeAsync(999);
    expect(started).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toEqual([0, 1000]);
    await vi.advanceTimersByTimeAsync(100);
    await expect(a).resolves.toBe('a');
    await expect(b).resolves.toBe('b');
  });

  it('nunca hay dos en vuelo: si la anterior tarda más de un segundo, la siguiente espera a que termine', async () => {
    const schedule = createRequestThrottle(1000);
    const { started, task } = recorder();
    void schedule(task('a', 2500));
    void schedule(task('b'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(started).toEqual([0]);
    await vi.advanceTimersByTimeAsync(500);
    expect(started).toEqual([0, 2500]);
  });

  it('pasado el segundo, una petición nueva sale sin esperar', async () => {
    const schedule = createRequestThrottle(1000);
    const { started, task } = recorder();
    await schedule(task('a'));
    await vi.advanceTimersByTimeAsync(5000);
    void schedule(task('b'));
    await vi.advanceTimersByTimeAsync(0);
    expect(started).toEqual([0, 5000]);
  });

  it('una que falla no traba la fila', async () => {
    const schedule = createRequestThrottle(1000);
    const failing = schedule(() => Promise.reject(new Error('503')));
    const next = schedule(() => Promise.resolve('ok'));
    await expect(failing).rejects.toThrow('503');
    await vi.advanceTimersByTimeAsync(1000);
    await expect(next).resolves.toBe('ok');
  });

  it('una cancelada mientras espera su turno no sale ni gasta su segundo', async () => {
    const schedule = createRequestThrottle(1000);
    const { started, task } = recorder();
    void schedule(task('a'));
    const controller = new AbortController();
    const cancelled = schedule(task('b'), controller.signal);
    const c = schedule(task('c'));
    controller.abort();
    const outcome = cancelled.catch((e: unknown) => (e as Error).name);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(outcome).resolves.toBe('AbortError');
    expect(started).toEqual([0, 1000]); // «c» sale en el turno que habría usado «b»
    await expect(c).resolves.toBe('c');
  });

  it('una ya cancelada al pedirla se rechaza sin salir', async () => {
    const schedule = createRequestThrottle(1000);
    const task = vi.fn(() => Promise.resolve('x'));
    const controller = new AbortController();
    controller.abort();
    await expect(schedule(task, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
    expect(task).not.toHaveBeenCalled();
  });
});
