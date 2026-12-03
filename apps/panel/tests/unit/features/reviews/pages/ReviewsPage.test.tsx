import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { text } from '@tests/fixtures';

vi.mock('@/features/reviews/api/reviews.api', () => ({ agencyReviews: vi.fn() }));

import { agencyReviews } from '@/features/reviews/api/reviews.api';
import ReviewsPage from '@/features/reviews/pages/ReviewsPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';
import type { AgencyReview } from '@/features/reviews/model/reviews';

const mock = vi.mocked(agencyReviews);

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

/** `n` reseñas, de la más nueva a la más antigua, con ids desde `offset`. */
const page = (n: number, offset = 0): AgencyReview[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `r-${offset + i}`,
    calificacion: 5 - ((offset + i) % 5),
    comentario: `Comentario ${offset + i}`,
    nombre_corto: 'Laura V.',
    plan_titulo: 'Río Claro 2 días con hospedaje',
    created_at: '2026-10-01T20:00:00Z',
  }));

const items = (c: ParentNode) => [...c.querySelectorAll('[data-review]')];
const loadMoreButton = () => screen.queryByRole('button', { name: 'Cargar más' });

async function renderPage() {
  const r = render(<ReviewsPage />);
  await screen.findByRole('heading', { level: 1, name: 'Reseñas' });
  return r;
}

describe('ResenasPage · primera página', () => {
  it('muestra el título, el esqueleto mientras carga y pide 20 desde 0', async () => {
    let deliver!: (r: AgencyReview[]) => void;
    mock.mockReturnValue(new Promise((res) => (deliver = res)));
    render(<ReviewsPage />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(mock).toHaveBeenCalledWith({ limit: 20, offset: 0 });
    deliver(page(2));
    expect(await screen.findByRole('heading', { level: 1, name: 'Reseñas' })).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('cada reseña lleva estrellas, comentario, nombre corto, plan y fecha', async () => {
    mock.mockResolvedValue([
      { ...page(1)[0], calificacion: 4, comentario: 'Paisajes de postal.', created_at: '2026-10-31T20:00:00Z' },
      { ...page(1, 1)[0], calificacion: 5, comentario: null, nombre_corto: 'Daniela C.', plan_titulo: 'Cascadas' },
    ]);
    const { container } = await renderPage();
    const list = items(container);
    expect(list).toHaveLength(2);
    expect(within(list[0] as HTMLElement).getByRole('img', { name: '4 de 5 estrellas' })).toBeTruthy();
    expect(text(list[0].querySelector('blockquote'))).toBe('Paisajes de postal.');
    expect(text(list[0].querySelector('figcaption'))).toMatch(/^Laura V\. · Río Claro 2 días con hospedaje · /);
    expect(list[0].querySelector('time')!.getAttribute('title')).toBe('31 de octubre de 2026');
    expect(list[1].querySelector('blockquote')).toBeNull(); // solo estrellas
    expect(text(list[1].querySelector('figcaption'))).toMatch(/^Daniela C\. · Cascadas · /);
  });

  it('con menos de 20 no ofrece «Cargar más»', async () => {
    mock.mockResolvedValue(page(7));
    const { container } = await renderPage();
    expect(items(container)).toHaveLength(7);
    expect(loadMoreButton()).toBeNull();
  });

  it('sin reseñas lo dice simple', async () => {
    mock.mockResolvedValue([]);
    const { container } = await renderPage();
    expect(items(container)).toHaveLength(0);
    expect(screen.getByText('Aún no tienes reseñas')).toBeTruthy();
    expect(loadMoreButton()).toBeNull();
  });

  it('si falla, avisa con el error y «Reintentar» vuelve a pedir la primera página', async () => {
    mock.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(page(3));
    const { container } = await renderPage();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(items(container)).toHaveLength(0);
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(items(container)).toHaveLength(3));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mock).toHaveBeenNthCalledWith(2, { limit: 20, offset: 0 });
  });
});

describe('ResenasPage · cargar más', () => {
  it('con 20 ofrece «Cargar más»: pide desde 20, agrega las siguientes y lo oculta si la página viene corta', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(5, 20));
    const { container } = await renderPage();
    expect(items(container)).toHaveLength(20);
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(25));
    expect(mock).toHaveBeenNthCalledWith(2, { limit: 20, offset: 20 });
    expect(items(container).map((i) => text(i.querySelector('blockquote'))).slice(19, 22)).toEqual([
      'Comentario 19',
      'Comentario 20',
      'Comentario 21',
    ]);
    expect(loadMoreButton()).toBeNull();
  });

  it('una página completa de repetidas sigue ofreciendo «Cargar más» y la siguiente pide desde 40', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(1, 20));
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadMoreButton()).toBeTruthy());
    expect(items(container)).toHaveLength(20);
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(21));
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 40 });
  });

  it('tras «Cargar más» el foco va a la primera reseña nueva, aunque el botón desaparezca', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(5, 20));
    const { container } = await renderPage();
    loadMoreButton()!.focus();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(25));
    await waitFor(() => expect(document.activeElement).toBe(items(container)[20].closest('li')));
    expect(loadMoreButton()).toBeNull();
  });

  it('con otra página completa sigue ofreciéndolo y pide desde 40', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(20, 20)).mockResolvedValueOnce([]);
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(40));
    expect(loadMoreButton()).toBeTruthy();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(loadMoreButton()).toBeNull());
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 40 });
    expect(items(container)).toHaveLength(40);
  });

  it('mientras llega la página el botón queda deshabilitado: un segundo clic no repite la petición', async () => {
    let deliver!: (r: AgencyReview[]) => void;
    mock.mockResolvedValueOnce(page(20)).mockReturnValueOnce(new Promise((res) => (deliver = res)));
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    const button = screen.getByRole('button', { name: /Cargando/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    await fireEvent.click(button);
    expect(mock).toHaveBeenCalledTimes(2);
    deliver(page(1, 20));
    await waitFor(() => expect(items(container)).toHaveLength(21));
  });

  it('una reseña que se repite entre páginas (llegó una nueva en medio) no sale dos veces', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce([page(1, 19)[0], ...page(3, 20)]);
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(23));
    expect(loadMoreButton()).toBeNull(); // la página trajo menos de 20
  });

  it('si falla conserva lo cargado, avisa y «Reintentar» pide la misma página', async () => {
    mock.mockResolvedValueOnce(page(20)).mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(page(2, 20));
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(items(container)).toHaveLength(20);
    expect(screen.getByRole('heading', { level: 1, name: 'Reseñas' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(items(container)).toHaveLength(22));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 20 });
    expect(loadMoreButton()).toBeNull();
  });
});

