import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import Pager from '@/features/sales/components/Pager';
import { paginate } from '@/features/sales/model/pager';

afterEach(cleanup);

const rows = Array.from({ length: 25 }, (_, i) => i);

describe('paginador', () => {
  it('dice el tramo que se ve y pide la página vecina con «anterior» y «siguiente»', () => {
    const onPage = vi.fn();
    render(<Pager paged={paginate(rows, 1, 10)} onPage={onPage} />);
    expect(text(screen.getByRole('navigation', { name: 'Páginas' }))).toBe('11–20 de 25');
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(onPage).toHaveBeenLastCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(onPage).toHaveBeenLastCalledWith(0);
  });

  it('en la primera página no se puede ir atrás y en la última no se puede ir adelante', () => {
    const { rerender } = render(<Pager paged={paginate(rows, 0, 10)} onPage={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Página anterior' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement).disabled).toBe(false);
    rerender(<Pager paged={paginate(rows, 2, 10)} onPage={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('con una sola página no se dibuja', () => {
    render(<Pager paged={paginate(rows.slice(0, 5), 0, 10)} onPage={vi.fn()} />);
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
