import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Checkbox, Text } from '@/ui/components';
import { contrastRatio, darkPalette, lightPalette } from '@/ui/theme';

import { icon, icons, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const TERMS = 'Acepto los términos y condiciones.';

/** Casilla de `FinalRegistro` y `FinalConsentimiento`: caja de 22, radio 7; toda la fila se toca. */
describe('Checkbox', () => {
  it('sin marcar: rol casilla, caja de 22 con borde 2 `checkboxBorder` sobre `surface`', async () => {
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={() => {}} />);
    const checkbox = screen.getByRole('checkbox', { name: TERMS });
    expect(checkbox).not.toBeChecked();
    const box = styleOf(screen.getByTestId('checkbox-box'));
    expect(box).toMatchObject({
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 2,
      borderColor: lightPalette.checkboxBorder,
      backgroundColor: lightPalette.surface,
    });
    expect(icons('check')).toHaveLength(0);
  });

  it('tocar la fila avisa el valor contrario', async () => {
    const onChange = jest.fn();
    const { rerender } = await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: TERMS }));
    expect(onChange).toHaveBeenLastCalledWith(true);

    await rerender(<Checkbox label={TERMS} checked onChange={onChange} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: TERMS }));
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('marcada: estado accesible, caja `inverse` con el check `onInverse`', async () => {
    await renderWithTheme(<Checkbox label={TERMS} checked onChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: TERMS })).toBeChecked();
    expect(styleOf(screen.getByTestId('checkbox-box')).backgroundColor).toBe(lightPalette.inverse);
    expect(icon('check')).toMatchObject({ size: 15, color: lightPalette.onInverse });
  });

  it('el texto visible puede llevar enlaces; el nombre accesible es la etiqueta', async () => {
    await renderWithTheme(
      <Checkbox label={TERMS} checked={false} onChange={() => {}}>
        Acepto los <Text accessibilityRole="link">términos y condiciones</Text>.
      </Checkbox>,
    );
    expect(screen.getByRole('checkbox', { name: TERMS })).toBeOnTheScreen();
    const text = styleOf(screen.getByText(/Acepto los/));
    expect(text).toMatchObject({ fontSize: 13, lineHeight: 19, fontFamily: 'Manrope_500Medium', color: lightPalette.body });
  });

  it('texto 14/500/21 en la tarjeta del consentimiento (`textSize="regular"`)', async () => {
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={() => {}} textSize="regular" />);
    expect(styleOf(screen.getByText(TERMS))).toMatchObject({ fontSize: 14, lineHeight: 21, fontFamily: 'Manrope_500Medium' });
    // La primera línea (21) sigue centrada con la caja (22).
    expect(styleOf(screen.getByText(TERMS)).marginTop).toBe(0.5);
  });

  it('con error el borde pasa a `danger`', async () => {
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={() => {}} error />);
    expect(styleOf(screen.getByTestId('checkbox-box')).borderColor).toBe(lightPalette.danger);
  });

  it('la caja de 22 llega a 44 de alto táctil', async () => {
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={() => {}} />);
    expect(screen.getByRole('checkbox', { name: TERMS }).props.hitSlop).toEqual({ top: 11, bottom: 11 });
  });

  it('deshabilitada: estado accesible, no cambia y se atenúa', async () => {
    const onChange = jest.fn();
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={onChange} disabled />);
    const checkbox = screen.getByRole('checkbox', { name: TERMS });
    expect(checkbox).toBeDisabled();
    expect(styleOf(checkbox).opacity).toBe(0.5);
    await fireEvent.press(checkbox);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('en %s: colores de la paleta y borde visible (≥ 3:1)', async (_name, mode, p) => {
    await renderWithTheme(<Checkbox label={TERMS} checked={false} onChange={() => {}} />, { mode });
    const box = styleOf(screen.getByTestId('checkbox-box'));
    expect(box.borderColor).toBe(p.checkboxBorder);
    expect(box.backgroundColor).toBe(p.surface);
    expect(contrastRatio(p.checkboxBorder, p.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(p.onInverse, p.inverse)).toBeGreaterThanOrEqual(3);
  });
});