describe('ResenasPage · «Actualizar datos»', () => {
  const newest: AgencyReview = { ...page(1, 99)[0], id: 'r-new', comentario: 'Recién escrita' };
  const comments = (c: ParentNode) => items(c).map((i) => text(i.querySelector('blockquote')));

  it('pone arriba las reseñas nuevas sin perder lo ya cargado, y «Cargar más» sigue desde donde debe', async () => {
    mock.mockResolvedValueOnce(page(20));
    const { container } = await renderPage();
    mock.mockResolvedValueOnce([newest, ...page(19)]);

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(mock).toHaveBeenNthCalledWith(2, { limit: 20, offset: 0 });
    expect(items(container)).toHaveLength(21);
    expect(comments(container)[0]).toBe('Recién escrita');
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();

    // Todo se corrió una fila: la página siguiente empieza en 21.
    mock.mockResolvedValueOnce(page(3, 20));
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(24));
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 21 });
  });

  it('si falla lo avisa (la recarga se rechaza) y la lista sigue igual', async () => {
    mock.mockResolvedValueOnce(page(3));
    const { container } = await renderPage();
    mock.mockRejectedValueOnce(new Error('sin red'));

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(items(container)).toHaveLength(3);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('tras un error de carga, una recarga que funciona muestra las reseñas', async () => {
    mock.mockRejectedValueOnce(new Error('sin red'));
    const { container } = await renderPage();
    expect(screen.getByRole('alert')).toBeTruthy();
    mock.mockResolvedValueOnce(page(3));

    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(items(container)).toHaveLength(3);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
