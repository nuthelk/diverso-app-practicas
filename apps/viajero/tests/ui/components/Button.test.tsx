import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, type ButtonVariant } from '@/ui/components';
import { contrastRatio, darkPalette, lightPalette, linkStyle, type Palette } from '@/ui/theme';

import { advanceTime, animatedTransform } from '../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../support/reduce-motion';
import { icon, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

/** La escala la anima `PressableScale` (Reanimated): se lee del estilo animado. */
const scaleOf = (el: Parameters<typeof animatedTransform>[0]) => animatedTransform(el, 'scale') ?? 1;

afterEach(() => jest.restoreAllMocks());

/** Botones Niebla (S2, mockups `FinalRegistro`, `FinalPerfil`, `FinalReservas`, `FinalCheckout`). */
describe('Button', () => {
  it('primario grande: píldora de 56, `brand` con texto `onBrand` 17/800, y avisa al tocarlo', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button label="Crear cuenta" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Crear cuenta' });
    const s = styleOf(button);
    expect(s.minHeight).toBe(56);
    expect(s.borderRadius).toBe(28);
    expect(s.backgroundColor).toBe(lightPalette.brand);
    const t = styleOf(screen.getByText('Crear cuenta'));
    expect(t.fontSize).toBe(17);
    expect(t.fontFamily).toBe('Manrope_800ExtraBold');
    expect(t.fontWeight).toBeUndefined();
    expect(t.color).toBe(lightPalette.onBrand);

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  describe('presionado (`transform 140ms` del CTA del mockup)', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('pasa a `brandPressed` y la escala baja a .98 en 140 ms; al soltar vuelve', async () => {
      await renderWithTheme(<Button label="Entrar" onPress={() => {}} />);
      const button = screen.getByRole('button', { name: 'Entrar' });

      await fireEvent(button, 'pressIn');
      expect(styleOf(button).backgroundColor).toBe(lightPalette.brandPressed);
      await advanceTime(70);
      expect(scaleOf(button)).toBeGreaterThan(0.98);
      expect(scaleOf(button)).toBeLessThan(1);
      await advanceTime(80);
      expect(scaleOf(button)).toBeCloseTo(0.98, 5);

      await fireEvent(button, 'pressOut');
      expect(styleOf(button).backgroundColor).toBe(lightPalette.brand);
      await advanceTime(150);
      expect(scaleOf(button)).toBeCloseTo(1, 5);
    });

    it('con reduce motion cambia el color pero no escala', async () => {
      enableReduceMotion();
      await renderWithTheme(<Button label="Entrar" onPress={() => {}} />);
      await settleReduceMotion();
      const button = screen.getByRole('button', { name: 'Entrar' });

      await fireEvent(button, 'pressIn');
      await advanceTime(150);
      expect(styleOf(button).backgroundColor).toBe(lightPalette.brandPressed);
      expect(scaleOf(button)).toBe(1);
    });
  });

  const variants: [ButtonVariant, (p: Palette) => { background: string; content: string; border?: string }][] = [
    ['primary', (p) => ({ background: p.brand, content: p.onBrand })],
    ['outline', (p) => ({ background: p.surface, content: p.ink, border: p.outline })],
    ['tonal', (p) => ({ background: p.tonal, content: p.ink })],
    ['dangerOutline', (p) => ({ background: p.surface, content: p.danger, border: p.dangerBorder })],
    // «Sí, cancelar» de la hoja de cancelar (`FinalReservaDetalle`): relleno rojo y texto blanco; en
    // oscuro el rojo es claro y el texto va del color de la superficie (como `onError` de la capa vieja).
    ['danger', (p) => ({ background: p.danger, content: p.surface })],
    ['text', (p) => ({ background: 'transparent', content: p.ink })],
    // «Cerrar sesión» del consentimiento (`FinalConsentimiento`): de texto, pero apagado.
    ['mutedText', (p) => ({ background: 'transparent', content: p.muted })],
    // «Eliminar cuenta» del Perfil (T8): de texto y en rojo, discreto pero destructivo.
    ['dangerText', (p) => ({ background: 'transparent', content: p.danger })],
  ];

  describe.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('colores de la paleta (%s)', (_name, mode, palette) => {
    it.each(variants)('%s', async (variant, colors) => {
      await renderWithTheme(<Button variant={variant} label="Cancelar" onPress={() => {}} />, { mode });
      const expected = colors(palette);
      const s = styleOf(screen.getByRole('button', { name: 'Cancelar' }));
      expect(s.backgroundColor).toBe(expected.background);
      if (expected.border) {
        expect(s.borderWidth).toBe(1.5);
        expect(s.borderColor).toBe(expected.border);
      } else {
        expect(s.borderWidth ?? 0).toBe(0);
      }
      expect(styleOf(screen.getByText('Cancelar')).color).toBe(expected.content);
    });

    it.each(variants)('%s: el texto tiene contraste ≥ 4,5:1 con su fondo', (_variant, colors) => {
      const { background, content } = colors(palette);
      // El de texto va sobre la tarjeta o sobre la página.
      const backgrounds = background === 'transparent' ? [palette.surface, palette.background] : [background];
      for (const bg of backgrounds) expect(contrastRatio(content, bg)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it.each([
    ['medium', 54, 16, 27],
    ['small', 40, 14, 20],
  ] as const)('tamaño %s: alto %d, texto %d/800', async (size, height, fontSize, radius) => {
    await renderWithTheme(<Button size={size} label="Reseñar" onPress={() => {}} />);
    const s = styleOf(screen.getByRole('button', { name: 'Reseñar' }));
    expect(s.minHeight).toBe(height);
    expect(s.borderRadius).toBe(radius);
    const t = styleOf(screen.getByText('Reseñar'));
    expect(t.fontSize).toBe(fontSize);
    expect(t.fontFamily).toBe('Manrope_800ExtraBold');
  });

  it('peligro presionado: se funde a .8 como los demás (solo el CTA cambia de color)', async () => {
    await renderWithTheme(<Button variant="danger" size="medium" label="Sí, cancelar" onPress={() => {}} />);
    const button = screen.getByRole('button', { name: 'Sí, cancelar' });
    await fireEvent(button, 'pressIn');
    expect(styleOf(button)).toMatchObject({ backgroundColor: lightPalette.danger, opacity: 0.8 });
  });

  it('el chico (40) agranda su área táctil a 44', async () => {
    await renderWithTheme(<Button size="small" label="Cancelar" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Cancelar' }).props.hitSlop).toEqual({ top: 2, bottom: 2 });
  });

  it('de texto: alto 46 y 15/700, con el aspecto de un enlace (tinta y subrayado)', async () => {
    await renderWithTheme(<Button variant="text" label="Ya tengo cuenta — entrar" onPress={() => {}} />);
    expect(styleOf(screen.getByRole('button', { name: 'Ya tengo cuenta — entrar' })).minHeight).toBe(46);
    const t = styleOf(screen.getByText('Ya tengo cuenta — entrar'));
    expect(t.fontSize).toBe(15);
    expect(t.fontFamily).toBe('Manrope_700Bold');
    expect(t).toMatchObject(linkStyle(lightPalette));
  });

  it.each(['primary', 'outline', 'tonal', 'mutedText', 'dangerText'] as const)('%s no lleva subrayado', async (variant) => {
    await renderWithTheme(<Button variant={variant} label="Cancelar" onPress={() => {}} />);
    expect(styleOf(screen.getByText('Cancelar')).textDecorationLine).toBeUndefined();
  });

  it('con ícono: el ícono va en el color del contenido', async () => {
    await renderWithTheme(<Button icon="lock" label="Pagar con Wompi" onPress={() => {}} />);
    expect(icon('lock').color).toBe(lightPalette.onBrand);
    expect(icon('lock').size).toBe(18);
  });

  it('deshabilitado: estado accesible, no avisa y se atenúa', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button label="Guardar" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Guardar' });
    expect(button).toBeDisabled();
    expect(styleOf(button).opacity).toBe(0.5);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('cargando: muestra el progreso, queda ocupado y no avisa; conserva la etiqueta accesible', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<Button label="Entrar" onPress={onPress} loading />);
    const button = screen.getByRole('button', { name: 'Entrar' });
    expect(button).toBeBusy();
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    // El texto queda invisible pero ocupa su lugar: el botón no cambia de ancho.
    expect(styleOf(screen.getByText('Entrar')).opacity).toBe(0);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});
