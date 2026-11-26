import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import DialogoConfirmar from '@/shared/ui/DialogoConfirmar';
import { confirm, type Question } from '@/shared/lib/confirm';

let disparador: HTMLButtonElement;
beforeEach(() => {
  disparador = document.createElement('button');
  disparador.textContent = 'Abrir';
  document.body.appendChild(disparador);
  disparador.focus();
  render(<DialogoConfirmar />);
});
afterEach(() => {
  cleanup();
  disparador.remove();
});

/** Hace la pregunta y espera a que el diálogo esté en pantalla; `respuesta` se resuelve cuando la persona contesta. */
const preguntar = async (extra: Partial<Question> = {}) => {
  let respuesta!: Promise<boolean>;
  // `act` reemplaza al `await tick()` de Svelte: deja que React dibuje la pregunta antes de seguir.
  await act(async () => {
    respuesta = confirm({ title: '¿Publicar el plan?', message: 'Los viajeros lo verán en la app.', confirmLabel: 'Publicar', ...extra });
  });
  return { respuesta };
};

describe('confirmar', () => {
  it('sin pregunta pendiente no hay diálogo', () => {
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('muestra el título, el mensaje y los dos botones, con Cancelar por defecto', async () => {
    await preguntar();
    const dialogo = screen.getByRole('alertdialog', { name: '¿Publicar el plan?' });
    expect(dialogo.textContent).toContain('Los viajeros lo verán en la app.');
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('resuelve true con el botón de confirmar y cierra', async () => {
    const { respuesta } = await preguntar();
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(await respuesta).toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('resuelve false con Cancelar, con Escape y con el clic en el fondo', async () => {
    let { respuesta } = await preguntar();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(await respuesta).toBe(false);

    ({ respuesta } = await preguntar());
    await fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(await respuesta).toBe(false);

    ({ respuesta } = await preguntar());
    await fireEvent.click(document.querySelector('[data-fondo-dialogo]')!);
    expect(await respuesta).toBe(false);
  });

  it('devuelve el foco a quien lo tenía antes de preguntar', async () => {
    const { respuesta } = await preguntar();
    await fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await respuesta;
    expect(document.activeElement).toBe(disparador);
  });

  it('en una acción que destruye, el foco inicial está en Cancelar y confirmar es el botón urgente', async () => {
    await preguntar({ title: '¿Eliminar la fecha?', confirmLabel: 'Eliminar', danger: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByRole('button', { name: 'Eliminar' }).classList.contains('btn-urgente')).toBe(true);
  });

  it('en una confirmación normal el foco inicial está en el botón de confirmar', async () => {
    await preguntar();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Publicar' }));
  });

  it('el texto de los botones se puede cambiar; sin él son «Confirmar» y «Cancelar»', async () => {
    await preguntar({ confirmLabel: undefined, cancelLabel: 'Volver' });
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeTruthy();
  });

  it('una pregunta nueva sobre otra pendiente cancela la primera (false) y muestra la segunda', async () => {
    const { respuesta: primera } = await preguntar({ title: 'Primera' });
    const { respuesta: segunda } = await preguntar({ title: 'Segunda' });
    expect(await primera).toBe(false);
    expect(screen.getByRole('alertdialog', { name: 'Segunda' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Publicar' }));
    expect(await segunda).toBe(true);
  });
});
