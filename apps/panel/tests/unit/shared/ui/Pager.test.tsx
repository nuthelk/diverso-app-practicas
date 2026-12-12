import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { text } from '@tests/fixtures';
import Pager from '@/shared/ui/Pager';
import { paginate } from '@/shared/lib/pagination';

afterEach(cleanup);

const rows = Array.from({ length: 25 }, (_, i) => i);

describe('paginador', () => {
  it('dice el tramo que se ve y pide la página vecina con «anterior» y «siguiente»', () => {
    const onPage = vi.fn();
    render(<Pager paged={paginate(rows, 2, 10)} onPage={onPage} />);
    expect(text(screen.getByRole('navigation', { name: 'Páginas' }))).toBe('11–20 de 25');
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(onPage).toHaveBeenLastCalledWith(3);
    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(onPage).toHaveBeenLastCalledWith(1);
  });

  it('en la primera página no se puede ir atrás y en la última no se puede ir adelante', () => {
    const { rerender } = render(<Pager paged={paginate(rows, 1, 10)} onPage={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Página anterior' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement).disabled).toBe(false);
    rerender(<Pager paged={paginate(rows, 3, 10)} onPage={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Página siguiente' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('con una sola página no se dibuja', () => {
    render(<Pager paged={paginate(rows.slice(0, 5), 1, 10)} onPage={vi.fn()} />);
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('con «noun» el total lleva el sustantivo, en singular o en plural', () => {
    const { rerender } = render(<Pager paged={paginate(rows, 1, 7)} onPage={vi.fn()} noun={['reserva', 'reservas']} />);
    expect(screen.getByText('1–7 de 25 reservas')).toBeTruthy();
    rerender(<Pager paged={paginate([1], 1, 7)} onPage={vi.fn()} noun={['reserva', 'reservas']} detailed />);
    expect(screen.getByText('1–1 de 1 reserva')).toBeTruthy();
  });

  it('con «detailed» dice «Página 1 de 4» entre los botones', () => {
    const { rerender } = render(<Pager paged={paginate(rows, 1, 7)} onPage={vi.fn()} detailed />);
    expect(screen.getByText('Página 1 de 4')).toBeTruthy();
    rerender(<Pager paged={paginate(rows, 2, 7)} onPage={vi.fn()} detailed />);
    expect(screen.getByText('Página 2 de 4')).toBeTruthy();
  });

  it('con «detailed» y una sola página dice el tramo sin botones; sin filas dice 0–0', () => {
    const { rerender } = render(<Pager paged={paginate(rows.slice(0, 4), 1, 7)} onPage={vi.fn()} noun={['reserva', 'reservas']} detailed />);
    expect(screen.getByText('1–4 de 4 reservas')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Página siguiente' })).toBeNull();
    rerender(<Pager paged={paginate([], 1, 7)} onPage={vi.fn()} noun={['reserva', 'reservas']} detailed />);
    expect(screen.getByText('0–0 de 0 reservas')).toBeTruthy();
  });
});
