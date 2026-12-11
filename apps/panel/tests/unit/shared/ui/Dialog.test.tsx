import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import Dialog from '@/shared/ui/Dialog';

const body = (
  <div>
    <input aria-label="Cupos" />
    <button type="button">Guardar</button>
  </div>
);
const footer = (
  <button type="button" data-autofocus="">
    Cancelar
  </button>
);

let trigger: HTMLButtonElement;
beforeEach(() => {
  trigger = document.createElement('button');
  trigger.textContent = 'Abrir';
  document.body.appendChild(trigger);
  trigger.focus();
});
afterEach(() => {
  cleanup();
  trigger.remove();
});

type Props = ComponentProps<typeof Dialog>;
const props = (extra: Partial<Props> = {}): Props & { onClose: ReturnType<typeof vi.fn> } => ({
  open: true,
  title: 'Fechas y cupos',
  onClose: vi.fn(),
  children: body,
  ...extra,
}) as Props & { onClose: ReturnType<typeof vi.fn> };

describe('Dialogo', () => {
  it('cerrado no dibuja nada', () => {
    render(<Dialog {...props({ open: false })} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abierto es un diálogo modal con nombre (su título) y descripción', () => {
    render(<Dialog {...props({ description: 'Elige los días de salida' })} />);
    const dialog = screen.getByRole('dialog', { name: 'Fechas y cupos' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toBe('Elige los días de salida');
    expect(screen.getByRole('heading', { name: 'Fechas y cupos' })).toBeTruthy();
  });

  it('por defecto es angosto; size="wide" lo ensancha para listas con columnas (Fechas y cupos)', () => {
    const { unmount } = render(<Dialog {...props()} />);
    expect(screen.getByRole('dialog').classList.contains('max-w-lg')).toBe(true);
    unmount();
    render(<Dialog {...props({ size: 'wide' })} />);
    const wide = screen.getByRole('dialog');
    expect(wide.classList.contains('max-w-3xl')).toBe(true);
    expect(wide.classList.contains('max-w-lg')).toBe(false);
  });

  it('el fondo oscurece la pantalla (.scrim) y la ventana es una capa flotante (.pop) con las esquinas de hoja', () => {
    render(<Dialog {...props()} />);
    const dialog = screen.getByRole('dialog');
    expect(dialog.parentElement?.classList.contains('scrim')).toBe(true);
    expect(dialog.classList.contains('pop')).toBe(true);
    expect(dialog.className).toContain('rounded-t-sheet'); // hoja desde abajo; desde `sm` es una ventana centrada
    expect(dialog.className).toContain('sm:rounded-sheet');
  });

  it('puede ser alertdialog (confirmaciones)', () => {
    render(<Dialog {...props({ role: 'alertdialog' })} />);
    expect(screen.getByRole('alertdialog', { name: 'Fechas y cupos' })).toBeTruthy();
  });

  it('al abrir lleva el foco al primer control del contenido, no al botón de cerrar', () => {
    render(<Dialog {...props()} />);
    expect(document.activeElement).toBe(screen.getByLabelText('Cupos'));
  });

  it('un control con data-autofocus gana como foco inicial', () => {
    render(<Dialog {...props({ footer })} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }));
  });

  it('sin controles en el contenido el foco inicial cae en el botón de cerrar', () => {
    render(<Dialog {...props({ children: <p>Solo texto</p> })} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar' }));
  });

  it('Tab desde el último control vuelve al primero y Shift+Tab desde el primero va al último (el foco no sale)', async () => {
    render(<Dialog {...props()} />);
    const dialog = screen.getByRole('dialog');
    const controls = within(dialog).getAllByRole('button').concat(within(dialog).getAllByRole('textbox'));
    const sorted = controls.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];

    last.focus();
    await fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    await fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('si el foco se escapó del diálogo, Tab lo trae de vuelta', async () => {
    render(<Dialog {...props()} />);
    trigger.focus();
    await fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  });

  it('Escape pide cerrar', async () => {
    const p = props();
    render(<Dialog {...p} />);
    await fireEvent.keyDown(screen.getByLabelText('Cupos'), { key: 'Escape' });
    expect(p.onClose).toHaveBeenCalledTimes(1);
  });

  it('el botón Cerrar y el clic en el fondo piden cerrar; un clic dentro no', async () => {
    const p = props();
    render(<Dialog {...p} />);
    await fireEvent.click(screen.getByLabelText('Cupos'));
    expect(p.onClose).not.toHaveBeenCalled();
    await fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    expect(p.onClose).toHaveBeenCalledTimes(1);
    await fireEvent.click(document.querySelector('[data-dialog-backdrop]')!);
    expect(p.onClose).toHaveBeenCalledTimes(2);
  });

  it('al cerrarse devuelve el foco a quien lo abrió', async () => {
    const p = props({ open: false });
    const { rerender } = render(<Dialog {...p} />);
    expect(document.activeElement).toBe(trigger);
    rerender(<Dialog {...p} open />);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    rerender(<Dialog {...p} open={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('desmontarlo abierto también devuelve el foco y suelta el desplazamiento de la página', () => {
    const { unmount } = render(<Dialog {...props()} />);
    expect(document.documentElement.style.overflow).toBe('hidden');
    unmount();
    expect(document.activeElement).toBe(trigger);
    expect(document.documentElement.style.overflow).toBe('');
  });
});
