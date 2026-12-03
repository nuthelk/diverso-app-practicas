import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import RefreshDataButton from '@/shared/ui/RefreshDataButton';
import { useLiveRefresh, type Refresher } from '@/shared/lib/useLiveRefresh';
import { toast } from '@/shared/lib/toast';

/** Una pantalla montada que se recarga con `refresh`. */
function DataScreen({ refresh }: { refresh: Refresher }) {
  useLiveRefresh(refresh);
  return null;
}

/** Una promesa que el test resuelve o rechaza cuando quiere. */
function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  cleanup();
  toast.set({ message: '' });
});

const button = () => screen.getByRole('button', { name: 'Actualizar datos' });
const icon = () => button().querySelector('svg')!;

describe('RefreshDataButton', () => {
  it('es un botón de ícono que se llama «Actualizar datos», con el mismo texto de ayuda', () => {
    render(<RefreshDataButton />);
    expect(button().getAttribute('title')).toBe('Actualizar datos');
    expect(button().getAttribute('type')).toBe('button');
    expect(button().getAttribute('aria-busy')).not.toBe('true');
    expect(icon().getAttribute('class')).not.toContain('animate-spin');
  });

  it('mientras recarga queda ocupado y el ícono gira (quieto con movimiento reducido); otro clic no repite la recarga', async () => {
    const pending = deferred();
    const refresh = vi.fn(() => pending.promise);
    render(
      <>
        <DataScreen refresh={refresh} />
        <RefreshDataButton />
      </>,
    );

    await act(async () => {
      fireEvent.click(button());
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(button().getAttribute('aria-busy')).toBe('true');
    expect(button().getAttribute('aria-disabled')).toBe('true');
    expect(icon().getAttribute('class')).toContain('animate-spin');
    expect(icon().getAttribute('class')).toContain('motion-reduce:animate-none');

    await act(async () => {
      fireEvent.click(button());
    });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toast.get().message).toBe('');

    await act(async () => {
      pending.resolve();
    });
    expect(button().getAttribute('aria-busy')).not.toBe('true');
    expect(button().hasAttribute('aria-disabled')).toBe(false);
    expect(icon().getAttribute('class')).not.toContain('animate-spin');
    expect(toast.get().message).toBe('Datos actualizados.');
  });

  it('al terminar se puede volver a usar', async () => {
    const refresh = vi.fn(() => Promise.resolve());
    render(
      <>
        <DataScreen refresh={refresh} />
        <RefreshDataButton />
      </>,
    );
    await act(async () => {
      fireEvent.click(button());
    });
    await act(async () => {
      fireEvent.click(button());
    });
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('si alguna pantalla no se pudo recargar lo dice y sugiere revisar la conexión', async () => {
    render(
      <>
        <DataScreen refresh={() => Promise.resolve()} />
        <DataScreen refresh={() => Promise.reject(new Error('Failed to fetch'))} />
        <RefreshDataButton />
      </>,
    );
    await act(async () => {
      fireEvent.click(button());
    });
    expect(toast.get().message).toBe('No se pudo actualizar. Revisa tu conexión.');
    expect(button().getAttribute('aria-busy')).not.toBe('true');
  });
});
