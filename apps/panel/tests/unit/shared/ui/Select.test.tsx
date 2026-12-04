import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Select from '@/shared/ui/Select';
import Dialog from '@/shared/ui/Dialog';

afterEach(cleanup);

const OPTIONS = [
  { value: 'ahorros', label: 'Ahorros' },
  { value: 'corriente', label: 'Corriente' },
  { value: 'nequi', label: 'Nequi' },
];

function renderSelect(extra: Partial<ComponentProps<typeof Select>> = {}) {
  const onChange = vi.fn();
  const r = render(<Select options={OPTIONS} value="corriente" onChange={onChange} label="Tipo de cuenta" {...extra} />);
  return { onChange, ...r, button: () => screen.getByRole('button', { name: /Tipo de cuenta/ }) };
}

describe('Select · nombre accesible', () => {
  it('el botón se llama como la etiqueta y dice el valor elegido', () => {
    const { button } = renderSelect();
    expect(button().textContent).toContain('Corriente');
    expect(screen.getByRole('button', { name: 'Tipo de cuenta Corriente' })).toBeTruthy();
  });

  it('también se nombra con un <label> externo (etiquetadoPor)', () => {
    // el id lo pone la página: se simula el <label id>
    const externalLabel = document.createElement('span');
    externalLabel.id = 'external-label';
    externalLabel.textContent = 'Banco';
    document.body.appendChild(externalLabel);
    render(<Select options={OPTIONS} value="nequi" onChange={() => {}} labelledBy="external-label" />);
    expect(screen.getByRole('button', { name: 'Banco Nequi' })).toBeTruthy();
    externalLabel.remove();
  });

  it('la lista desplegada lleva el mismo nombre y las opciones dicen cuál está elegida', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    const list = screen.getByRole('listbox', { name: 'Tipo de cuenta' });
    expect(list).toBeTruthy();
    const options = screen.getAllByRole('option');
    expect(options.map((o) => o.textContent?.trim())).toEqual(['Ahorros', 'Corriente', 'Nequi']);
    expect(options.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(button().getAttribute('aria-expanded')).toBe('true');
    expect(button().getAttribute('aria-haspopup')).toBe('listbox');
  });
});

