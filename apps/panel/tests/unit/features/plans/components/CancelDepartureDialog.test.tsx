import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { cancellationPreview, cancellationResult, plan, planDate, text } from '@tests/fixtures';

vi.mock('@/features/plans/api/plans.api', () => ({
  departureCancellationPreview: vi.fn(),
  cancelDeparture: vi.fn(),
}));

import { cancelDeparture, departureCancellationPreview } from '@/features/plans/api/plans.api';
import CancelDepartureDialog from '@/features/plans/components/CancelDepartureDialog';
import { toast } from '@/shared/lib/toast';
import { cop } from '@/shared/lib/format';
import type { CancellationPreview } from '@/features/plans/model/departure-cancellation';

const previewMock = vi.mocked(departureCancellationPreview);
const cancelMock = vi.mocked(cancelDeparture);

const REASON = 'El río está crecido y no es seguro navegarlo.';
const aPlan = { ...plan('Guatapé', []), id: 'p-1' };
const aDate = planDate({ id: 'f-1', fecha: '2099-01-10', cupo_total: 12, cupo_disponible: 9 });

let trigger: HTMLButtonElement;
beforeEach(() => {
  trigger = document.createElement('button');
  trigger.textContent = 'Cancelar salida';
  document.body.appendChild(trigger);
  trigger.focus();
});
afterEach(() => {
  cleanup();
  trigger.remove();
  vi.resetAllMocks();
  toast.set({ message: '' });
});

/** Dibuja el diálogo con esta vista previa (o la del fixture) y espera a que llegue. */
async function openDialog(preview: Promise<CancellationPreview> | CancellationPreview = cancellationPreview()) {
  previewMock.mockReturnValue(Promise.resolve(preview));
  const onClose = vi.fn();
  const onCancelled = vi.fn();
  render(<CancelDepartureDialog plan={aPlan} planDate={aDate} onClose={onClose} onCancelled={onCancelled} />);
  const dialog = screen.getByRole('alertdialog', { name: 'Cancelar la salida del 10 de enero de 2099' });
  await act(async () => {});
  return { dialog, onClose, onCancelled };
}

const reasonField = (dialog: HTMLElement) => within(dialog).getByLabelText('Motivo (lo verán los viajeros)') as HTMLTextAreaElement;
const confirmButton = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: /^Cancelar salida|^Cancelando/ }) as HTMLButtonElement;
/** Un texto como lo lee `text()` (los espacios de `cop` no son separables). */
const norm = (s: string) => s.replace(/[\s ]+/g, ' ');
const describedBy = (el: Element) =>
  (el.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => text(document.getElementById(id)))
    .join(' | ');

