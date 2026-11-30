import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { planDate, plan, text } from '@tests/fixtures';

vi.mock('@/features/plans/api/plans.api', () => ({
  addPlanDate: vi.fn(),
  deletePlanDate: vi.fn(),
}));

import { addPlanDate, deletePlanDate } from '@/features/plans/api/plans.api';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { answer } from '@/shared/lib/confirm';
import DatesModal from '@/features/plans/components/DatesModal';
import type { Plan } from '@/features/plans/model/plan';

const addMock = vi.mocked(addPlanDate);
const deleteMock = vi.mocked(deletePlanDate);

/** Reemplaza al `await tick()` de Svelte: deja que React termine de dibujar lo que quedó pendiente. */
const tick = () => act(async () => {});

const aPlan = () => ({
  ...plan('Guatapé', [
    planDate({ id: 'f-1', fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 5 }),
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
});

function openDialog(p: Plan = aPlan()) {
  const onClose = vi.fn();
  render(<DatesModal plan={p} onClose={onClose} />);
  return { onClose, dialog: screen.getByRole('dialog', { name: 'Fechas y cupos' }) };
}

describe('FechasModal · diálogo', () => {
  it('es un diálogo modal nombrado «Fechas y cupos» que dice de qué plan es', () => {
    const { dialog } = openDialog();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(text(dialog)).toContain('Guatapé');
  });

  it('al abrir el foco entra al primer campo del formulario', () => {
    const { dialog } = openDialog();
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Fecha'));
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

  it('el botón de cerrar, «Listo» y el clic en el fondo piden cerrar', async () => {
    const { onClose, dialog } = openDialog();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Listo' }));
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await fireEvent.click(document.querySelector('[data-dialog-backdrop]')!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('al cerrarse el foco vuelve a quien lo abrió', async () => {
    const { onClose } = openDialog();
    cleanup();
    await tick();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('FechasModal · lista', () => {
  it('lista las fechas más recientes primero con sus cupos libres y marca las que ya salieron', () => {
    const { dialog } = openDialog();
    const rows = within(dialog).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(text(rows[0])).toContain('10 de 10 cupos libres');
    expect(text(rows[1])).toContain('5 de 12 cupos libres');
    expect(text(rows[1])).not.toContain('Ya salió');
    expect(text(rows[2])).toContain('0 de 8 cupos libres');
    expect(text(rows[2])).toContain('Ya salió');
  });

  it('sin fechas dice cómo seguir', () => {
    const { dialog } = openDialog({ ...aPlan(), plan_dates: [] });
    expect(text(dialog)).toContain('Sin fechas todavía — agrega la primera.');
  });
});

describe('FechasModal · agregar', () => {
  it('agrega la fecha con su cupo y pide cerrar para recargar', async () => {
    addMock.mockResolvedValue();
    const { onClose, dialog } = openDialog();
    await fireEvent.input(within(dialog).getByLabelText('Fecha'), { target: { value: '2099-02-01' } });
    await fireEvent.input(within(dialog).getByLabelText('Cupo'), { target: { value: '20' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar' }));
    await vi.waitFor(() => expect(addMock).toHaveBeenCalledWith('p-1', '2099-02-01', 20));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('si falla muestra el error en el diálogo y no lo cierra', async () => {
    addMock.mockRejectedValue(new Error('Failed to fetch'));
    const { onClose, dialog } = openDialog();
    await fireEvent.input(within(dialog).getByLabelText('Fecha'), { target: { value: '2099-02-01' } });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Agregar' }));
    const alert = await within(dialog).findByRole('alert');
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
    await tick();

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
    await tick();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await tick();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('Escape sobre la pregunta solo cierra la pregunta, no el diálogo de fechas', async () => {
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*17/));
    await tick();
    await fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    await tick();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('si la API la rechaza (fecha con reservas) el diálogo sigue abierto y el motivo se ve dentro', async () => {
    deleteMock.mockRejectedValue(new Error('FECHA_CON_RESERVAS'));
    const { onClose, dialog } = openDialog();
    await fireEvent.click(deleteButton(dialog, /^Eliminar la fecha del .*10/));
    await tick();
    await fireEvent.click(screen.getByRole('button', { name: 'Eliminar fecha' }));
    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toContain('Esa fecha tiene reservas activas');
    expect(onClose).not.toHaveBeenCalled();
  });
});
