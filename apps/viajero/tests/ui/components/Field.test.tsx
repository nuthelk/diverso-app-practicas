import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Field } from '@/ui/components';
import { darkPalette, darkShadows, lightPalette, lightShadows, withAlpha } from '@/ui/theme';

import { icon, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

const noop = () => {};

/** La etiqueta y el prefijo se ven pero no se leen aparte: ya son el nombre del campo. */
const hidden = { includeHiddenElements: true };

/** Campo relleno de `FinalRegistro` y `FinalDatos`: etiqueta arriba, valor abajo, anillo de foco. */
describe('Field', () => {
  it('relleno `background` de 60 y radio 18; etiqueta 12/600 `muted` y valor 16/600 `ink`', async () => {
    await renderWithTheme(
      <Field testID="field" label="Número de documento" value="1020304050" onChangeText={noop} />,
    );
    const box = styleOf(screen.getByTestId('field'));
    expect(box.height).toBe(60);
    expect(box.borderRadius).toBe(18);
    expect(box.backgroundColor).toBe(lightPalette.background);
    expect(box.borderWidth).toBe(1.5);
    expect(box.borderColor).toBe('transparent');

    // El lector de pantalla no la lee dos veces: es el nombre del campo.
    expect(screen.queryByText('Número de documento')).toBeNull();
    const label = styleOf(screen.getByText('Número de documento', hidden));
    expect(label).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_600SemiBold', color: lightPalette.muted });

    const input = screen.getByLabelText('Número de documento');
    expect(input.props.value).toBe('1020304050');
    expect(styleOf(input)).toMatchObject({ fontSize: 16, fontFamily: 'Manrope_600SemiBold', color: lightPalette.ink });
    expect(styleOf(input).fontWeight).toBeUndefined();
    expect(input.props.placeholderTextColor).toBe(lightPalette.muted);
  });

  describe('etiqueta flotante', () => {
    it('vacío y sin foco: el placeholder es la etiqueta y no se pintan la etiqueta de arriba ni el prefijo', async () => {
      await renderWithTheme(<Field label="Teléfono celular" prefix="+57" value="" onChangeText={noop} />);
      const input = screen.getByLabelText('Teléfono celular');
      expect(input.props.placeholder).toBe('Teléfono celular');
      expect(input.props.placeholderTextColor).toBe(lightPalette.muted);
      expect(screen.queryByText('Teléfono celular', hidden)).toBeNull();
      expect(screen.queryByText('+57', hidden)).toBeNull();
    });

    it('al enfocar vacío: la etiqueta pasa arriba, aparece el prefijo y el placeholder se va', async () => {
      await renderWithTheme(<Field label="Teléfono celular" prefix="+57" value="" onChangeText={noop} />);
      const input = screen.getByLabelText('Teléfono celular');
      await fireEvent(input, 'focus');
      expect(input.props.placeholder).toBeUndefined();
      expect(styleOf(screen.getByText('Teléfono celular', hidden))).toMatchObject({ fontSize: 12, color: lightPalette.muted });
      expect(screen.getByText('+57', hidden)).toBeTruthy();
    });

    it('con texto y sin foco: la etiqueta sigue arriba y no hay placeholder', async () => {
      await renderWithTheme(<Field label="Correo" value="ana@correo.com" onChangeText={noop} />);
      expect(screen.getByLabelText('Correo').props.placeholder).toBeUndefined();
      expect(screen.getByText('Correo', hidden)).toBeTruthy();
    });

    it('al enfocar y salir sin escribir: vuelve al reposo', async () => {
      await renderWithTheme(<Field label="Correo" prefix="+57" value="" onChangeText={noop} />);
      const input = screen.getByLabelText('Correo');
      await fireEvent(input, 'focus');
      await fireEvent(input, 'blur');
      expect(input.props.placeholder).toBe('Correo');
      expect(screen.queryByText('Correo', hidden)).toBeNull();
      expect(screen.queryByText('+57', hidden)).toBeNull();
    });

    it('reposo y flotante miden lo mismo: la caja no salta', async () => {
      await renderWithTheme(<Field testID="field" label="Correo" value="" onChangeText={noop} />);
      expect(styleOf(screen.getByTestId('field')).height).toBe(60);
      await fireEvent(screen.getByLabelText('Correo'), 'focus');
      expect(styleOf(screen.getByTestId('field')).height).toBe(60);
    });
  });

  it('escribir avisa el texto nuevo', async () => {
    const onChangeText = jest.fn();
    await renderWithTheme(<Field label="Correo" value="" onChangeText={onChangeText} />);
    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.com');
    expect(onChangeText).toHaveBeenCalledWith('ana@correo.com');
  });

  it('con ícono a la izquierda mide 58 (registro y login) y el ícono es de 20 en `muted`', async () => {
    await renderWithTheme(<Field testID="field" icon="mail" label="Correo" value="" onChangeText={noop} />);
    expect(styleOf(screen.getByTestId('field')).height).toBe(58);
    expect(icon('mail')).toMatchObject({ size: 20, color: lightPalette.muted });
  });

  it('enfocado: borde `brand`, halo de 3 px al 16 % y fondo `surface`; al salir vuelve', async () => {
    await renderWithTheme(<Field testID="field" label="Correo" value="" onChangeText={noop} />);
    const input = screen.getByLabelText('Correo');

    await fireEvent(input, 'focus');
    let box = styleOf(screen.getByTestId('field'));
    expect(box.borderColor).toBe(lightPalette.brand);
    expect(box.boxShadow).toBe(lightShadows.focusRing.boxShadow);
    expect(box.backgroundColor).toBe(lightPalette.surface);

    await fireEvent(input, 'blur');
    box = styleOf(screen.getByTestId('field'));
    expect(box.borderColor).toBe('transparent');
    expect(box.boxShadow).toBeUndefined();
    expect(box.backgroundColor).toBe(lightPalette.background);
  });

  it('prefijo «+57» antes del valor, en `muted`', async () => {
    await renderWithTheme(
      <Field label="Teléfono celular" prefix="+57" value="3104567890" onChangeText={noop} keyboardType="phone-pad" />,
    );
    expect(styleOf(screen.getByText('+57', hidden)).color).toBe(lightPalette.muted);
    expect(screen.getByLabelText('Teléfono celular').props.keyboardType).toBe('phone-pad');
  });

  it('con error: borde `danger`, el mensaje debajo y como pista del campo', async () => {
    await renderWithTheme(
      <Field testID="field" label="Correo" value="ana@" onChangeText={noop} error="Escribe un correo válido." />,
    );
    expect(styleOf(screen.getByTestId('field')).borderColor).toBe(lightPalette.danger);
    const message = screen.getByText('Escribe un correo válido.');
    expect(styleOf(message)).toMatchObject({ fontSize: 12, color: lightPalette.danger });
    expect(screen.getByLabelText('Correo').props.accessibilityHint).toBe('Escribe un correo válido.');

    // Con foco el borde sigue en error y el halo es del color del error.
    await fireEvent(screen.getByLabelText('Correo'), 'focus');
    const box = styleOf(screen.getByTestId('field'));
    expect(box.borderColor).toBe(lightPalette.danger);
    expect(box.boxShadow).toBe(`0 0 0 3px ${withAlpha(lightPalette.danger, 0.16)}`);
  });

  it('acción a la derecha: un botón de ícono de 44 con su etiqueta', async () => {
    const onPress = jest.fn();
    await renderWithTheme(
      <Field
        label="Contraseña"
        value="secreta"
        onChangeText={noop}
        secureTextEntry
        action={{ icon: 'eye', accessibilityLabel: 'Mostrar contraseña', onPress }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
  });

  it('deshabilitado: no se puede editar y se atenúa', async () => {
    await renderWithTheme(<Field testID="field" label="Correo" value="ana@correo.com" onChangeText={noop} disabled />);
    expect(screen.getByLabelText('Correo').props.editable).toBe(false);
    expect(styleOf(screen.getByTestId('field')).opacity).toBe(0.5);
  });

  describe('contorneado (`outlined`, la hoja «Editar perfil» de `FinalPerfil`)', () => {
    it('sin relleno y con borde `borderStrong` en reposo; mismo alto, radio y tipografía', async () => {
      await renderWithTheme(<Field testID="field" variant="outlined" label="Nombre" value="Ana" onChangeText={noop} />);
      const box = styleOf(screen.getByTestId('field'));
      expect(box).toMatchObject({
        height: 60,
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: lightPalette.borderStrong,
        backgroundColor: 'transparent',
      });
      expect(styleOf(screen.getByText('Nombre', hidden))).toMatchObject({ fontSize: 12, color: lightPalette.muted });
      expect(styleOf(screen.getByLabelText('Nombre'))).toMatchObject({ fontSize: 16, color: lightPalette.ink });
    });

    it('enfocado: borde `brand` y halo, sin cambiar el fondo; al salir vuelve a `borderStrong`', async () => {
      await renderWithTheme(<Field testID="field" variant="outlined" label="Nombre" value="Ana" onChangeText={noop} />);
      await fireEvent(screen.getByLabelText('Nombre'), 'focus');
      let box = styleOf(screen.getByTestId('field'));
      expect(box).toMatchObject({ borderColor: lightPalette.brand, backgroundColor: 'transparent' });
      expect(box.boxShadow).toBe(lightShadows.focusRing.boxShadow);

      await fireEvent(screen.getByLabelText('Nombre'), 'blur');
      box = styleOf(screen.getByTestId('field'));
      expect(box.borderColor).toBe(lightPalette.borderStrong);
      expect(box.boxShadow).toBeUndefined();
    });

    it('con error el borde es `danger`', async () => {
      await renderWithTheme(
        <Field testID="field" variant="outlined" label="Teléfono" value="12" onChangeText={noop} error="Revisa el celular." />,
      );
      expect(styleOf(screen.getByTestId('field')).borderColor).toBe(lightPalette.danger);
    });

    it('en oscuro, el borde de la paleta oscura', async () => {
      await renderWithTheme(<Field testID="field" variant="outlined" label="Nombre" value="Ana" onChangeText={noop} />, {
        mode: 'dark',
      });
      expect(styleOf(screen.getByTestId('field')).borderColor).toBe(darkPalette.borderStrong);
    });
  });

  it('en oscuro, los colores de la paleta oscura', async () => {
    await renderWithTheme(<Field testID="field" label="Correo" value="ana@correo.com" onChangeText={noop} />, {
      mode: 'dark',
    });
    expect(styleOf(screen.getByTestId('field')).backgroundColor).toBe(darkPalette.background);
    expect(styleOf(screen.getByText('Correo', hidden)).color).toBe(darkPalette.muted);
    expect(styleOf(screen.getByLabelText('Correo')).color).toBe(darkPalette.ink);

    await fireEvent(screen.getByLabelText('Correo'), 'focus');
    const box = styleOf(screen.getByTestId('field'));
    expect(box.borderColor).toBe(darkPalette.brand);
    expect(box.boxShadow).toBe(darkShadows.focusRing.boxShadow);
    expect(box.backgroundColor).toBe(darkPalette.surface);
  });
});
