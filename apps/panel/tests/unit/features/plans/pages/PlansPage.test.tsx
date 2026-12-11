import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { cancellationPreview, cancellationResult, planDate, plan, text } from '@tests/fixtures';

vi.mock('@/features/sales/api/sales.api', () => ({ mySales: vi.fn() }));
vi.mock('@/features/plans/api/plans.api', () => ({
  publishPlan: vi.fn(),
  addPlanDate: vi.fn(),
  deletePlanDate: vi.fn(),
  departureCancellationPreview: vi.fn(),
  cancelDeparture: vi.fn(),
}));

import { mySales } from '@/features/sales/api/sales.api';
import { cancelDeparture, departureCancellationPreview, publishPlan } from '@/features/plans/api/plans.api';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { answer } from '@/shared/lib/confirm';
import PlansPage from '@/features/plans/pages/PlansPage';
import { refreshAll } from '@/shared/lib/useLiveRefresh';
import type { Plan } from '@/features/plans/model/plan';

const mySalesMock = vi.mocked(mySales);
const publishMock = vi.mocked(publishPlan);
const previewMock = vi.mocked(departureCancellationPreview);
const cancelMock = vi.mocked(cancelDeparture);

/** Deja que React termine de dibujar lo que quedó pendiente. */
const flushRender = () => act(async () => {});

const response = (plans: Plan[]) => ({ agency: null, plans: plans, sales: [] });
const withPlans = (...plans: Plan[]) => mySalesMock.mockResolvedValue(response(plans));

/** Un plan con salidas lejos en el futuro (nunca vencen en la prueba). */
const guatape = (extra: Partial<Plan> = {}): Plan => ({
  ...plan('Guatapé', [
    planDate({ fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 5 }),
    planDate({ fecha: '2099-01-17', cupo_total: 10, cupo_disponible: 10 }),
  ]),
  id: 'p-1',
  categoria: 'naturaleza',
  precio_cop: 150000,
  estado: 'borrador',
  ...extra,
});

let trigger: HTMLElement;
beforeEach(() => {
  render(<ConfirmDialog />);
});
afterEach(() => {
  act(() => answer(false)); // una pregunta sin responder no pasa a la prueba siguiente
  cleanup();
  vi.resetAllMocks();
});

async function mount(...plans: Plan[]) {
  withPlans(...plans);
  const r = render(<PlansPage />);
  await screen.findByRole('heading', { level: 1, name: 'Planes' });
  return r;
}

const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('li') as HTMLElement;

