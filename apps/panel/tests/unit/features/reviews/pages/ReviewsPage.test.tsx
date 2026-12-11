import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { text } from '@tests/fixtures';

vi.mock('@/features/reviews/api/reviews.api', () => ({ agencyReviews: vi.fn() }));
vi.mock('@/features/reviews/api/replies.api', () => ({ reviewReplies: vi.fn(), replyToReview: vi.fn() }));
vi.mock('@/features/reviews/api/summary.api', () => ({ myReviewsSummary: vi.fn() }));

import { agencyReviews } from '@/features/reviews/api/reviews.api';
import { replyToReview, reviewReplies } from '@/features/reviews/api/replies.api';
import { myReviewsSummary } from '@/features/reviews/api/summary.api';
import { reviewChanges } from '@/features/reviews/model/review-changes';
import type { ReviewsSummary } from '@/features/reviews/model/summary';
import ReviewsPage from '@/features/reviews/pages/ReviewsPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';
import { toast } from '@/shared/lib/toast';
import type { AgencyReview } from '@/features/reviews/model/reviews';
import type { ReviewReply } from '@/features/reviews/model/replies';

const mock = vi.mocked(agencyReviews);
const repliesMock = vi.mocked(reviewReplies);
const replyMock = vi.mocked(replyToReview);
const summaryMock = vi.mocked(myReviewsSummary);

beforeEach(() => {
  // Sin respuestas ni calificación general salvo que la prueba diga otra cosa.
  repliesMock.mockResolvedValue(new Map());
  summaryMock.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  toast.set({ message: '' });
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
const loadMoreButton = () => screen.queryByRole('button', { name: 'Cargar más reseñas' });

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
    expect(text(list[0].querySelector('b'))).toBe('Laura V.');
    expect(text(list[0].querySelector('time')!.parentElement)).toMatch(/^Río Claro 2 días con hospedaje · /);
    expect(list[0].querySelector('time')!.getAttribute('title')).toBe('31 de octubre de 2026');
    expect(list[1].querySelector('blockquote')).toBeNull(); // solo estrellas
    expect(text(list[1].querySelector('b'))).toBe('Daniela C.');
    expect(text(list[1].querySelector('time')!.parentElement)).toMatch(/^Cascadas · /);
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
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 0 });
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
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 1 });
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
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 0 });
    });
    expect(items(container)).toHaveLength(3);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

/** Una respuesta de la agencia (lo que devuelve la capa de datos, ya con nombres del modelo). */
const reply = (partial: Partial<ReviewReply> = {}): ReviewReply => ({
  text: 'Gracias por venir, Laura.',
  createdAt: '2026-11-02T15:00:00Z',
  editedAt: null,
  ...partial,
});

/** El `<li>` de la reseña número [i]: la reseña, su respuesta y su formulario. */
const card = (c: ParentNode, i: number) => items(c)[i].closest('li') as HTMLElement;
const replyOf = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-reply]');
const answerButton = (el: HTMLElement) => within(el).queryByRole('button', { name: /^Responder/ });
const editButton = (el: HTMLElement) => within(el).queryByRole('button', { name: /^Editar respuesta/ });
const replyField = () => screen.getByRole('textbox', { name: 'Escribe tu respuesta' }) as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(replyField(), { target: { value } });

