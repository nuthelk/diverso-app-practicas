import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Stepper } from '@/ui/components';
import { darkPalette, lightPalette } from '@/ui/theme';

import { icon, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const LESS = 'Quitar una persona';
const MORE = 'Agregar una persona';

function Controlled({ initial, max }: { initial: number; max: number }) {
  const [value, setValue] = useState(initial);
  return <Stepper value={value} onChange={setValue} max={max} />;
}

/** «¿Cuántos viajan?» de `FinalCheckout` y `FinalComparar`: − contorneado, valor 18/800, + `inverse`. */
describe('Stepper', () => {
  it('dibuja − contorneado y + de marca, de 40, con el valor en medio', async () => {
    await renderWithTheme(<Stepper value={2} onChange={() => {}} max={16} />);
    const less = styleOf(screen.getByRole('button', { name: LESS }));
    expect(less).toMatchObject({
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: lightPalette.borderStrong,
      backgroundColor: lightPalette.surface,
    });
    expect(icon('minus')).toMatchObject({ size: 20, color: lightPalette.ink });
    const more = styleOf(screen.getByRole('button', { name: MORE }));
    expect(more).toMatchObject({ width: 40, height: 40, backgroundColor: lightPalette.inverse });
    expect(icon('plus').color).toBe(lightPalette.onInverse);
    expect(styleOf(screen.getByText('2'))).toMatchObject({
      fontSize: 18,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.ink,
      minWidth: 18,
    });
  });

  it('suma y resta de a uno', async () => {
    await renderWithTheme(<Controlled initial={2} max={16} />);
    await fireEvent.press(screen.getByRole('button', { name: MORE }));
    expect(screen.getByText('3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: LESS }));
    await fireEvent.press(screen.getByRole('button', { name: LESS }));
    expect(screen.getByText('1')).toBeOnTheScreen();
  });

  it('no baja de 1: en 1 el − queda deshabilitado', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<Stepper value={1} onChange={onChange} max={16} />);
    const less = screen.getByRole('button', { name: LESS });
    expect(less).toBeDisabled();
    expect(styleOf(less).opacity).toBe(0.5);
    await fireEvent.press(less);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: MORE })).toBeEnabled();
  });

  it('no pasa del máximo: en el máximo el + queda deshabilitado', async () => {
    await renderWithTheme(<Controlled initial={3} max={4} />);
    const more = screen.getByRole('button', { name: MORE });
    await fireEvent.press(more);
    expect(screen.getByText('4')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: MORE })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: MORE }));
    expect(screen.getByText('4')).toBeOnTheScreen();
  });

  it('un mínimo propio y etiquetas propias', async () => {
    await renderWithTheme(
      <Stepper value={2} onChange={() => {}} min={2} max={6} decrementLabel="Menos noches" incrementLabel="Más noches" />,
    );
    expect(screen.getByRole('button', { name: 'Menos noches' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Más noches' })).toBeEnabled();
  });

  it('los botones de 40 llegan a 44 de área táctil', async () => {
    await renderWithTheme(<Stepper value={2} onChange={() => {}} max={16} />);
    expect(screen.getByRole('button', { name: LESS }).props.hitSlop).toBe(2);
    expect(screen.getByRole('button', { name: MORE }).props.hitSlop).toBe(2);
  });

  it('en oscuro, los colores de la paleta oscura', async () => {
    await renderWithTheme(<Stepper value={2} onChange={() => {}} max={16} />, { mode: 'dark' });
    expect(styleOf(screen.getByRole('button', { name: LESS })).borderColor).toBe(darkPalette.borderStrong);
    expect(styleOf(screen.getByRole('button', { name: MORE })).backgroundColor).toBe(darkPalette.inverse);
    expect(icon('plus').color).toBe(darkPalette.onInverse);
    expect(styleOf(screen.getByText('2')).color).toBe(darkPalette.ink);
  });
});