describe('CancelarSalida · diálogo', () => {
  it('es un diálogo de alerta con la fecha en el nombre que describe la acción destructiva', async () => {
    const { dialog } = await openDialog();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(describedBy(dialog)).toBe(
      'Guatapé · sale a las 06:00. Se cancelan todas sus reservas, se devuelve lo pagado y la fecha deja de venderse. No se puede deshacer.',
    );
  });

  it('el foco empieza en «Volver», nunca en la acción destructiva', async () => {
    const { dialog } = await openDialog();
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Volver' }));
  });

  it('mientras llega la vista previa lo anuncia y no deja confirmar', async () => {
    previewMock.mockReturnValue(new Promise(() => {}));
    render(<CancelDepartureDialog plan={aPlan} planDate={aDate} onClose={vi.fn()} onCancelled={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog');
    expect(text(within(dialog).getByRole('status'))).toBe('Buscando las reservas de esta salida…');
    expect(confirmButton(dialog).disabled).toBe(true);
    expect(previewMock).toHaveBeenCalledWith('f-1');
  });

  it('«Volver», «Cerrar» y Escape cierran sin cancelar nada', async () => {
    const { dialog, onClose } = await openDialog();
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Volver' }));
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Cerrar' }));
    await fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
    expect(cancelMock).not.toHaveBeenCalled();
  });

  it('al cerrarse el foco vuelve a quien lo abrió', async () => {
    await openDialog();
    cleanup();
    await act(async () => {});
    expect(document.activeElement).toBe(trigger);
  });
});

describe('CancelarSalida · vista previa', () => {
  it('lista los viajeros afectados con su nombre corto, sus personas y lo que pagaron', async () => {
    const { dialog } = await openDialog();
    const list = within(dialog).getByRole('list', { name: 'Reservas que se cancelan' });
    const rows = within(list).getAllByRole('listitem').map(text);
    expect(rows).toEqual([norm(`Ana M. 2 personas Pagó ${cop(400000)}`), 'Luis P. 1 persona Sin pagar']);
  });

  it('dice cuántas reservas y personas se cancelan y cuánto se devuelve', async () => {
    const { dialog } = await openDialog();
    expect(text(dialog)).toContain(norm(`Se cancelan 2 reservas (3 personas) y se devuelve el 100 % de lo pagado: ${cop(400000)}.`));
  });

  it('sin anticipo entregado no habla de anticipos', async () => {
    const { dialog } = await openDialog();
    expect(text(dialog)).not.toContain('anticipo');
  });

  it('con anticipo entregado avisa que se descontará de la próxima liquidación semanal', async () => {
    const { dialog } = await openDialog(cancellationPreview({ advanceDelivered: 290000 }));
    expect(text(dialog)).toContain(
      norm(`Ya recibiste un anticipo de ${cop(290000)} por esta salida: se descontará de tu próxima liquidación semanal.`),
    );
  });

  it('si la vista previa falla lo dice y deja volver a intentarlo', async () => {
    previewMock.mockRejectedValueOnce(new Error('NO_AUTORIZADO')).mockResolvedValueOnce(cancellationPreview());
    render(<CancelDepartureDialog plan={aPlan} planDate={aDate} onClose={vi.fn()} onCancelled={vi.fn()} />);
    const dialog = screen.getByRole('alertdialog');
    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toBe('No pudimos cargar las reservas de esta salida: No tienes permiso para esta acción.');
    expect(confirmButton(dialog).disabled).toBe(true);

    await fireEvent.click(within(dialog).getByRole('button', { name: 'Reintentar' }));
    await within(dialog).findByRole('list', { name: 'Reservas que se cancelan' });
    expect(previewMock).toHaveBeenCalledTimes(2);
  });

  it('si la salida ya partió no deja cancelar', async () => {
    const { dialog } = await openDialog(cancellationPreview({ departed: true }));
    expect(text(dialog)).toContain('Esta salida ya partió: no se puede cancelar.');
    expect(within(dialog).queryByLabelText('Motivo (lo verán los viajeros)')).toBeNull();
    expect(confirmButton(dialog).disabled).toBe(true);
  });

  it('si ya estaba cancelada (por ejemplo, desde otra pestaña) lo dice y no deja cancelar otra vez', async () => {
    const { dialog } = await openDialog(cancellationPreview({ cancelled: true, cancelledAt: '2099-01-02T15:00:00+00:00' }));
    expect(text(dialog)).toContain('Esta salida ya está cancelada. Cierra y vuelve a abrir «Fechas y cupos» para ver sus reembolsos.');
    expect(within(dialog).queryByLabelText('Motivo (lo verán los viajeros)')).toBeNull();
    expect(confirmButton(dialog).disabled).toBe(true);
  });
});

describe('CancelarSalida · motivo', () => {
  it('es obligatorio, se describe con el aviso de que lo verán los viajeros y con el contador', async () => {
    const { dialog } = await openDialog();
    const field = reasonField(dialog);
    expect(field.tagName).toBe('TEXTAREA');
    expect(field.required).toBe(true);
    expect(field.maxLength).toBe(300);
    expect(describedBy(field)).toBe('Lo verán los viajeros en la app, junto a su reembolso. De 10 a 300 caracteres. | 0/300');
  });

  it('el botón destructivo sigue deshabilitado hasta tener 10 caracteres (sin contar espacios)', async () => {
    const { dialog } = await openDialog();
    expect(confirmButton(dialog).disabled).toBe(true);

    await fireEvent.change(reasonField(dialog), { target: { value: '   123456789   ' } });
    expect(confirmButton(dialog).disabled).toBe(true);
    expect(describedBy(reasonField(dialog))).toContain('9/300');

    await fireEvent.change(reasonField(dialog), { target: { value: '1234567890' } });
    expect(confirmButton(dialog).disabled).toBe(false);
    expect(describedBy(reasonField(dialog))).toContain('10/300');
    expect(confirmButton(dialog).classList.contains('btn-urgent')).toBe(true);
  });

  it('al salir del campo con un motivo corto explica por qué no se puede confirmar', async () => {
    const { dialog } = await openDialog();
    await fireEvent.change(reasonField(dialog), { target: { value: 'Lluvia' } });
    await fireEvent.blur(reasonField(dialog));
    expect(reasonField(dialog).getAttribute('aria-invalid')).toBe('true');
    expect(describedBy(reasonField(dialog))).toContain('El motivo debe tener al menos 10 caracteres.');
  });
});

describe('CancelarSalida · confirmar', () => {
  it('llama una sola vez con la fecha y el motivo, muestra que está cancelando, avisa con el toast y pide recargar', async () => {
    let finish!: (r: ReturnType<typeof cancellationResult>) => void;
    cancelMock.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { dialog, onCancelled, onClose } = await openDialog();
    await fireEvent.change(reasonField(dialog), { target: { value: REASON } });

    await fireEvent.click(confirmButton(dialog));
    await fireEvent.click(confirmButton(dialog));
    expect(cancelMock).toHaveBeenCalledTimes(1);
    expect(cancelMock).toHaveBeenCalledWith('f-1', REASON);
    expect(text(confirmButton(dialog))).toBe('Cancelando…');
    expect(confirmButton(dialog).disabled).toBe(true);

    await act(async () => finish(cancellationResult({ refunds: { approved: 2, pending: 1, rejected: 0 } })));
    expect(toast.get().message).toBe(
      'Salida cancelada. 2 reembolsos de prueba aprobados. 1 quedó pendiente: reintenta desde Fechas y cupos.',
    );
    expect(onCancelled).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('si falla muestra el error en el diálogo, no avisa ni recarga y deja intentarlo de nuevo', async () => {
    cancelMock.mockRejectedValue(new Error('FECHA_YA_SALIO'));
    const { dialog, onCancelled } = await openDialog();
    await fireEvent.change(reasonField(dialog), { target: { value: REASON } });
    await fireEvent.click(confirmButton(dialog));

    const alert = await within(dialog).findByRole('alert');
    expect(text(alert)).toBe('Esta salida ya partió: no se puede cancelar.');
    expect(onCancelled).not.toHaveBeenCalled();
    expect(toast.get().message).toBe('');
    expect(confirmButton(dialog).disabled).toBe(false);
    expect(text(confirmButton(dialog))).toBe('Cancelar salida');
  });

  it('con la sesión vencida (401) dice que hay que volver a entrar', async () => {
    cancelMock.mockRejectedValue(new Error('NO_AUTENTICADO'));
    const { dialog } = await openDialog();
    await fireEvent.change(reasonField(dialog), { target: { value: REASON } });
    await fireEvent.click(confirmButton(dialog));
    expect(text(await within(dialog).findByRole('alert'))).toBe('Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.');
  });
});