describe('ResenasPage · respuestas de la agencia', () => {
  it('pide las respuestas de las reseñas en pantalla en una sola consulta y muestra cada una debajo de su reseña', async () => {
    mock.mockResolvedValueOnce(page(3));
    repliesMock.mockResolvedValueOnce(
      new Map([
        ['r-0', reply()],
        ['r-2', reply({ text: 'Te esperamos de nuevo.', editedAt: '2026-11-04T10:00:00Z' })],
      ]),
    );
    const { container } = await renderPage();
    expect(repliesMock).toHaveBeenCalledTimes(1);
    expect(repliesMock).toHaveBeenCalledWith(['r-0', 'r-1', 'r-2']);

    const first = card(container, 0);
    expect(text(replyOf(first))).toContain('Tu respuesta · 2 de noviembre de 2026');
    expect(text(replyOf(first))).toContain('Gracias por venir, Laura.');
    expect(text(replyOf(first))).not.toContain('(editada)');
    expect(replyOf(first)!.querySelector('time')!.getAttribute('datetime')).toBe('2026-11-02');
    expect(editButton(first)).toBeTruthy();
    expect(answerButton(first)).toBeNull();

    const second = card(container, 1);
    expect(replyOf(second)).toBeNull();
    expect(answerButton(second)).toBeTruthy();
    expect(editButton(second)).toBeNull();

    expect(text(replyOf(card(container, 2)))).toContain('2 de noviembre de 2026 (editada)');
    expect(text(replyOf(card(container, 2)))).toContain('Te esperamos de nuevo.');
    // La respuesta no se confunde con el comentario del viajero.
    expect(text(card(container, 0).querySelector('blockquote'))).toBe('Comentario 0');
  });

  it('los botones dicen a quién se responde (hay uno por reseña)', async () => {
    mock.mockResolvedValueOnce(page(2));
    repliesMock.mockResolvedValueOnce(new Map([['r-1', reply()]]));
    const { container } = await renderPage();
    const answer = answerButton(card(container, 0))!;
    expect(answer.textContent).toMatch(/^Responder/);
    expect(within(card(container, 0)).getByRole('button', { name: 'Responder a Laura V.' })).toBe(answer);
    expect(within(card(container, 1)).getByRole('button', { name: 'Editar respuesta a Laura V.' })).toBeTruthy();
  });

  it('«Cargar más» pide las respuestas solo de la página nueva', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(2, 20));
    repliesMock.mockResolvedValueOnce(new Map()).mockResolvedValueOnce(new Map([['r-21', reply()]]));
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(22));
    expect(repliesMock).toHaveBeenNthCalledWith(2, ['r-20', 'r-21']);
    expect(replyOf(card(container, 21))).toBeTruthy();
    expect(replyOf(card(container, 20))).toBeNull();
  });

  it('si fallan las respuestas falla la carga: no ofrece «Responder» en una reseña que quizá ya tiene respuesta', async () => {
    mock.mockResolvedValue(page(2));
    repliesMock.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(new Map([['r-0', reply()]]));
    const { container } = await renderPage();
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(items(container)).toHaveLength(0);
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(items(container)).toHaveLength(2));
    expect(replyOf(card(container, 0))).toBeTruthy();
  });

  it('si fallan las respuestas de «Cargar más», conserva lo cargado y «Reintentar» pide la misma página', async () => {
    mock.mockResolvedValueOnce(page(20)).mockResolvedValueOnce(page(2, 20)).mockResolvedValueOnce(page(2, 20));
    repliesMock.mockResolvedValueOnce(new Map()).mockRejectedValueOnce(new Error('sin red'));
    const { container } = await renderPage();
    await fireEvent.click(loadMoreButton()!);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(items(container)).toHaveLength(20);
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(items(container)).toHaveLength(22));
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 20 });
  });

  it('«Responder» abre el formulario con el foco en «Escribe tu respuesta», explica que no se puede borrar y cuenta los caracteres', async () => {
    mock.mockResolvedValueOnce(page(2));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);

    const field = replyField();
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(card(container, 0).contains(field)).toBe(true);
    expect(answerButton(card(container, 0))).toBeNull();
    expect(field.value).toBe('');
    expect(field.maxLength).toBe(1000);

    const help = screen.getByText('Los viajeros verán tu respuesta debajo de la reseña. Puedes editarla, pero no borrarla.');
    const counter = screen.getByText('0 / 1000');
    const describedBy = field.getAttribute('aria-describedby')!.split(' ');
    expect(describedBy).toContain(help.id);
    expect(describedBy).toContain(counter.id);

    type('Gracias');
    expect(screen.getByText('7 / 1000')).toBeTruthy();
    type('  Gracias  ');
    expect(screen.getByText('7 / 1000')).toBeTruthy(); // cuenta lo que se guardará
    expect(within(card(container, 0)).getByRole('button', { name: 'Publicar respuesta' })).toBeTruthy();
    expect(within(card(container, 0)).getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    // Solo se abre el de esa reseña.
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
  });

  it('al llegar a 1000 caracteres lo anuncia en una región en vivo', async () => {
    mock.mockResolvedValueOnce(page(1));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);
    const live = card(container, 0).querySelector('[aria-live="polite"]')!;
    expect(text(live)).toBe('');
    type('a'.repeat(1000));
    expect(screen.getByText('1000 / 1000')).toBeTruthy();
    expect(text(live)).toBe('Llegaste al máximo de 1000 caracteres.');
  });

  it('valida antes de mandar: vacía o de un carácter no llama al servidor, lo dice y deja el foco en el campo', async () => {
    mock.mockResolvedValueOnce(page(1));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);

    // Antes de intentarlo no se marca nada.
    expect(screen.queryByRole('alert')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));
    expect(screen.getByRole('alert').textContent).toBe('Escribe tu respuesta.');
    expect(replyField().getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(document.activeElement).toBe(replyField()));

    // Tras el intento, el error sigue lo que se escribe.
    type(' a ');
    expect(screen.getByRole('alert').textContent).toBe('La respuesta debe tener al menos 2 caracteres.');
    type('ok');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(replyField().getAttribute('aria-invalid')).toBeNull();
    expect(replyMock).not.toHaveBeenCalled();
  });

  it('publicar: manda el texto, actualiza la tarjeta sin recargar, avisa y lleva el foco a la respuesta', async () => {
    mock.mockResolvedValueOnce(page(2));
    replyMock.mockResolvedValueOnce(reply({ text: 'Gracias por venir', createdAt: '2026-11-03T15:00:00Z' }));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 1))!);
    type('  Gracias por venir ');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));

    await waitFor(() => expect(replyOf(card(container, 1))).toBeTruthy());
    expect(replyMock).toHaveBeenCalledWith('r-1', '  Gracias por venir ');
    expect(text(replyOf(card(container, 1)))).toContain('Tu respuesta · 3 de noviembre de 2026');
    expect(text(replyOf(card(container, 1)))).toContain('Gracias por venir');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(toast.get().message).toBe('Respuesta publicada.');
    await waitFor(() => expect(document.activeElement).toBe(replyOf(card(container, 1))));
    // Sin recargar la lista ni las respuestas.
    expect(mock).toHaveBeenCalledTimes(1);
    expect(repliesMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('mientras guarda, «Publicar respuesta» queda deshabilitado (un segundo envío no repite) y no se puede cancelar', async () => {
    let deliver!: (r: ReviewReply) => void;
    mock.mockResolvedValueOnce(page(1));
    replyMock.mockReturnValueOnce(new Promise((res) => (deliver = res)));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);
    type('Gracias');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));

    const saving = screen.getByRole('button', { name: /Publicando/ }) as HTMLButtonElement;
    expect(saving.disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(replyField().form!);
    fireEvent.keyDown(replyField(), { key: 'Escape' });
    expect(replyMock).toHaveBeenCalledTimes(1);
    expect(replyField().value).toBe('Gracias');

    await act(async () => deliver(reply({ text: 'Gracias' })));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());
  });

  it('si el servidor lo rechaza muestra el error traducido en el formulario y conserva el texto', async () => {
    mock.mockResolvedValueOnce(page(1));
    replyMock.mockRejectedValueOnce({ message: 'NO_ES_TU_RESENA', code: 'P0001' }).mockResolvedValueOnce(reply());
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);
    type('Gracias por venir');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Solo puedes responder reseñas de los planes de tu agencia.');
    expect(card(container, 0).contains(alert)).toBe(true);
    expect(replyField().value).toBe('Gracias por venir');
    expect(replyField().getAttribute('aria-invalid')).toBeNull(); // el texto no es el problema
    expect(replyOf(card(container, 0))).toBeNull();
    expect(toast.get().message).toBe('');
    expect((screen.getByRole('button', { name: 'Publicar respuesta' }) as HTMLButtonElement).disabled).toBe(false);

    // Reintentar con el mismo texto funciona y limpia el error.
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('«Cancelar» cierra sin guardar, devuelve el foco a «Responder» y la próxima vez empieza vacío', async () => {
    mock.mockResolvedValueOnce(page(1));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 0))!);
    type('Borrador');
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(answerButton(card(container, 0))));
    expect(replyMock).not.toHaveBeenCalled();
    await fireEvent.click(answerButton(card(container, 0))!);
    expect(replyField().value).toBe('');
  });

  it('Escape cierra sin guardar y devuelve el foco al botón que abrió el formulario', async () => {
    mock.mockResolvedValueOnce(page(2));
    repliesMock.mockResolvedValueOnce(new Map([['r-1', reply()]]));
    const { container } = await renderPage();

    await fireEvent.click(answerButton(card(container, 0))!);
    fireEvent.keyDown(replyField(), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(answerButton(card(container, 0))));

    await fireEvent.click(editButton(card(container, 1))!);
    type('Otra cosa');
    fireEvent.keyDown(replyField(), { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(editButton(card(container, 1))));
    expect(text(replyOf(card(container, 1)))).toContain('Gracias por venir, Laura.');
    expect(replyMock).not.toHaveBeenCalled();
  });

  it('editar: abre con el texto actual y «Guardar cambios»; al guardar avisa «Respuesta actualizada.» y la marca «(editada)»', async () => {
    mock.mockResolvedValueOnce(page(1));
    repliesMock.mockResolvedValueOnce(new Map([['r-0', reply()]]));
    replyMock.mockResolvedValueOnce(reply({ text: 'Gracias, Laura. ¡Vuelve pronto!', editedAt: '2026-11-05T10:00:00Z' }));
    const { container } = await renderPage();

    await fireEvent.click(editButton(card(container, 0))!);
    expect(replyField().value).toBe('Gracias por venir, Laura.');
    await waitFor(() => expect(document.activeElement).toBe(replyField()));
    // Mientras se edita, el texto está en el campo: la respuesta no se repite encima.
    expect(replyOf(card(container, 0))).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publicar respuesta' })).toBeNull();

    type('Gracias, Laura. ¡Vuelve pronto!');
    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());
    expect(replyMock).toHaveBeenCalledWith('r-0', 'Gracias, Laura. ¡Vuelve pronto!');
    expect(text(replyOf(card(container, 0)))).toContain('(editada)');
    expect(text(replyOf(card(container, 0)))).toContain('Gracias, Laura. ¡Vuelve pronto!');
    expect(toast.get().message).toBe('Respuesta actualizada.');
    await waitFor(() => expect(document.activeElement).toBe(replyOf(card(container, 0))));
  });

  it('guardar sin cambiar el texto cierra sin llamar al servidor (no la marca «editada» por nada)', async () => {
    mock.mockResolvedValueOnce(page(1));
    repliesMock.mockResolvedValueOnce(new Map([['r-0', reply()]]));
    const { container } = await renderPage();
    await fireEvent.click(editButton(card(container, 0))!);
    type('  Gracias por venir, Laura. ');
    await fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(screen.queryByRole('textbox')).toBeNull();
    expect(replyMock).not.toHaveBeenCalled();
    expect(text(replyOf(card(container, 0)))).not.toContain('(editada)');
    await waitFor(() => expect(document.activeElement).toBe(editButton(card(container, 0))));
  });

  it('una reseña de una cuenta eliminada sale como «Viajero» y también se puede responder', async () => {
    mock.mockResolvedValueOnce([{ ...page(1)[0], nombre_corto: 'Viajero' }]);
    replyMock.mockResolvedValueOnce(reply({ text: 'Gracias' }));
    const { container } = await renderPage();
    expect(text(card(container, 0).querySelector('b'))).toBe('Viajero');
    await fireEvent.click(within(card(container, 0)).getByRole('button', { name: 'Responder a Viajero' }));
    type('Gracias');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());
    expect(replyMock).toHaveBeenCalledWith('r-0', 'Gracias');
  });
});

