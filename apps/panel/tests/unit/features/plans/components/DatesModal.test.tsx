import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createHashRouter, RouterProvider } from 'react-router';
import { affectedTraveler, cancellationPreview, cancellationResult, planDate, plan, text } from '@tests/fixtures';

vi.mock('@/features/plans/api/plans.api', () => ({
  addPlanDate: vi.fn(),
  addPlanDates: vi.fn(),
  deletePlanDate: vi.fn(),
  updatePlanDateSpots: vi.fn(),
  departureCancellationPreview: vi.fn(),
  cancelDeparture: vi.fn(),
}));

import {
  addPlanDate,
  addPlanDates,
  cancelDeparture,
  deletePlanDate,
  departureCancellationPreview,
  updatePlanDateSpots,
} from '@/features/plans/api/plans.api';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { answer } from '@/shared/lib/confirm';
import { toast } from '@/shared/lib/toast';
import DatesModal from '@/features/plans/components/DatesModal';
import type { Plan } from '@/features/plans/model/plan';
import { SPOTS_CHANGED_MESSAGE } from '@/features/plans/model/plan-dates';

const addMock = vi.mocked(addPlanDate);
const addManyMock = vi.mocked(addPlanDates);
const deleteMock = vi.mocked(deletePlanDate);
const spotsMock = vi.mocked(updatePlanDateSpots);
const previewMock = vi.mocked(departureCancellationPreview);
const cancelMock = vi.mocked(cancelDeparture);

/** Deja que React termine de dibujar lo que quedó pendiente. */
const flushRender = () => act(async () => {});

/** Enero de 2099: una con reservas (10) y una libre (17); febrero: una llena (3); y una que ya salió en 2020. */
const aPlan = () => ({
  ...plan('Guatapé', [
    planDate({ id: 'f-1', fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 5 }),
    planDate({ id: 'f-3', fecha: '2099-02-03', cupo_total: 8, cupo_disponible: 0 }),
    planDate({ id: 'f-2', fecha: '2099-01-17', cupo_total: 10, cupo_disponible: 10 }),
    planDate({ id: 'f-0', fecha: '2020-01-05', cupo_total: 8, cupo_disponible: 0 }),
  ]),
  id: 'p-1',
});

let trigger: HTMLButtonElement;
beforeEach(() => {
  trigger = document.createElement('button');
  trigger.textContent = 'Fechas y cupos';
  document.body.appendChild(trigger);
  trigger.focus();
  render(<ConfirmDialog />);
});
afterEach(() => {
  act(() => answer(false)); // una pregunta sin responder no pasa a la prueba siguiente
  cleanup();
  trigger.remove();
  vi.resetAllMocks();
  toast.set({ message: '' });
});

function openDialog(p: Plan = aPlan(), { startAtPast }: { startAtPast?: boolean } = {}) {
  const onClose = vi.fn();
  render(<DatesModal plan={p} onClose={onClose} startAtPast={startAtPast} />);
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Fechas y cupos' }) };
}

const row = (dialog: HTMLElement, iso: string) => dialog.querySelector<HTMLElement>(`[data-date="${iso}"]`)!;
const rowDates = (dialog: HTMLElement) => [...dialog.querySelectorAll('[data-date]')].map((r) => r.getAttribute('data-date'));