describe('Planes · lista', () => {
  it('mientras carga muestra marcadores de carga, no una pantalla en blanco', async () => {
    mySalesMock.mockReturnValue(new Promise(() => {}));
    render(<PlansPage />);
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('un título, el resumen y la acción principal «Nuevo plan» (la tarjeta «Crear un plan» lleva al mismo lugar)', async () => {
    await mount(guatape(), { ...guatape(), id: 'p-2', titulo: 'Jardín', estado: 'publicado' });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(text(document.body)).toContain('2 planes · 1 publicado');
    const newLink = screen.getByRole('link', { name: 'Nuevo plan' });
    expect(newLink.getAttribute('href')).toBe('#/planes/nuevo');
    expect(newLink.classList.contains('btn-primary')).toBe(true);
    const tile = screen.getByRole('link', { name: /^Crear un plan/ });
    expect(tile.getAttribute('href')).toBe('#/planes/nuevo');
    expect(text(tile)).toContain('Después agregas fechas y cupos.');
  });

  it('cada plan muestra estado, destino, categoría en texto, duración, precio «por persona» y calificación con su cantidad', async () => {
    await mount(guatape({ rating_promedio: 4.5, reviews_count: 3 }));
    const t = text(card('Guatapé'));
    expect(t).toContain('Sin publicar');
    expect(t).toContain('Antioquia · Naturaleza · 1 día');
    expect(t).toMatch(/\$\s?150\.000 por persona/);
    expect(within(card('Guatapé')).getByRole('img', { name: '4,5 de 5 estrellas' })).toBeTruthy();
    expect(t).toContain('4,5 (3 reseñas)');
  });

  it('el estado de un plan publicado se ve en la portada y junto al interruptor', async () => {
    await mount(guatape({ estado: 'publicado' }));
    expect(within(card('Guatapé')).getAllByText('Publicado')).toHaveLength(2);
  });

  it('la miniatura de la lista usa la copia de tarjeta (640 px) de la portada', async () => {
    const main = 'http://127.0.0.1:54331/storage/v1/object/public/plan-photos/ag-1/00000000-0000-4000-8000-000000000001.webp';
    await mount(guatape({ fotos: [main, 'https://picsum.photos/seed/b/800/600'] }));
    expect(card('Guatapé').querySelector('img')?.getAttribute('src')).toBe(
      'http://127.0.0.1:54331/storage/v1/object/public/plan-photos/ag-1/00000000-0000-4000-8000-000000000001-640.webp',
    );
  });

  it('una portada externa (de la semilla) se muestra tal cual', async () => {
    await mount(guatape({ fotos: ['https://picsum.photos/seed/guatape/1200/800'] }));
    expect(card('Guatapé').querySelector('img')?.getAttribute('src')).toBe('https://picsum.photos/seed/guatape/1200/800');
  });

  it('el título del plan lleva a su página y la foto también, sin repetir el enlace para el teclado ni el lector', async () => {
    await mount(guatape({ fotos: ['https://picsum.photos/seed/guatape/1200/800'] }));
    const c = within(card('Guatapé'));
    const title = c.getByRole('link', { name: 'Guatapé' });
    expect(title.getAttribute('href')).toBe('#/planes/p-1');
    const photo = card('Guatapé').querySelector('img')!.closest('a')!;
    expect(photo.getAttribute('href')).toBe('#/planes/p-1');
    expect(photo.getAttribute('tabindex')).toBe('-1');
    expect(photo.getAttribute('aria-hidden')).toBe('true');
  });

  it('un plan sin reseñas lo dice en vez de mostrar un 0,0', async () => {
    await mount(guatape({ rating_promedio: 0, reviews_count: 0 }));
    expect(text(card('Guatapé'))).toContain('Sin reseñas todavía');
  });

  it('muestra las próximas salidas como chips con los cupos vendidos', async () => {
    await mount(guatape());
    const chips = within(card('Guatapé')).getByRole('list', { name: 'Próximas salidas' });
    expect(within(chips).getAllByRole('listitem').map((li) => text(li))).toEqual([
      'sáb 10 · 7/12 cupos vendidos',
      'sáb 17 · 0/10 cupos vendidos',
    ]);
  });

  it('con más de dos salidas resume el resto en «+N fechas más» y una llena se marca «Lleno»', async () => {
    await mount(
      guatape({
        plan_dates: [
          planDate({ fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 0 }),
          planDate({ fecha: '2099-01-17', cupo_total: 10, cupo_disponible: 10 }),
          planDate({ fecha: '2099-01-24', cupo_total: 10, cupo_disponible: 10 }),
          planDate({ fecha: '2099-01-31', cupo_total: 10, cupo_disponible: 10 }),
        ],
      }),
    );
    const chips = within(card('Guatapé')).getByRole('list', { name: 'Próximas salidas' });
    expect(within(chips).getAllByRole('listitem').map((li) => text(li))).toEqual([
      'sáb 10 · Lleno',
      'sáb 17 · 0/10 cupos vendidos',
      '+2 fechas más',
    ]);
  });

  it('sin fechas con cupos lo avisa y «Agregar fechas» abre «Fechas y cupos»', async () => {
    await mount(guatape({ plan_dates: [] }));
    expect(text(card('Guatapé'))).toContain('Sin fechas con cupos — agrega fechas para vender');
    await fireEvent.click(within(card('Guatapé')).getByRole('button', { name: 'Agregar fechas' }));
    expect(await screen.findByRole('dialog', { name: 'Fechas y cupos' })).toBeTruthy();
  });

  it('una salida cancelada no aparece entre las próximas, aunque sus cupos hayan vuelto', async () => {
    const cancelled = planDate({
      fecha: '2099-01-10',
      cupo_total: 12,
      cupo_disponible: 12,
      cancelada_at: '2026-11-30T15:00:00+00:00',
      motivo_cancelacion: 'El río está crecido y no es seguro.',
    });
    await mount(guatape({ plan_dates: [cancelled] }));
    expect(text(card('Guatapé'))).toContain('Sin fechas con cupos — agrega fechas para vender');
  });

  it('no usa emojis ni símbolos decorativos', async () => {
    await mount(guatape({ fotos: [] }));
    expect(text(document.body)).not.toMatch(/\p{Extended_Pictographic}|★/u);
  });

  it('el pie ofrece el interruptor de publicación, «Fechas y cupos», editar y «Ver plan»', async () => {
    await mount(guatape());
    const c = within(card('Guatapé'));
    expect((c.getByRole('switch', { name: 'Sin publicar' }) as HTMLInputElement).checked).toBe(false);
    expect(c.getByRole('button', { name: 'Fechas y cupos' }).classList.contains('btn-secondary')).toBe(true);
    expect(c.getByRole('link', { name: 'Editar Guatapé' }).getAttribute('href')).toBe('#/planes/editar/p-1');
    expect(c.getByRole('link', { name: 'Ver plan: Guatapé' }).getAttribute('href')).toBe('#/planes/p-1');
  });

  it('un plan publicado tiene el interruptor encendido', async () => {
    await mount(guatape({ estado: 'publicado' }));
    expect((within(card('Guatapé')).getByRole('switch', { name: 'Publicado' }) as HTMLInputElement).checked).toBe(true);
  });
});

describe('Planes · buscar y filtrar', () => {
  const jardin = () => guatape({ id: 'p-2', titulo: 'Jardín: pueblo, café y cascadas', destino: 'Jardín', estado: 'publicado' });
  const titles = () => screen.getAllByRole('heading', { level: 2 }).map((h) => text(h));
  const filter = () => screen.getByRole('group', { name: 'Filtrar planes por estado' });

  it('el filtro por estado muestra cuántos planes tiene cada opción', async () => {
    await mount(guatape(), jardin());
    expect(within(filter()).getAllByRole('button').map((b) => text(b))).toEqual(['Todos 2', 'Publicados 1', 'Sin publicar 1']);
    expect(within(filter()).getByRole('button', { name: /^Todos/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('«Publicados» y «Sin publicar» dejan solo esos planes', async () => {
    await mount(guatape(), jardin());
    await fireEvent.click(within(filter()).getByRole('button', { name: /^Publicados/ }));
    expect(titles()).toEqual(['Jardín: pueblo, café y cascadas']);
    await fireEvent.click(within(filter()).getByRole('button', { name: /^Sin publicar/ }));
    expect(titles()).toEqual(['Guatapé']);
  });

  it('«Buscar plan» filtra por título o destino sin importar tildes ni mayúsculas', async () => {
    await mount(guatape(), jardin());
    const search = screen.getByRole('searchbox', { name: 'Buscar plan' });
    await fireEvent.input(search, { target: { value: 'JARDIN' } });
    expect(titles()).toEqual(['Jardín: pueblo, café y cascadas']);
    await fireEvent.input(search, { target: { value: 'guatape' } });
    expect(titles()).toEqual(['Guatapé']);
  });

  it('sin coincidencias lo dice y «Ver todos los planes» limpia la búsqueda y el filtro', async () => {
    await mount(guatape(), jardin());
    await fireEvent.input(screen.getByRole('searchbox', { name: 'Buscar plan' }), { target: { value: 'parapente' } });
    expect(screen.getByText('Ningún plan coincide')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /^Crear un plan/ })).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Ver todos los planes' }));
    expect(titles()).toEqual(['Guatapé', 'Jardín: pueblo, café y cascadas']);
    expect((screen.getByRole('searchbox', { name: 'Buscar plan' }) as HTMLInputElement).value).toBe('');
  });

  it('sin planes no hay búsqueda ni filtro (solo el estado vacío)', async () => {
    withPlans();
    render(<PlansPage />);
    await screen.findByText('Aún no tienes planes');
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Filtrar planes por estado' })).toBeNull();
  });
});

describe('Planes · estados', () => {
  it('sin planes explica qué hacer y ofrece crear el primero', async () => {
    withPlans();
    render(<PlansPage />);
    await screen.findByText('Aún no tienes planes');
    expect(screen.getByRole('link', { name: 'Nuevo plan' }).getAttribute('href')).toBe('#/planes/nuevo');
  });

  it('si falla la carga dice qué pasó y permite reintentar', async () => {
    mySalesMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    render(<PlansPage />);
    await screen.findByText(/No hay conexión con el servidor/);
    withPlans(guatape());
    await fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await screen.findByRole('heading', { level: 2, name: 'Guatapé' });
    expect(mySalesMock).toHaveBeenCalledTimes(2);
  });
});

describe('Planes · publicar y despublicar piden confirmación', () => {
  it('Publicar pregunta y dice que los viajeros lo verán; confirmar llama a la API y recarga', async () => {
    await mount(guatape());
    publishMock.mockResolvedValue();
    await fireEvent.click(within(card('Guatapé')).getByRole('switch', { name: 'Sin publicar' }));
    await flushRender();

    const dialog = screen.getByRole('alertdialog', { name: '¿Publicar «Guatapé»?' });
    expect(text(dialog)).toContain('Los viajeros lo verán en la app y podrán reservar');
    expect(publishMock).not.toHaveBeenCalled();

    await fireEvent.click(within(dialog).getByRole('button', { name: 'Publicar' }));
    await vi.waitFor(() => expect(publishMock).toHaveBeenCalledWith('p-1', true));
    await vi.waitFor(() => expect(mySalesMock).toHaveBeenCalledTimes(2));
  });

  it('cancelar la pregunta no llama a la API ni recarga', async () => {
    await mount(guatape());
    await fireEvent.click(within(card('Guatapé')).getByRole('switch', { name: 'Sin publicar' }));
    await flushRender();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await flushRender();
    expect(publishMock).not.toHaveBeenCalled();
    expect(mySalesMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('publicar un plan sin fechas con cupos avisa que nadie podrá reservar todavía', async () => {
    await mount(guatape({ plan_dates: [] }));
    await fireEvent.click(within(card('Guatapé')).getByRole('switch', { name: 'Sin publicar' }));
    await flushRender();
    expect(text(screen.getByRole('alertdialog'))).toContain('no tiene fechas con cupos');
  });

  it('Despublicar pregunta y dice que dejarán de verlo; confirmar llama a la API con false', async () => {
    await mount(guatape({ estado: 'publicado' }));
    publishMock.mockResolvedValue();
    await fireEvent.click(within(card('Guatapé')).getByRole('switch', { name: 'Publicado' }));
    await flushRender();

    const dialog = screen.getByRole('alertdialog', { name: '¿Despublicar «Guatapé»?' });
    expect(text(dialog)).toContain('Los viajeros dejarán de verlo en la app');
    expect(publishMock).not.toHaveBeenCalled();

    await fireEvent.click(within(dialog).getByRole('button', { name: 'Despublicar' }));
    await vi.waitFor(() => expect(publishMock).toHaveBeenCalledWith('p-1', false));
  });

  it('cancelar con Escape tampoco despublica', async () => {
    await mount(guatape({ estado: 'publicado' }));
    await fireEvent.click(within(card('Guatapé')).getByRole('switch', { name: 'Publicado' }));
    await flushRender();
    await fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await flushRender();
    expect(publishMock).not.toHaveBeenCalled();
  });
});

describe('Planes · fechas y cupos', () => {
  it('el botón abre el diálogo con el foco dentro; Escape lo cierra y el foco vuelve al botón', async () => {
    await mount(guatape());
    trigger = within(card('Guatapé')).getByRole('button', { name: 'Fechas y cupos' });
    trigger.focus();
    await fireEvent.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Fechas y cupos' });
    expect(dialog.contains(document.activeElement)).toBe(true);

    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await flushRender();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('tras cancelar una salida se cierra «Fechas y cupos», la lista se recarga y el foco vuelve al botón', async () => {
    previewMock.mockResolvedValue(cancellationPreview({ planDateId: 'fecha-2099-01-10' }));
    cancelMock.mockResolvedValue(cancellationResult());
    await mount(guatape());
    trigger = within(card('Guatapé')).getByRole('button', { name: 'Fechas y cupos' });
    trigger.focus();
    await fireEvent.click(trigger);

    const dates = await screen.findByRole('dialog', { name: 'Fechas y cupos' });
    await fireEvent.click(within(dates).getByRole('button', { name: /^Cancelar salida/ }));
    const question = await screen.findByRole('alertdialog');
    await within(question).findByRole('list', { name: 'Reservas que se cancelan' });
    await fireEvent.change(within(question).getByLabelText('Motivo (lo verán los viajeros)'), {
      target: { value: 'El río está crecido y no es seguro.' },
    });
    await fireEvent.click(within(question).getByRole('button', { name: 'Cancelar salida' }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await vi.waitFor(() => expect(mySalesMock).toHaveBeenCalledTimes(2));
    expect(cancelMock).toHaveBeenCalledWith('fecha-2099-01-10', 'El río está crecido y no es seguro.');
    expect(document.activeElement).toBe(trigger);
  });

  it('al volver a la ventana recarga sin marcadores: una reserva nueva hace aparecer «Cancelar salida» en el diálogo abierto', async () => {
    await mount(guatape());
    await fireEvent.click(within(card('Guatapé')).getByRole('button', { name: 'Fechas y cupos' }));
    const cancelButtons = () =>
      within(screen.getByRole('dialog', { name: 'Fechas y cupos' })).queryAllByRole('button', { name: /^Cancelar salida del/ });
    await screen.findByRole('dialog', { name: 'Fechas y cupos' });
    // Solo la del 10 tiene reservas; la del 17 está vacía y únicamente se puede eliminar.
    expect(cancelButtons()).toHaveLength(1);

    // Mientras tanto, una viajera reservó en el celular la salida del 17.
    withPlans(
      guatape({
        plan_dates: [
          planDate({ fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 5 }),
          planDate({ fecha: '2099-01-17', cupo_total: 10, cupo_disponible: 9 }),
        ],
      }),
    );
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });

    await vi.waitFor(() => expect(cancelButtons()).toHaveLength(2));
    expect(mySalesMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('al cerrar el diálogo recarga la lista sin volver a los marcadores de carga', async () => {
    await mount(guatape());
    await fireEvent.click(within(card('Guatapé')).getByRole('button', { name: 'Fechas y cupos' }));
    await screen.findByRole('dialog');
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    await vi.waitFor(() => expect(mySalesMock).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Guatapé' })).toBeTruthy();
  });
});

describe('Planes · «Actualizar datos»', () => {
  it('recarga la lista sin marcadores de carga', async () => {
    await mount(guatape());
    withPlans(guatape(), { ...guatape(), id: 'p-2', titulo: 'Jardín' });
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Jardín' })).toBeTruthy();
    expect(screen.queryByRole('status', { name: 'Cargando' })).toBeNull();
  });

  it('si falla lo avisa (la recarga se rechaza) y la lista sigue a la vista, sin pantalla de error', async () => {
    await mount(guatape());
    mySalesMock.mockRejectedValue(new Error('Failed to fetch'));
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 1 });
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Guatapé' })).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar tus planes')).toBeNull();
  });

  it('tras un error de carga, una recarga que funciona muestra los planes', async () => {
    mySalesMock.mockRejectedValueOnce(new Error('Failed to fetch'));
    render(<PlansPage />);
    await screen.findByText('No pudimos cargar tus planes');
    withPlans(guatape());
    await act(async () => {
      await expect(refreshAll()).resolves.toEqual({ total: 1, failed: 0 });
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Guatapé' })).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar tus planes')).toBeNull();
  });
});