describe('ResenasPage · «Actualizar datos» con respuestas', () => {
  const newest: AgencyReview = { ...page(1, 99)[0], id: 'r-new', comentario: 'Recién escrita' };

  it('trae las respuestas de todo lo que se ve: conserva las que había y suma las nuevas', async () => {
    mock.mockResolvedValueOnce(page(3));
    repliesMock.mockResolvedValueOnce(new Map([['r-0', reply()]]));
    const { container } = await renderPage();

    mock.mockResolvedValueOnce([newest, ...page(3)]);
    repliesMock.mockResolvedValueOnce(
      new Map([
        ['r-0', reply()],
        ['r-2', reply({ text: 'Respondida en otra pestaña', createdAt: '2026-11-04T10:00:00Z' })],
      ]),
    );
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 0 });
    });

    expect(repliesMock).toHaveBeenNthCalledWith(2, ['r-new', 'r-0', 'r-1', 'r-2']);
    expect(items(container)).toHaveLength(4);
    expect(replyOf(card(container, 0))).toBeNull();
    expect(text(replyOf(card(container, 1)))).toContain('Gracias por venir, Laura.');
    expect(replyOf(card(container, 2))).toBeNull();
    expect(text(replyOf(card(container, 3)))).toContain('Respondida en otra pestaña');
  });

  it('si fallan las respuestas, la recarga se rechaza y la lista sigue igual (con sus respuestas)', async () => {
    mock.mockResolvedValueOnce(page(3));
    repliesMock.mockResolvedValueOnce(new Map([['r-0', reply()]]));
    const { container } = await renderPage();

    mock.mockResolvedValueOnce([newest, ...page(3)]);
    repliesMock.mockRejectedValueOnce(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 1 });
    });
    expect(items(container)).toHaveLength(3);
    expect(replyOf(card(container, 0))).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('si fallan las respuestas tras 20 reseñas nuevas, «Cargar más» sigue pidiendo desde donde iba', async () => {
    mock.mockResolvedValueOnce(page(20));
    const { container } = await renderPage();

    mock.mockResolvedValueOnce(page(20, 100));
    repliesMock.mockRejectedValueOnce(new Error('sin red'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 2, failed: 1 });
    });
    expect(items(container)).toHaveLength(20);
    expect(text(items(container)[0].querySelector('blockquote'))).toBe('Comentario 0');

    mock.mockResolvedValueOnce(page(1, 20));
    await fireEvent.click(loadMoreButton()!);
    await waitFor(() => expect(items(container)).toHaveLength(21));
    expect(mock).toHaveBeenNthCalledWith(3, { limit: 20, offset: 20 });
  });

  it('un formulario abierto sigue abierto, con lo escrito, tras una recarga en silencio', async () => {
    mock.mockResolvedValueOnce(page(2));
    const { container } = await renderPage();
    await fireEvent.click(answerButton(card(container, 1))!);
    type('A medio escribir');

    mock.mockResolvedValueOnce([newest, ...page(2)]);
    await act(async () => {
      await refreshAll();
    });
    expect(items(container)).toHaveLength(3);
    expect(card(container, 2).contains(replyField())).toBe(true);
    expect(replyField().value).toBe('A medio escribir');
  });

  it('una recarga que salió antes de publicar no borra la respuesta recién publicada', async () => {
    mock.mockResolvedValueOnce(page(1));
    const { container } = await renderPage();

    // La recarga ya trajo las reseñas y espera las respuestas (todavía sin la nueva)…
    let deliverReplies!: (r: Map<string, ReviewReply>) => void;
    mock.mockResolvedValueOnce(page(1));
    repliesMock.mockReturnValueOnce(new Promise((res) => (deliverReplies = res)));
    let refresh!: Promise<unknown>;
    await act(async () => {
      refresh = refreshAll();
    });

    // …mientras tanto se publica la respuesta…
    replyMock.mockResolvedValueOnce(reply({ text: 'Recién publicada', createdAt: '2026-11-03T15:00:00Z' }));
    await fireEvent.click(answerButton(card(container, 0))!);
    type('Recién publicada');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());

    // …y la recarga termina con lo que había antes de publicar.
    await act(async () => {
      deliverReplies(new Map());
      await refresh;
    });
    expect(text(replyOf(card(container, 0)))).toContain('Recién publicada');
  });
});