describe('FechasModal · diálogo', () => {
  it('es un diálogo modal nombrado «Fechas y cupos» que dice de qué plan es', () => {
    const { dialog } = openDialog();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(text(dialog)).toContain('Guatapé');
  });

  it('al abrir el foco entra al primer campo: la fecha de salida', () => {
    const { dialog } = openDialog();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Fecha de salida'));
  });

  it('Tab desde el último control vuelve al primero (el foco no sale del diálogo)', async () => {
    const { dialog } = openDialog();
    const controls = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])')];
    const last = controls.at(-1)!;
    last.focus();
    await fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(controls[0]);
  });

  it('Escape cierra desde cualquier lugar, también con el foco fuera', async () => {
    const { onClose } = openDialog();
    trigger.focus();
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('el botón de cerrar, «Cancelar» y el clic en el fondo piden cerrar', async () => {
    const { onClose, dialog } = openDialog();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await fireEvent.click(document.querySelector('[data-dialog-backdrop]')!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('al cerrarse el foco vuelve a quien lo abrió', async () => {
    const { onClose } = openDialog();
    cleanup();
    await flushRender();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('FechasModal · lista por meses', () => {
  it('lista las próximas de la más cercana a la más lejana, agrupadas por mes con sus salidas y cupos libres', () => {
    const { dialog } = openDialog();
    expect(rowDates(dialog)).toEqual(['2099-01-10', '2099-01-17', '2099-02-03']);

    const months = within(dialog).getAllByRole('region');
    expect(months.map((m) => within(m).getByRole('heading', { level: 3 }).textContent)).toEqual(['Enero 2099', 'Febrero 2099']);
    expect(text(months[0])).toContain('2 salidas · 15 cupos libres');
    expect(text(months[1])).toContain('1 salida · 0 cupos libres');
    expect(within(months[0]).getAllByRole('listitem')).toHaveLength(2);
  });

  it('cada fila dice sus cupos libres, la ocupación también en texto y un estado: «Con reservas», «Libre», «Llena»', () => {
    const { dialog } = openDialog();
    const booked = row(dialog, '2099-01-10');
    expect(text(booked)).toContain('5 de 12 cupos libres');
    expect(text(booked)).toContain('7 reservados');
    expect(within(booked).getByRole('meter', { name: '7 de 12 cupos reservados' })).toBeTruthy();
    expect(text(booked.querySelector('.pill'))).toBe('Con reservas');

    const free = row(dialog, '2099-01-17');
    expect(text(free)).toContain('10 de 10 cupos libres');
    expect(text(free)).toContain('Sin reservas');
    expect(within(free).getByRole('meter', { name: '0 de 10 cupos reservados' })).toBeTruthy();
    expect(text(free.querySelector('.pill'))).toBe('Libre');

    const full = row(dialog, '2099-02-03');
    expect(text(full)).toContain('0 de 8 cupos libres');
    expect(text(full.querySelector('.pill'))).toBe('Llena');
  });

  it('cada fila nombra su fecha completa para los lectores de pantalla', () => {
    const { dialog } = openDialog();
    expect(text(row(dialog, '2099-01-10'))).toContain('10 de enero de 2099');
  });

  it('el pie resume las próximas: activas, canceladas y cupos libres', () => {
    const { dialog } = openDialog();
    expect(text(dialog)).toContain('3 salidas activas · 15 cupos libres');
  });

  it('las salidas pasadas quedan plegadas; al mostrarlas son de solo lectura', async () => {
    const { dialog } = openDialog();
    expect(row(dialog, '2020-01-05')).toBeNull();
    const toggle = within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(text(dialog)).toContain('Solo lectura');

    await fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(text(toggle)).toBe('Ocultar salidas pasadas');
    const past = row(dialog, '2020-01-05');
    expect(text(past)).toContain('0 de 8 cupos libres');
    expect(text(past.querySelector('.pill'))).toBe('Pasada');
    expect(within(past).queryAllByRole('button')).toHaveLength(0);
    expect(within(dialog).getByRole('heading', { level: 3, name: 'Enero 2020' })).toBeTruthy();
  });

  it('sin fechas dice cómo seguir', () => {
    const { dialog } = openDialog({ ...aPlan(), plan_dates: [] });
    expect(text(dialog)).toContain('Sin fechas todavía — agrega la primera.');
    expect(within(dialog).queryByRole('button', { name: 'Mostrar salidas pasadas' })).toBeNull();
  });

  it('con solo salidas pasadas dice que no hay próximas y deja verlas', () => {
    const p = aPlan();
    const { dialog } = openDialog({ ...p, plan_dates: p.plan_dates.filter((d) => d.id === 'f-0') });
    expect(text(dialog)).toContain('No hay salidas próximas — agrega la siguiente.');
    expect(text(dialog)).toContain('Sin salidas próximas');
    expect(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' })).toBeTruthy();
  });
});

describe('FechasModal · enlace a la página de la salida', () => {
  const departureLink = (dialog: HTMLElement, iso: string) => within(row(dialog, iso)).getByRole('link');

  it('el título de cada fecha próxima es un enlace a la página de su salida, con la fecha en el nombre', () => {
    const { dialog } = openDialog();
    const link = within(row(dialog, '2099-01-10')).getByRole('link', { name: 'Ver la salida del sáb, 10 de ene' });
    expect(link.getAttribute('href')).toBe('#/salidas/f-1');
    expect(text(link)).toBe('sáb, 10 de ene');
    expect(departureLink(dialog, '2099-01-17').getAttribute('href')).toBe('#/salidas/f-2');
    expect(departureLink(dialog, '2099-02-03').getAttribute('href')).toBe('#/salidas/f-3');
  });

  it('la ficha del día lleva al mismo lugar sin sumar otra parada de teclado ni otro enlace para el lector de pantalla', () => {
    const { dialog } = openDialog();
    const tile = row(dialog, '2099-01-10').querySelector<HTMLAnchorElement>('a[aria-hidden="true"]')!;
    expect(text(tile)).toBe('sáb10');
    expect(tile.getAttribute('href')).toBe('#/salidas/f-1');
    expect(tile.tabIndex).toBe(-1);
    expect(within(row(dialog, '2099-01-10')).getAllByRole('link')).toHaveLength(1);
  });

  it('una salida pasada también enlaza a su página y sigue siendo de solo lectura', async () => {
    const { dialog } = openDialog();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }));
    const past = row(dialog, '2020-01-05');
    const link = within(past).getByRole('link', { name: 'Ver la salida del dom, 5 de ene' });
    expect(link.getAttribute('href')).toBe('#/salidas/f-0');
    expect(within(past).queryAllByRole('button')).toHaveLength(0);
  });

  it('una cancelada enlaza a su página y lo dice en el nombre del enlace', async () => {
    previewMock.mockResolvedValue(cancellationPreview({ planDateId: 'f-c', date: '2099-02-01', cancelled: true, travelers: [] }));
    const cancelledDate = planDate({ id: 'f-c', fecha: '2099-02-01', cancelada_at: '2026-11-30T15:00:00+00:00', motivo_cancelacion: 'Río crecido' });
    const { dialog } = openDialog({ ...plan('Guatapé', [cancelledDate]), id: 'p-1' });
    const link = within(row(dialog, '2099-02-01')).getByRole('link', { name: 'Ver la salida cancelada del dom, 1 de feb' });
    expect(link.getAttribute('href')).toBe('#/salidas/f-c');
    expect(text(link)).toBe('Salida cancelada');
    await flushRender();
  });

  it('seguir el enlace cambia de página y cierra el diálogo: sin fondo, sin bloqueo del desplazamiento y sin guardar los cupos a medio editar', async () => {
    window.location.hash = '#/planes/p-1';
    const onClose = vi.fn();
    const router = createHashRouter([
      { path: 'planes/:id', element: <DatesModal plan={aPlan()} onClose={onClose} /> },
      { path: 'salidas/:id', element: <h1>Página de la salida</h1> },
    ]);
    try {
      render(<RouterProvider router={router} />);
      const dialog = await screen.findByRole('dialog', { name: 'Fechas y cupos' });
      expect(document.documentElement.style.overflow).toBe('hidden');
      const spots = within(row(dialog, '2099-01-17')).getByLabelText<HTMLInputElement>('Cupo total');
      await fireEvent.input(spots, { target: { value: '20' } }); // un cupo editado y sin guardar

      fireEvent.click(departureLink(dialog, '2099-01-10'));
      expect(await screen.findByRole('heading', { name: 'Página de la salida' })).toBeTruthy();
      expect(window.location.hash).toBe('#/salidas/f-1');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.querySelector('[data-dialog-backdrop]')).toBeNull();
      expect(document.documentElement.style.overflow).toBe('');
      // El borrador de cupos se descarta como con «Cancelar»: ni se guarda ni se pide recargar.
      expect(spotsMock).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      // El diálogo ya no atiende el teclado en la página nueva.
      await fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      router.dispose();
      window.location.hash = '';
    }
  });
});

describe('FechasModal · abrir en las salidas pasadas', () => {
  // jsdom no trae `scrollIntoView`: se pone uno de prueba solo donde se mira el desplazamiento.
  const scrollIntoView = vi.fn();
  afterEach(() => {
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('con `startAtPast` abre con las salidas pasadas desplegadas y el foco en su botón', () => {
    const { dialog } = openDialog(aPlan(), { startAtPast: true });
    const toggle = within(dialog).getByRole('button', { name: 'Ocultar salidas pasadas' });
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(text(row(dialog, '2020-01-05').querySelector('.pill'))).toBe('Pasada');
    expect(document.activeElement).toBe(toggle);
  });

  it('lleva ese botón al borde de arriba de la lista para que las pasadas queden a la vista', () => {
    Element.prototype.scrollIntoView = scrollIntoView;
    const { dialog } = openDialog(aPlan(), { startAtPast: true });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
    expect(scrollIntoView.mock.contexts[0]).toBe(within(dialog).getByRole('button', { name: 'Ocultar salidas pasadas' }));
  });

  it('el botón sigue plegando y desplegando las pasadas', async () => {
    const { dialog } = openDialog(aPlan(), { startAtPast: true });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Ocultar salidas pasadas' }));
    expect(row(dialog, '2020-01-05')).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('sin `startAtPast` abre como siempre: pasadas plegadas, foco en la fecha de salida y sin mover la lista', () => {
    Element.prototype.scrollIntoView = scrollIntoView;
    const { dialog } = openDialog();
    expect(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }).getAttribute('aria-expanded')).toBe('false');
    expect(row(dialog, '2020-01-05')).toBeNull();
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Fecha de salida'));
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('con `startAtPast` en un plan sin salidas pasadas el foco va al primer campo', () => {
    const p = aPlan();
    const { dialog } = openDialog({ ...p, plan_dates: p.plan_dates.filter((d) => d.id !== 'f-0') }, { startAtPast: true });
    expect(within(dialog).queryByRole('button', { name: /salidas pasadas$/ })).toBeNull();
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Fecha de salida'));
  });
});

describe('FechasModal · agregar', () => {
  it('agrega la fecha con su cupo y pide cerrar para recargar', async () => {
    addMock.mockResolvedValue();
    const { onClose, dialog } = openDialog();
    await fireEvent.input(within(dialog).getByLabelText('Fecha de salida'), { target: { value: '2099-02-01' } });
    await fireEvent.input(within(dialog).getByLabelText('Cupo'), { target: { value: '20' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar' }));
    await vi.waitFor(() => expect(addMock).toHaveBeenCalledWith('p-1', '2099-02-01', 20));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toast.get().message).toBe('Fecha agregada.');
  });

  it('si falla muestra el error en el diálogo y no lo cierra', async () => {
    addMock.mockRejectedValue(new Error('Failed to fetch'));
    const { onClose, dialog } = openDialog();
    await fireEvent.input(within(dialog).getByLabelText('Fecha de salida'), { target: { value: '2099-02-01' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar' }));
    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('el cupo se ajusta con «Quitar un cupo» y «Sumar un cupo», sin bajar de 1', async () => {
    const { dialog } = openDialog();
    const spots = within(dialog).getByLabelText<HTMLInputElement>('Cupo');
    expect(spots.value).toBe('12');
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Sumar un cupo' }));
    expect(spots.value).toBe('13');
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar un cupo' }));
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar un cupo' }));
    expect(spots.value).toBe('11');

    await fireEvent.input(spots, { target: { value: '1' } });
    const less = within(dialog).getByRole('button', { name: 'Quitar un cupo' });
    expect(less.getAttribute('aria-disabled')).toBe('true');
    await fireEvent.click(less);
    expect(spots.value).toBe('1');
  });
});

describe('FechasModal · cupo de una fecha existente', () => {
  const spotsGroup = (dialog: HTMLElement, iso: string, day: string) =>
    within(row(dialog, iso)).getByRole('group', { name: `Cupo de la fecha del ${day}` });
  const spotsInput = (dialog: HTMLElement, iso: string, day: string) =>
    within(spotsGroup(dialog, iso, day)).getByLabelText<HTMLInputElement>('Cupo total');
  const save = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: /^(Guardar cambios|Guardando)/ }) as HTMLButtonElement;

  it('cada fecha próxima muestra su cupo total; las que ya salieron o se cancelaron no se editan', async () => {
    const { dialog } = openDialog();
    expect(spotsInput(dialog, '2099-01-10', '10 de enero de 2099').value).toBe('12');
    expect(spotsInput(dialog, '2099-02-03', '3 de febrero de 2099').value).toBe('8');
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }));
    expect(within(row(dialog, '2020-01-05')).queryByRole('group')).toBeNull();
  });

  it('«Guardar cambios» está desactivado hasta que cambia un cupo, y volver al valor guardado lo desactiva otra vez', async () => {
    const { dialog } = openDialog();
    expect(save(dialog).disabled).toBe(true);
    const input = spotsInput(dialog, '2099-01-17', '17 de enero de 2099');
    await fireEvent.click(within(spotsGroup(dialog, '2099-01-17', '17 de enero de 2099')).getByRole('button', { name: 'Más cupo' }));
    expect(input.value).toBe('11');
    expect(save(dialog).disabled).toBe(false);
    await fireEvent.click(within(spotsGroup(dialog, '2099-01-17', '17 de enero de 2099')).getByRole('button', { name: 'Menos cupo' }));
    expect(input.value).toBe('10');
    expect(save(dialog).disabled).toBe(true);
  });

  it('no baja de las personas ya reservadas: el botón se queda en el tope y un valor escrito más bajo se marca y no deja guardar', async () => {
    const { dialog } = openDialog();
    const day = '10 de enero de 2099'; // 12 cupos, 7 reservados
    const input = spotsInput(dialog, '2099-01-10', day);
    await fireEvent.input(input, { target: { value: '7' } });
    const less = within(spotsGroup(dialog, '2099-01-10', day)).getByRole('button', { name: 'Menos cupo' });
    expect(less.getAttribute('aria-disabled')).toBe('true');
    await fireEvent.click(less);
    expect(input.value).toBe('7');
    expect(save(dialog).disabled).toBe(false);

    await fireEvent.input(input, { target: { value: '6' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(text(document.getElementById(input.getAttribute('aria-describedby')!))).toBe('El cupo va de 7 a 40 (ya hay 7 reservados).');
    expect(save(dialog).disabled).toBe(true);

    await fireEvent.input(input, { target: { value: '' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(save(dialog).disabled).toBe(true);
  });

  it('guarda el cupo nuevo de cada fecha cambiada, avisa con un toast y pide cerrar para recargar', async () => {
    spotsMock.mockResolvedValue();
    const { dialog, onClose } = openDialog();
    await fireEvent.input(spotsInput(dialog, '2099-01-17', '17 de enero de 2099'), { target: { value: '20' } });
    await fireEvent.input(spotsInput(dialog, '2099-02-03', '3 de febrero de 2099'), { target: { value: '10' } });
    await fireEvent.click(save(dialog));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(spotsMock.mock.calls.map(([d, total]) => [d.id, total]).sort()).toEqual([
      ['f-2', 20],
      ['f-3', 10],
    ]);
    // Se manda la fecha tal como se cargó: la API la usa para no pisar una reserva que entró mientras tanto.
    expect(spotsMock.mock.calls.map(([d]) => d)).toContainEqual(expect.objectContaining({ id: 'f-2', cupo_total: 10, cupo_disponible: 10 }));
    expect(toast.get().message).toBe('2 cupos actualizados.');
  });

  it('con un solo cambio el aviso va en singular', async () => {
    spotsMock.mockResolvedValue();
    const { dialog, onClose } = openDialog();
    await fireEvent.input(spotsInput(dialog, '2099-01-17', '17 de enero de 2099'), { target: { value: '20' } });
    await fireEvent.click(save(dialog));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toast.get().message).toBe('Cupo actualizado.');
  });

  it('mientras guarda lo dice y no deja guardar dos veces', async () => {
    spotsMock.mockReturnValue(new Promise(() => {}));
    const { dialog } = openDialog();
    await fireEvent.input(spotsInput(dialog, '2099-01-17', '17 de enero de 2099'), { target: { value: '20' } });
    await fireEvent.click(save(dialog));
    await fireEvent.click(save(dialog));
    expect(spotsMock).toHaveBeenCalledTimes(1);
    expect(text(save(dialog))).toBe('Guardando…');
    expect(save(dialog).disabled).toBe(true);
  });

  it('si la primera falla (alguien reservó mientras tanto) muestra el motivo, no cierra y conserva lo escrito', async () => {
    spotsMock.mockRejectedValue(new Error(SPOTS_CHANGED_MESSAGE));
    const { dialog, onClose } = openDialog();
    const input = spotsInput(dialog, '2099-01-17', '17 de enero de 2099');
    await fireEvent.input(input, { target: { value: '20' } });
    await fireEvent.click(save(dialog));
    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toBe(SPOTS_CHANGED_MESSAGE);
    expect(onClose).not.toHaveBeenCalled();
    expect(input.value).toBe('20');
    expect(save(dialog).disabled).toBe(false);
  });

  it('si falla una después de guardar otras avisa cuántas se guardaron y recarga la lista', async () => {
    spotsMock.mockResolvedValueOnce().mockRejectedValueOnce(new Error(SPOTS_CHANGED_MESSAGE));
    const { dialog, onClose } = openDialog();
    await fireEvent.input(spotsInput(dialog, '2099-01-17', '17 de enero de 2099'), { target: { value: '20' } });
    await fireEvent.input(spotsInput(dialog, '2099-02-03', '3 de febrero de 2099'), { target: { value: '10' } });
    await fireEvent.click(save(dialog));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(toast.get().message).toBe(`Se actualizaron 1 de 2 fechas. ${SPOTS_CHANGED_MESSAGE}`);
  });

  it('«Cancelar» descarta los cambios sin llamar a la API', async () => {
    const { dialog, onClose } = openDialog();
    await fireEvent.input(spotsInput(dialog, '2099-01-17', '17 de enero de 2099'), { target: { value: '20' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(spotsMock).not.toHaveBeenCalled();
  });
});

describe('FechasModal · agregar varias fechas', () => {
  async function openBulk() {
    const opened = openDialog();
    const toggle = within(opened.dialog).getByRole('button', { name: 'Agregar varias fechas' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const panel = within(opened.dialog).getByRole('region', { name: 'Agregar varias fechas' });
    expect(toggle.getAttribute('aria-controls')).toBe(panel.id);
    return { ...opened, panel };
  }

  /** Viernes y sábados del 9 al 24 de enero de 2099: el 10 y el 17 (sábados) ya existen. */
  async function fridaysAndSaturdays(panel: HTMLElement) {
    await fireEvent.click(within(panel).getByRole('button', { name: 'viernes' }));
    await fireEvent.click(within(panel).getByRole('button', { name: 'sábado' }));
    await fireEvent.input(within(panel).getByLabelText('Desde'), { target: { value: '2099-01-09' } });
    await fireEvent.input(within(panel).getByLabelText('Hasta'), { target: { value: '2099-01-24' } });
  }

  it('los días de la semana son botones que se prenden y apagan (L M M J V S D)', async () => {
    const { panel } = await openBulk();
    const days = within(within(panel).getByRole('group', { name: 'Repetir los' })).getAllByRole('button');
    expect(days.map((d) => d.textContent).join(' ')).toBe('L M M J V S D');
    const friday = within(panel).getByRole('button', { name: 'viernes' });
    expect(friday.getAttribute('aria-pressed')).toBe('false');
    await fireEvent.click(friday);
    expect(friday.getAttribute('aria-pressed')).toBe('true');
    await fireEvent.click(friday);
    expect(friday.getAttribute('aria-pressed')).toBe('false');
  });

  it('mientras falte algo dice qué y no deja agregar', async () => {
    const { panel } = await openBulk();
    expect(text(panel)).toContain('Elige las fechas «Desde» y «Hasta».');
    expect((within(panel).getByRole('button', { name: /^Agregar .*salidas$/ }) as HTMLButtonElement).disabled).toBe(true);
    await fireEvent.input(within(panel).getByLabelText('Desde'), { target: { value: '2099-01-09' } });
    await fireEvent.input(within(panel).getByLabelText('Hasta'), { target: { value: '2099-01-24' } });
    expect(text(panel)).toContain('Elige al menos un día de la semana.');
  });

  it('la vista previa dice cuántas se agregarán, las lista y avisa cuáles se omiten porque ya existen', async () => {
    const { panel } = await openBulk();
    await fridaysAndSaturdays(panel);
    expect(text(panel)).toContain('Se agregarán 4 salidas de 12 cupos cada una.');
    expect(text(panel)).toContain('Se omiten 2 fechas que ya existen: sáb, 10 de ene y sáb, 17 de ene.');
    const list = within(panel).getByRole('list', { name: 'Fechas que se agregarán' });
    expect(within(list).getAllByRole('listitem').map((li) => text(li))).toEqual([
      'vie, 9 de ene',
      'vie, 16 de ene',
      'vie, 23 de ene',
      'sáb, 24 de ene',
    ]);
  });

  it('agrega todas en una sola petición con su cupo, avisa con un toast y pide cerrar para recargar', async () => {
    addManyMock.mockResolvedValue();
    const { panel, onClose } = await openBulk();
    await fridaysAndSaturdays(panel);
    await fireEvent.click(within(panel).getByRole('button', { name: 'Sumar un cupo por salida' }));
    await fireEvent.click(within(panel).getByRole('button', { name: 'Agregar 4 salidas' }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(addManyMock).toHaveBeenCalledTimes(1);
    expect(addManyMock).toHaveBeenCalledWith('p-1', ['2099-01-09', '2099-01-16', '2099-01-23', '2099-01-24'], 13);
    expect(toast.get().message).toBe('4 fechas agregadas. Se omitieron 2 que ya existían.');
  });

  it('mientras guarda lo dice y no deja agregar dos veces', async () => {
    addManyMock.mockReturnValue(new Promise(() => {}));
    const { panel } = await openBulk();
    await fridaysAndSaturdays(panel);
    const submit = within(panel).getByRole('button', { name: 'Agregar 4 salidas' });
    await fireEvent.click(submit);
    await fireEvent.click(submit);
    expect(addManyMock).toHaveBeenCalledTimes(1);
    expect(text(submit)).toBe('Agregando…');
    expect((submit as HTMLButtonElement).disabled).toBe(true);
  });

  it('si falla, el error se ve en el panel y el diálogo sigue abierto', async () => {
    addManyMock.mockRejectedValue(new Error('Failed to fetch'));
    const { panel, onClose } = await openBulk();
    await fridaysAndSaturdays(panel);
    await fireEvent.click(within(panel).getByRole('button', { name: 'Agregar 4 salidas' }));
    const alert = await within(panel).findByRole('alert');
    expect(text(alert)).toContain('No hay conexión con el servidor');
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('FechasModal · eliminar una fecha pide confirmación', () => {
  const deleteButton = (dialog: HTMLElement, name: RegExp) => within(dialog).getByRole('button', { name });

  it('pregunta con el nombre de la fecha y, si se confirma, elimina y pide cerrar para recargar', async () => {
    deleteMock.mockResolvedValue();
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*17/));
    await flushRender();

    const question = screen.getByRole('alertdialog', { name: /^¿Eliminar la fecha del .*17/ });
    expect(text(question)).toContain('Se eliminará la fecha con sus cupos');
    expect(text(question)).toContain('reservas activas');
    expect(deleteMock).not.toHaveBeenCalled();

    await fireEvent.click(within(question).getByRole('button', { name: 'Eliminar fecha' }));
    await vi.waitFor(() => expect(deleteMock).toHaveBeenCalledWith('f-2'));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('cancelar no elimina nada ni cierra el diálogo', async () => {
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*17/));
    await flushRender();
    await fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }));
    await flushRender();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('Escape sobre la pregunta solo cierra la pregunta, no el diálogo de fechas', async () => {
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*17/));
    await flushRender();
    await fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await flushRender();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('si la API la rechaza (alguien reservó mientras tanto) el diálogo sigue abierto y el motivo se ve en la fila', async () => {
    deleteMock.mockRejectedValue(new Error('FECHA_CON_RESERVAS'));
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*17/));
    await flushRender();
    await fireEvent.click(screen.getByRole('button', { name: 'Eliminar fecha' }));
    const alert = await within(row(dialog, '2099-01-17')).findByRole('alert');
    expect(text(alert)).toContain('Esa fecha tiene reservas activas');
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('FechasModal · cancelar una salida', () => {
  const REASON = 'El río está crecido y no es seguro.';
  const cancelled = { cancelada_at: '2026-11-30T15:00:00+00:00', motivo_cancelacion: REASON };

  it('una fecha futura con reservas ofrece «Cancelar salida», con la fecha en el nombre; quitarla queda desactivado y dice por qué', async () => {
    const { dialog } = openDialog();
    const future = row(dialog, '2099-01-10');
    expect(within(future).getByRole('button', { name: 'Cancelar salida del 10 de enero de 2099' })).toBeTruthy();
    const remove = within(future).getByRole('button', { name: 'Eliminar la fecha del 10 de enero de 2099' });
    expect(remove.getAttribute('aria-disabled')).toBe('true');
    expect(text(document.getElementById(remove.getAttribute('aria-describedby')!))).toBe('Tiene reservas pagadas');
    await fireEvent.click(remove);
    await flushRender();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('una llena también se cancela y no se elimina; una sin reservas solo se elimina', () => {
    const { dialog } = openDialog();
    expect(within(row(dialog, '2099-02-03')).getByRole('button', { name: /^Cancelar salida del/ })).toBeTruthy();
    expect(within(row(dialog, '2099-02-03')).getByRole('button', { name: /^Eliminar/ }).getAttribute('aria-disabled')).toBe('true');
    const empty = row(dialog, '2099-01-17');
    expect(within(empty).getByRole('button', { name: /^Eliminar/ }).getAttribute('aria-disabled')).toBeNull();
    expect(within(empty).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
    expect(within(empty).getByRole('button', { name: /^Eliminar la fecha/ })).toBeTruthy();
  });

  it('una que ya salió no se cancela ni se elimina', async () => {
    const { dialog } = openDialog();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }));
    const past = row(dialog, '2020-01-05');
    expect(within(past).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
    expect(within(past).queryByRole('button', { name: /^Eliminar/ })).toBeNull();
  });

  it('«Cancelar salida» abre la vista previa; al confirmar avisa con el toast y pide cerrar para recargar', async () => {
    previewMock.mockResolvedValue(cancellationPreview());
    cancelMock.mockResolvedValue(cancellationResult());
    const { dialog, onClose } = openDialog();
    await fireEvent.click(within(row(dialog, '2099-01-10')).getByRole('button', { name: /^Cancelar salida/ }));

    const question = await screen.findByRole('alertdialog', { name: 'Cancelar la salida del 10 de enero de 2099' });
    expect(previewMock).toHaveBeenCalledWith('f-1');
    await within(question).findByRole('list', { name: 'Reservas que se cancelan' });
    await fireEvent.change(within(question).getByLabelText('Motivo (lo verán los viajeros)'), { target: { value: REASON } });
    await fireEvent.click(within(question).getByRole('button', { name: 'Cancelar salida' }));

    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(cancelMock).toHaveBeenCalledWith('f-1', REASON);
    expect(toast.get().message).toBe('Salida cancelada. 1 reembolso de prueba aprobado.');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('«Volver» cierra la vista previa sin cancelar ni cerrar «Fechas y cupos»', async () => {
    previewMock.mockResolvedValue(cancellationPreview());
    const { dialog, onClose } = openDialog();
    await fireEvent.click(within(row(dialog, '2099-01-10')).getByRole('button', { name: /^Cancelar salida/ }));
    const question = await screen.findByRole('alertdialog');
    await fireEvent.click(within(question).getByRole('button', { name: 'Volver' }));
    await flushRender();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(cancelMock).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  describe('una fecha cancelada', () => {
    const cancelledPlan = (): Plan => ({
      ...plan('Guatapé', [planDate({ id: 'f-c', fecha: '2099-02-01', cupo_total: 12, cupo_disponible: 12, ...cancelled })]),
      id: 'p-1',
    });
    const refunds = (...statuses: ('aprobado' | 'pendiente' | 'rechazado')[]) =>
      cancellationPreview({
        planDateId: 'f-c',
        date: '2099-02-01',
        cancelled: true,
        cancelledAt: cancelled.cancelada_at,
        reason: REASON,
        travelers: statuses.map((s, i) => affectedTraveler({ code: `DV-${i}`, status: 'cancelada', refundStatus: s })),
      });

    it('muestra «Cancelada», cuántos cupos tenía, cuándo y el motivo; no se puede eliminar ni volver a cancelar', async () => {
      previewMock.mockResolvedValue(refunds('aprobado'));
      const { dialog } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      expect(text(r.querySelector('.pill'))).toBe('Cancelada');
      expect(text(r)).toContain('Salida cancelada');
      expect(text(r)).toContain('Tenía 12 cupos');
      expect(text(r)).toContain('Cancelada el 30 de noviembre de 2026');
      expect(text(r)).toContain(`Motivo de la cancelación ${REASON}`);
      expect(text(r)).toContain('Una salida cancelada no se puede editar ni eliminar.');
      expect(text(r)).not.toContain('cupos libres');
      expect(within(r).queryByRole('button', { name: /^Eliminar/ })).toBeNull();
      expect(within(r).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
      await vi.waitFor(() => expect(text(r)).toContain('Reembolsos de prueba: 1 aprobado'));
      expect(previewMock).toHaveBeenCalledWith('f-c');
      expect(within(r).queryByRole('button', { name: /^Reintentar reembolsos/ })).toBeNull();
    });

    it('el detalle se pliega con «Ocultar detalle» y vuelve con «Ver detalle»', async () => {
      previewMock.mockResolvedValue(refunds('aprobado'));
      const { dialog } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      const toggle = within(r).getByRole('button', { name: /^Ocultar detalle/ });
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      const details = document.getElementById(toggle.getAttribute('aria-controls')!)!;
      expect(text(details)).toContain(REASON);

      await fireEvent.click(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(text(toggle)).toMatch(/^Ver detalle/);
      expect(text(r)).not.toContain(REASON);

      await fireEvent.click(toggle);
      expect(text(r)).toContain(REASON);
    });

    it('la fecha de cancelación es el día de Bogotá (un cancelado a las 21:00 no pasa al día siguiente)', async () => {
      previewMock.mockResolvedValue(refunds());
      const late = cancelledPlan();
      late.plan_dates = [{ ...late.plan_dates[0], cancelada_at: '2026-12-01T02:00:00+00:00' }]; // 30-nov 21:00 en Bogotá
      const { dialog } = openDialog(late);
      expect(text(row(dialog, '2099-02-01'))).toContain('Cancelada el 30 de noviembre de 2026');
      await flushRender();
    });

    it('cuenta en el mes y en el pie, pero no suma cupos libres', async () => {
      previewMock.mockResolvedValue(refunds());
      const { dialog } = openDialog(cancelledPlan());
      expect(text(within(dialog).getByRole('region', { name: 'Febrero 2099' }))).toContain('1 salida · 0 cupos libres');
      expect(text(dialog)).toContain('0 salidas activas · 1 cancelada · 0 cupos libres');
      await flushRender();
    });

    it('mientras consulta los reembolsos lo dice', () => {
      previewMock.mockReturnValue(new Promise(() => {}));
      const { dialog } = openDialog(cancelledPlan());
      expect(text(row(dialog, '2099-02-01'))).toContain('Consultando los reembolsos…');
    });

    it('con reembolsos pendientes ofrece «Reintentar reembolsos»: llama sin motivo, avisa las cuentas nuevas y pide recargar', async () => {
      previewMock.mockResolvedValue(refunds('aprobado', 'pendiente'));
      cancelMock.mockResolvedValue(
        cancellationResult({ planDateId: 'f-c', alreadyCancelled: true, refunds: { approved: 2, pending: 0, rejected: 0 } }),
      );
      const { dialog, onClose } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      const retry = await within(r).findByRole('button', { name: 'Reintentar reembolsos del 1 de febrero de 2099' });
      expect(text(r)).toContain('Reembolsos de prueba: 1 aprobado · 1 pendiente');

      await fireEvent.click(retry);
      await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(cancelMock).toHaveBeenCalledTimes(1);
      expect(cancelMock).toHaveBeenCalledWith('f-c', null);
      expect(toast.get().message).toBe('Reintento listo. 2 reembolsos de prueba aprobados.');
    });

    it('mientras reintenta lo dice y no deja reintentar dos veces', async () => {
      previewMock.mockResolvedValue(refunds('pendiente'));
      cancelMock.mockReturnValue(new Promise(() => {}));
      const { dialog } = openDialog(cancelledPlan());
      const retry = await within(row(dialog, '2099-02-01')).findByRole('button', { name: /^Reintentar reembolsos/ });
      await fireEvent.click(retry);
      await fireEvent.click(retry);
      expect(cancelMock).toHaveBeenCalledTimes(1);
      expect(text(retry)).toBe('Reintentando…');
      expect((retry as HTMLButtonElement).disabled).toBe(true);
    });

    it('si reintentar falla, el error se ve en la fila y «Fechas y cupos» sigue abierto', async () => {
      previewMock.mockResolvedValue(refunds('pendiente'));
      cancelMock.mockRejectedValue(new Error('ERROR_INTERNO'));
      const { dialog, onClose } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      await fireEvent.click(await within(r).findByRole('button', { name: /^Reintentar reembolsos/ }));
      const alert = await within(r).findByRole('alert');
      expect(text(alert)).toBe('Algo falló en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.');
      expect(onClose).not.toHaveBeenCalled();
      expect(toast.get().message).toBe('');
    });

    it('con un reembolso rechazado explica que reintentar no lo arregla y qué hacer', async () => {
      previewMock.mockResolvedValue(refunds('aprobado', 'rechazado'));
      const { dialog } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      await vi.waitFor(() => expect(text(r)).toContain('Reembolsos de prueba: 1 aprobado · 1 rechazado'));
      expect(text(r)).toContain(
        'Wompi rechazó el reembolso de DV-1. Reintentar no lo arregla: escríbele al equipo Diverso con ese código para que lo devuelva a mano.',
      );
      expect(within(r).queryByRole('button', { name: /^Reintentar reembolsos/ })).toBeNull();
    });

    it('si no se pueden consultar los reembolsos lo dice en la fila', async () => {
      previewMock.mockRejectedValue(new Error('Failed to fetch'));
      const { dialog } = openDialog(cancelledPlan());
      const alert = await within(row(dialog, '2099-02-01')).findByRole('alert');
      expect(text(alert)).toBe(
        'No pudimos consultar los reembolsos: No hay conexión con el servidor. Verifica que el backend esté encendido.',
      );
    });

    it('una cancelada que ya pasó sigue mostrando sus reembolsos (y se puede reintentar) entre las pasadas', async () => {
      previewMock.mockResolvedValue(refunds('pendiente'));
      const old = cancelledPlan();
      old.plan_dates = [{ ...old.plan_dates[0], fecha: '2020-02-01' }];
      const { dialog } = openDialog(old);
      expect(row(dialog, '2020-02-01')).toBeNull();
      await fireEvent.click(within(dialog).getByRole('button', { name: 'Mostrar salidas pasadas' }));
      const r = row(dialog, '2020-02-01');
      expect(text(r.querySelector('.pill'))).toBe('Cancelada');
      expect(await within(r).findByRole('button', { name: /^Reintentar reembolsos/ })).toBeTruthy();
    });
  });
});
