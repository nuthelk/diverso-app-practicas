import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Select from '@/shared/ui/Select';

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
});
