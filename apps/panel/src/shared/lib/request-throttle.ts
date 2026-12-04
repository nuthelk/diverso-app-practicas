/** Pone en fila tareas (peticiones) para un servicio externo con límite de frecuencia. */
export type RequestThrottle = <T>(task: () => Promise<T>, signal?: AbortSignal) => Promise<T>;

function abortError(signal: AbortSignal): unknown {
  return signal.reason ?? new DOMException('La petición se canceló.', 'AbortError');
}

/**
 * Una fila de a una: cada tarea arranca cuando terminó la anterior y pasaron al menos `intervalMs` desde que arrancó
 * la anterior (nunca hay dos en vuelo ni más de una por intervalo). Una tarea cancelada antes de su turno no sale ni
 * gasta su turno; una que falla no traba la fila.
 */
export function createRequestThrottle(intervalMs: number): RequestThrottle {
  let tail: Promise<unknown> = Promise.resolve();
  let lastStart = Number.NEGATIVE_INFINITY;

  return function schedule<T>(task: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    const run = tail.then(async () => {
      if (signal?.aborted) throw abortError(signal);
      const wait = lastStart + intervalMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      if (signal?.aborted) throw abortError(signal);
      lastStart = Date.now();
      return task();
    });
    tail = run.catch(() => {});
    return run;
  };
}
