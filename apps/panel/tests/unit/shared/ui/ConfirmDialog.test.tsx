import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import { confirm, type Question } from '@/shared/lib/confirm';

let trigger: HTMLButtonElement;
beforeEach(() => {
  trigger = document.createElement('button');
  trigger.textContent = 'Abrir';
  document.body.appendChild(trigger);
  trigger.focus();
  render(<ConfirmDialog />);
});
afterEach(() => {
  cleanup();
  trigger.remove();
});

/** Hace la pregunta y espera a que el diálogo esté en pantalla; `respuesta` se resuelve cuando la persona contesta. */
const ask = async (extra: Partial<Question> = {}) => {
  let answer!: Promise<boolean>;
  // `act` reemplaza al `await tick()` de Svelte: deja que React dibuje la pregunta antes de seguir.
  await act(async () => {
    answer = confirm({ title: '¿Publicar el plan?', message: 'Los viajeros lo verán en la app.', confirmLabel: 'Publicar', ...extra });
  });
  return { answer };
};

describe('confirmar', () => {
  it('sin pregunta pendiente no hay diálogo', () => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('muestra el título, el mensaje y los dos botones, con Cancelar por defecto', async () => {
    await ask();
    const dialog = screen.getByRole('alertdialog', { name: '¿Publicar el plan?' });
    expect(dialog.textContent).toContain('Los viajeros lo verán en la app.');
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('resuelve true con el botón de confirmar y cierra', async () => {
    const { answer } = await ask();
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(await answer).toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('resuelve false con Cancelar, con Escape y con el clic en el fondo', async () => {
    let { answer } = await ask();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await answer).toBe(false);

    ({ answer } = await ask());
    await fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(await answer).toBe(false);

    ({ answer } = await ask());
    await fireEvent.click(document.querySelector('[data-dialog-backdrop]')!);
    expect(await answer).toBe(false);
  });

  it('devuelve el foco a quien lo tenía antes de preguntar', async () => {
    const { answer } = await ask();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await answer;
    expect(document.activeElement).toBe(trigger);
  });

  it('en una acción que destruye, el foco inicial está en Cancelar y confirmar es el botón urgente', async () => {
    await ask({ title: '¿Eliminar la fecha?', confirmLabel: 'Eliminar', danger: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Eliminar' }).classList.contains('btn-urgent')).toBe(true);
  });

  it('en una confirmación normal el foco inicial está en el botón de confirmar', async () => {
    await ask();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Publicar' }));
  });

  it('el texto de los botones se puede cambiar; sin él son «Confirmar» y «Cancelar»', async () => {
    await ask({ confirmLabel: undefined, cancelLabel: 'Volver' });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeTruthy();
  });

  it('una pregunta nueva sobre otra pendiente cancela la primera (false) y muestra la segunda', async () => {
    const { answer: first } = await ask({ title: 'Primera' });
    const { answer: second } = await ask({ title: 'Segunda' });
    expect(await first).toBe(false);
    expect(screen.getByRole('alertdialog', { name: 'Segunda' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(await second).toBe(true);
  });
});
