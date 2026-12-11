import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import Freshness from '@/features/overview/components/Freshness';
import { text } from '@tests/fixtures';

const START = new Date(Date.UTC(2026, 10, 3, 17, 0, 0));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(START);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Freshness', () => {
  it('dice cuánto hace que se trajeron los datos', () => {
    const { container } = render(<Freshness loadedAt={new Date(START.getTime() - 2 * 60_000)} />);
    expect(text(container)).toBe('Actualizado hace 2 min');
  });

  it('se va actualizando solo con el paso del tiempo', () => {
    const { container } = render(<Freshness loadedAt={START} />);
    expect(text(container)).toBe('Actualizado ahora');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(text(container)).toBe('Actualizado hace 1 min');
    act(() => {
      vi.advanceTimersByTime(60 * 60_000);
    });
    expect(text(container)).toBe('Actualizado hace 1 h');
  });

  it('con datos nuevos vuelve a decir «ahora»', () => {
    const { container, rerender } = render(<Freshness loadedAt={START} />);
    act(() => {
      vi.advanceTimersByTime(5 * 60_000);
    });
    expect(text(container)).toBe('Actualizado hace 5 min');
    rerender(<Freshness loadedAt={new Date()} />);
    expect(text(container)).toBe('Actualizado ahora');
  });

  it('sin datos todavía no dice nada', () => {
    const { container } = render(<Freshness loadedAt={null} />);
    expect(container.innerHTML).toBe('');
  });

  it('en el celular no se muestra (no cabe)', () => {
    const { container } = render(<Freshness loadedAt={START} />);
    expect(container.firstElementChild!.className).toContain('max-sm:hidden');
  });
});
