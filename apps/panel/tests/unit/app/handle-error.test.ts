import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleError } from '@/app/handle-error';

// Era `tests/unit/hooks.client.test.ts` (el `handleError` de SvelteKit); la entrada se reduce a lo que se usa: error y estado.
const input = (error: unknown, status: number) => ({ error, status });

afterEach(() => vi.restoreAllMocks());

describe('handleError del cliente', () => {
  it('un error inesperado se registra en la consola y la página de error recibe su texto legible', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const e = new Error('Boom');
    const r = handleError(input(e, 500));
    expect(consoleSpy).toHaveBeenCalledWith(e);
    expect(r).toEqual({ message: expect.any(String) });
  });

  it('una ruta que no existe (404) es esperada: la página de error la muestra sin llenar la consola', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = handleError(input(new Error('Not found: /'), 404));
    expect(consoleSpy).not.toHaveBeenCalled();
    expect(r).toEqual({ message: expect.any(String) });
  });
});