describe('Select · teclado', () => {
  it('al abrir con el clic el foco va a la opción elegida', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Corriente' }));
  });

  it('ArrowDown y ArrowUp en el botón cerrado abren la lista', async () => {
    const { button } = renderSelect();
    await fireEvent.keyDown(button(), { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeTruthy();
    cleanup();
    const other = renderSelect();
    await fireEvent.keyDown(other.button(), { key: 'ArrowUp' });
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('las flechas mueven el foco entre opciones sin pasar de los extremos; Home y End saltan', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    const [savingsOption, checkingOption, nequiOption] = screen.getAllByRole('option');
    await fireEvent.keyDown(checkingOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(nequiOption);
    await fireEvent.keyDown(nequiOption, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(nequiOption);
    await fireEvent.keyDown(nequiOption, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(checkingOption);
    await fireEvent.keyDown(checkingOption, { key: 'Home' });
    expect(document.activeElement).toBe(savingsOption);
    await fireEvent.keyDown(savingsOption, { key: 'End' });
    expect(document.activeElement).toBe(nequiOption);
  });

  it('Enter elige la opción enfocada, cierra y devuelve el foco al botón', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    const [, , nequiOption] = screen.getAllByRole('option');
    await fireEvent.keyDown(screen.getAllByRole('option')[1], { key: 'ArrowDown' });
    await fireEvent.keyDown(nequiOption, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('nequi');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(button());
  });

  it('el espacio también elige', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.keyDown(screen.getAllByRole('option')[0], { key: ' ' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('ahorros');
  });

  it('Escape cierra sin cambiar nada y devuelve el foco al botón', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.keyDown(screen.getByRole('option', { name: 'Corriente' }), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button());
  });

  it('el clic en una opción elige y cierra', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.click(screen.getByRole('option', { name: 'Ahorros' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('ahorros');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  it('si el foco sale de la lista (Tab) se cierra', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.focusOut(screen.getByRole('option', { name: 'Corriente' }), { relatedTarget: document.body });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('con el botón enfocado, abrir pasa el foco a la lista sin cerrarla', async () => {
    const { button } = renderSelect();
    button().focus();
    await fireEvent.click(button());
    expect(screen.getByRole('listbox')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('option', { name: 'Corriente' }));
  });
});

describe('Select · la lista flota sobre la página', () => {
  /** El botón medido en pantalla (jsdom no calcula posiciones). */
  function placeButton(button: HTMLElement, top: number, left = 40, width = 220) {
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: left, y: top, width, height: 44 }));
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('se dibuja en <body>, fuera de la tarjeta que la contiene (no la recorta su overflow)', async () => {
    const { button, container } = renderSelect();
    await fireEvent.click(button());
    const list = screen.getByRole('listbox');
    expect(container.contains(list)).toBe(false);
    expect(list.parentElement).toBe(document.body);
    expect(button().getAttribute('aria-controls')).toBe(list.id);
  });

  it('se posiciona fija bajo el botón y al menos igual de ancha', async () => {
    const { button } = renderSelect();
    placeButton(button(), 100, 40, 220);
    await fireEvent.click(button());
    const list = screen.getByRole('listbox');
    expect(list.className).toContain('fixed');
    expect(list.style.top).toBe('150px');
    expect(list.style.bottom).toBe('');
    expect(list.style.left).toBe('40px');
    expect(list.style.minWidth).toBe('220px');
  });

  it('sin espacio debajo se abre hacia arriba', async () => {
    const { button } = renderSelect();
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(150); // lo que miden las tres opciones
    placeButton(button(), window.innerHeight - 60);
    await fireEvent.click(button());
    const list = screen.getByRole('listbox');
    expect(list.style.top).toBe('');
    expect(list.style.bottom).toBe(`${60 + 6}px`);
  });

  it('un clic fuera la cierra sin elegir nada', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('un clic en una opción o en el propio botón no cuenta como clic fuera', async () => {
    const { button, onChange } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.pointerDown(screen.getByRole('option', { name: 'Nequi' }));
    expect(screen.getByRole('listbox')).toBeTruthy();
    await fireEvent.click(screen.getByRole('option', { name: 'Nequi' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('nequi');

    await fireEvent.click(button());
    await fireEvent.pointerDown(button());
    await fireEvent.click(button()); // el clic del botón la cierra (no la cierra el pointerdown y la reabre el clic)
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('se cierra al desplazar la página o un contenedor, y el foco vuelve al botón', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.scroll(window);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(button());

    await fireEvent.click(button());
    const scroller = document.createElement('div');
    document.body.appendChild(scroller);
    await fireEvent.scroll(scroller);
    expect(screen.queryByRole('listbox')).toBeNull();
    scroller.remove();
  });

  it('desplazar las opciones dentro de la lista no la cierra', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.scroll(screen.getByRole('listbox'));
    expect(screen.getByRole('listbox')).toBeTruthy();
  });

  it('se cierra al cambiar el tamaño de la ventana', async () => {
    const { button } = renderSelect();
    await fireEvent.click(button());
    await fireEvent(window, new Event('resize'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('cerrada no deja oyentes: desplazar después no hace nada', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { button } = renderSelect();
    await fireEvent.click(button());
    await fireEvent.keyDown(screen.getByRole('option', { name: 'Corriente' }), { key: 'Escape' });
    const added = add.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize').length;
    const removed = remove.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize').length;
    expect(added).toBe(2);
    expect(removed).toBe(2);
  });

  it('dentro de un diálogo, Escape cierra la lista y no el diálogo', async () => {
    const onClose = vi.fn();
    render(
      <Dialog open title="Cuenta" onClose={onClose}>
        <Select options={OPTIONS} value="corriente" onChange={() => {}} label="Tipo de cuenta" />
      </Dialog>,
    );
    await fireEvent.click(screen.getByRole('button', { name: /Tipo de cuenta/ }));
    const list = screen.getByRole('listbox');
    expect(list.className).toMatch(/z-\[(8[5-9]|9\d)\]/); // por encima del diálogo (z-80)
    await fireEvent.keyDown(screen.getByRole('option', { name: 'Corriente' }), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Cuenta' })).toBeTruthy();
  });
});