/** La calificación general de la agencia: 6 reseñas, 2 sin responder. */
const summary = (partial: Partial<ReviewsSummary> = {}): ReviewsSummary => ({
  total: 6,
  average: 4.5,
  distribution: [
    { stars: 5, count: 4 },
    { stars: 4, count: 1 },
    { stars: 3, count: 1 },
    { stars: 2, count: 0 },
    { stars: 1, count: 0 },
  ],
  plans: [
    { title: 'Guatapé', average: 4.8, count: 4 },
    { title: 'Río Claro', average: 4, count: 2 },
  ],
  reviews: 6,
  unanswered: 2,
  ...partial,
});

const inPlan = (plan: string, i: number, offset = 0): AgencyReview => ({ ...page(1, offset + i)[0], plan_titulo: plan });

describe('ResenasPage · calificación general', () => {
  it('muestra el promedio, el total, cuántas reseñas tiene cada calificación y el promedio de cada plan', async () => {
    mock.mockResolvedValueOnce(page(2));
    summaryMock.mockResolvedValue(summary());
    await renderPage();
    const card = await screen.findByRole('region', { name: 'Calificación general' });

    expect(within(card).getByText('4,5')).toBeTruthy();
    expect(within(card).getByText('6 reseñas')).toBeTruthy();
    const distribution = within(card).getByRole('list', { name: 'Reseñas por calificación' });
    expect(within(distribution).getAllByRole('listitem').map((li) => text(li))).toEqual([
      '5 estrellas4',
      '4 estrellas1',
      '3 estrellas1',
      '2 estrellas0',
      '1 estrellas0',
    ]);
    expect(within(distribution).getByRole('meter', { name: '5 estrellas: 4 de 6 reseñas' }).getAttribute('aria-valuenow')).toBe('4');
    const plans = within(card).getByRole('heading', { level: 3, name: 'Promedio por plan' }).nextElementSibling as HTMLElement;
    expect(within(plans).getAllByRole('listitem').map((li) => text(li))).toEqual([
      expect.stringContaining('Guatapé'),
      expect.stringContaining('Río Claro'),
    ]);
    expect(within(plans).getByRole('img', { name: '4,8 de 5 estrellas' })).toBeTruthy();
    expect(text(within(plans).getAllByRole('listitem')[0])).toContain('4,8');
  });

  it('mientras llega muestra un marcador y si falla lo dice y deja reintentar sin tocar la lista', async () => {
    mock.mockResolvedValueOnce(page(2));
    summaryMock.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(summary());
    const { container } = await renderPage();
    const region = await screen.findByRole('region', { name: 'Calificación general' });
    expect(within(region).getByRole('alert')).toBeTruthy();
    expect(items(container)).toHaveLength(2);

    await fireEvent.click(within(region).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('6 reseñas')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('el título de la lista cuenta todas las reseñas y el pie dice cuántas se ven', async () => {
    mock.mockResolvedValueOnce(page(20));
    summaryMock.mockResolvedValue(summary({ reviews: 124, total: 124, unanswered: 0 }));
    await renderPage();
    const list = await screen.findByRole('region', { name: 'Reseñas' });
    expect(text(list.querySelector('h2')!.parentElement!.parentElement)).toContain('124');
    expect(within(list).getByText('Mostrando 20 de 124 reseñas')).toBeTruthy();
  });

  it('publicar una respuesta avisa que una reseña cambió (el menú y la calificación vuelven a contar)', async () => {
    mock.mockResolvedValueOnce(page(1));
    replyMock.mockResolvedValueOnce(reply({ text: 'Gracias' }));
    const { container } = await renderPage();
    const before = reviewChanges.get().version;
    await fireEvent.click(answerButton(card(container, 0))!);
    type('Gracias');
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar respuesta' }));
    await waitFor(() => expect(replyOf(card(container, 0))).toBeTruthy());
    expect(reviewChanges.get().version).toBe(before + 1);
    await waitFor(() => expect(summaryMock).toHaveBeenCalledTimes(2));
  });
});

describe('ResenasPage · filtros', () => {
  const planSelect = () => screen.getByRole('button', { name: /^Filtrar reseñas por plan/ });
  const replyFilters = () => screen.getByRole('group', { name: 'Qué reseñas ver' });
  const comments = (c: ParentNode) => items(c).map((i) => text(i.querySelector('blockquote')));

  async function renderFiltered() {
    mock.mockResolvedValueOnce([inPlan('Guatapé', 0), inPlan('Río Claro', 1), inPlan('Guatapé', 2)]);
    repliesMock.mockResolvedValueOnce(new Map([['r-1', reply()]]));
    summaryMock.mockResolvedValue(summary({ reviews: 3, total: 3, unanswered: 2 }));
    const r = await renderPage();
    await screen.findByRole('region', { name: 'Calificación general' });
    return r;
  }

  it('ofrece «Todas», «Sin responder» con cuántas faltan y «Respondidas», con «Todas» elegida', async () => {
    await renderFiltered();
    expect(within(replyFilters()).getAllByRole('button').map((b) => text(b))).toEqual(['Todas', 'Sin responder 2', 'Respondidas']);
    expect(within(replyFilters()).getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('«Sin responder» deja las que no tienen respuesta y «Respondidas» las que sí', async () => {
    const { container } = await renderFiltered();
    await fireEvent.click(within(replyFilters()).getByRole('button', { name: /^Sin responder/ }));
    expect(comments(container)).toEqual(['Comentario 0', 'Comentario 2']);
    expect(within(replyFilters()).getByRole('button', { name: /^Sin responder/ }).getAttribute('aria-pressed')).toBe('true');

    await fireEvent.click(within(replyFilters()).getByRole('button', { name: 'Respondidas' }));
    expect(comments(container)).toEqual(['Comentario 1']);
    expect(mock).toHaveBeenCalledTimes(1); // filtra lo ya cargado, sin volver a pedir
  });

  it('el plan lista los planes con reseñas y deja las de ese plan; se combina con «Sin responder»', async () => {
    const { container } = await renderFiltered();
    await fireEvent.click(planSelect());
    expect(screen.getAllByRole('option').map((o) => text(o))).toEqual(['Todos los planes', 'Guatapé', 'Río Claro']);
    await fireEvent.click(screen.getByRole('option', { name: 'Guatapé' }));
    expect(comments(container)).toEqual(['Comentario 0', 'Comentario 2']);

    await fireEvent.click(within(replyFilters()).getByRole('button', { name: 'Respondidas' }));
    expect(comments(container)).toEqual([]);
    expect(screen.getByText('Ninguna reseña cumple los filtros')).toBeTruthy();

    await fireEvent.click(planSelect());
    await fireEvent.click(screen.getByRole('option', { name: 'Todos los planes' }));
    expect(comments(container)).toEqual(['Comentario 1']);
  });

  it('con filtro y más por cargar, el pie dice cuántas hay y «Cargar más reseñas» sigue ahí', async () => {
    mock.mockResolvedValueOnce(page(20));
    summaryMock.mockResolvedValue(summary({ reviews: 124, total: 124, unanswered: 30 }));
    await renderPage();
    await screen.findByRole('region', { name: 'Calificación general' });
    await fireEvent.click(within(replyFilters()).getByRole('button', { name: /^Sin responder/ }));
    expect(screen.getByText('Mostrando 20 de 30 reseñas')).toBeTruthy();
    expect(loadMoreButton()).toBeTruthy();
  });
});
