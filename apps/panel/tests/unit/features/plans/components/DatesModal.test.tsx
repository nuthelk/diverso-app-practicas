import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { affectedTraveler, cancellationPreview, cancellationResult, planDate, plan, text } from '@tests/fixtures';

vi.mock('@/features/plans/api/plans.api', () => ({
  addPlanDate: vi.fn(),
  deletePlanDate: vi.fn(),
  departureCancellationPreview: vi.fn(),
  cancelDeparture: vi.fn(),
}));

import { addPlanDate, cancelDeparture, deletePlanDate, departureCancellationPreview } from '@/features/plans/api/plans.api';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { answer } from '@/shared/lib/confirm';
import { toast } from '@/shared/lib/toast';
import DatesModal from '@/features/plans/components/DatesModal';
import type { Plan } from '@/features/plans/model/plan';

const addMock = vi.mocked(addPlanDate);
const deleteMock = vi.mocked(deletePlanDate);
const previewMock = vi.mocked(departureCancellationPreview);
const cancelMock = vi.mocked(cancelDeparture);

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
  toast.set({ message: '' });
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

describe('FechasModal · cancelar una salida', () => {
  const REASON = 'El río está crecido y no es seguro.';
  const cancelled = { cancelada_at: '2026-11-30T15:00:00+00:00', motivo_cancelacion: REASON };
  const row = (dialog: HTMLElement, iso: string) => dialog.querySelector<HTMLElement>(`[data-date="${iso}"]`)!;

  it('una fecha futura con reservas ofrece «Cancelar salida», con la fecha en el nombre, además de eliminar', () => {
    const { dialog } = openDialog();
    const future = row(dialog, '2099-01-10');
    expect(within(future).getByRole('button', { name: 'Cancelar salida del 10 de enero de 2099' })).toBeTruthy();
    expect(within(future).getByRole('button', { name: 'Eliminar la fecha del 10 de enero de 2099' })).toBeTruthy();
  });

  it('una fecha sin reservas se elimina (no se cancela) y una que ya salió no se cancela', () => {
    const { dialog } = openDialog();
    const empty = row(dialog, '2099-01-17');
    expect(within(empty).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
    expect(within(empty).getByRole('button', { name: /^Eliminar la fecha/ })).toBeTruthy();
    expect(within(row(dialog, '2020-01-05')).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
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
    await tick();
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

    it('muestra «Cancelada», cuándo y el motivo; no se puede eliminar ni volver a cancelar', async () => {
      previewMock.mockResolvedValue(refunds('aprobado'));
      const { dialog } = openDialog(cancelledPlan());
      const r = row(dialog, '2099-02-01');
      expect(text(r.querySelector('.pill'))).toBe('Cancelada');
      expect(text(r)).toContain('Cancelada el 30 de noviembre de 2026');
      expect(text(r)).toContain(`Motivo: ${REASON}`);
      expect(text(r)).not.toContain('cupos libres');
      expect(within(r).queryByRole('button', { name: /^Eliminar/ })).toBeNull();
      expect(within(r).queryByRole('button', { name: /^Cancelar salida/ })).toBeNull();
      await vi.waitFor(() => expect(text(r)).toContain('Reembolsos de prueba: 1 aprobado'));
      expect(previewMock).toHaveBeenCalledWith('f-c');
      expect(within(r).queryByRole('button', { name: /^Reintentar reembolsos/ })).toBeNull();
    });

    it('la fecha de cancelación es el día de Bogotá (un cancelado a las 21:00 no pasa al día siguiente)', async () => {
      previewMock.mockResolvedValue(refunds());
      const late = cancelledPlan();
      late.plan_dates = [{ ...late.plan_dates[0], cancelada_at: '2026-12-01T02:00:00+00:00' }]; // 30-nov 21:00 en Bogotá
      const { dialog } = openDialog(late);
      expect(text(row(dialog, '2099-02-01'))).toContain('Cancelada el 30 de noviembre de 2026');
      await tick();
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
  });
});
