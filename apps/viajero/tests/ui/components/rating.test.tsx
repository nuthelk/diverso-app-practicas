import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ReviewStars, NewBadge, RatingStars } from '@/ui/components';
import { RATING_NAMES, RatingLabel, ratingLabelEntering, ratingName, RatingPicker } from '@/ui/components/rating/Rating';
import { darkPalette, lightPalette, lightTheme, withAlpha, type ThemeMode } from '@/ui/theme';

import { advanceTime, animatedTransform, getAnimatedStyle } from '../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../support/reduce-motion';
import { icon, icons, renderWithTheme } from '../support/render-with-theme';

const styleOf = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

// Port de widget_test.dart y estrellas_resena_test.dart.
describe('RatingStars', () => {
  it('muestra la estrella y el valor', async () => {
    await renderWithTheme(<RatingStars rating={4.2} showNumber />);
    expect(icons('star_rounded')).toHaveLength(1);
    expect(screen.getByText('4.2')).toBeOnTheScreen();
  });

  it('estrella dorada de size+2 y número de size-1 en w700 onSurface', async () => {
    await renderWithTheme(<RatingStars rating={4} showNumber size={15} />);
    const ic = icon('star_rounded');
    expect(ic.size).toBe(17);
    expect(ic.color).toBe('#E8A33D');
    const s = styleOf(screen.getByText('4.0'));
    expect(s.fontSize).toBe(14);
    expect(s.fontFamily).toBe('Manrope_700Bold');
    expect(s.color).toBe(lightTheme.colorScheme.onSurface);
  });

  it('sin número solo la estrella', async () => {
    await renderWithTheme(<RatingStars rating={4.2} />);
    expect(screen.queryByText('4.2')).toBeNull();
  });
});

describe('ReviewStars', () => {
  it.each([
    [5, 5],
    [4, 4],
    [2, 2],
    [1, 1],
  ])('%i★: %i llenas y el resto vacías, con «N de 5 estrellas»', async (rating, filled) => {
    await renderWithTheme(<ReviewStars rating={rating} />);
    expect(icons('star_rounded')).toHaveLength(filled);
    expect(icons('star_outline_rounded')).toHaveLength(5 - filled);
    expect(screen.getByLabelText(`${rating} de 5 estrellas`)).toBeOnTheScreen();
  });

  it('vacías en outlineVariant, llenas en dorado', async () => {
    await renderWithTheme(<ReviewStars rating={3} />);
    expect(icons('star_rounded')[0].color).toBe('#E8A33D');
    expect(icons('star_outline_rounded')[0].color).toBe(
      lightTheme.colorScheme.outlineVariant,
    );
  });

  it('PRESERVE: el resumen del plan sigue siendo una estrella con el número', async () => {
    await renderWithTheme(<RatingStars rating={4.2} showNumber />);
    expect(icons('star_rounded')).toHaveLength(1);
    expect(screen.getByText('4.2')).toBeOnTheScreen();
  });
});

/** Las estrellas y su etiqueta con el estado de verdad (como la pantalla de la reseña). */
function Rate({ initial }: { initial: number }) {
  const [rating, setRating] = useState(initial);
  return (
    <>
      <RatingPicker value={rating} onChange={setRating} />
      <RatingLabel rating={rating} />
    </>
  );
}

describe('RatingPicker (`FinalResena`)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  async function renderPicker({ value = 5, disabled = false, mode = 'light' }: { value?: number; disabled?: boolean; mode?: ThemeMode } = {}) {
    const onChange = jest.fn();
    await renderWithTheme(<RatingPicker value={value} onChange={onChange} disabled={disabled} />, { mode });
    await advanceTime(400);
    return onChange;
  }

  const star = (n: number) => screen.getByTestId(`rating-star-${n}`);
  const litOpacity = (n: number) => getAnimatedStyle(screen.getByTestId(`rating-star-${n}-lit`, { includeHiddenElements: true })).opacity;
  const scaleOf = (n: number) => animatedTransform(screen.getByTestId(`rating-star-${n}-glyph`, { includeHiddenElements: true }), 'scale') ?? 1;

  it('nombres de cada calificación', () => {
    expect(RATING_NAMES).toEqual(['Muy mala', 'Mala', 'Regular', 'Buena', '¡Excelente!']);
    expect([1, 2, 3, 4, 5].map(ratingName)).toEqual([...RATING_NAMES]);
  });

  it('un `radiogroup` «Calificación» con 5 radios «N de 5: Nombre»; solo la elegida está `checked`', async () => {
    await renderPicker({ value: 4 });

    const group = screen.getByTestId('rating-picker');
    expect(group.props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'Calificación' });
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    RATING_NAMES.forEach((name, i) => {
      const radio = screen.getByRole('radio', { name: `${i + 1} de 5: ${name}` });
      expect(radio.props.accessibilityState).toMatchObject({ checked: i + 1 === 4 });
    });
    expect(screen.getByLabelText('4 de 5: Buena')).toBeChecked();
    expect(screen.getByLabelText('5 de 5: ¡Excelente!')).not.toBeChecked();
  });

  it('tocar una estrella avisa con su número', async () => {
    const onChange = await renderPicker({ value: 5 });
    await fireEvent.press(star(3));
    expect(onChange).toHaveBeenCalledWith(3);
  });

  it('deshabilitado: no avisa y lo anuncia', async () => {
    const onChange = await renderPicker({ value: 2, disabled: true });
    await fireEvent.press(star(4));
    expect(onChange).not.toHaveBeenCalled();
    expect(star(4).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('botones de 56 con la estrella de 42: encendidas en la marca, apagadas en `starOff`', async () => {
    await renderPicker({ value: 3 });

    expect(StyleSheet.flatten(star(1).props.style)).toMatchObject({ width: 56, height: 56, borderRadius: 28 });
    const all = icons('star');
    expect(all).toHaveLength(10);
    expect(all.every((s) => s.size === 42)).toBe(true);
    expect(all.filter((s) => s.color === lightPalette.starOff)).toHaveLength(5);
    expect(all.filter((s) => s.color === lightPalette.brand)).toHaveLength(5);
    expect([1, 2, 3, 4, 5].map(litOpacity)).toEqual([1, 1, 1, 0, 0]);
  });

  it('al subir la calificación, las nuevas se encienden (160 ms) y crecen a 1,08 con el resorte (260 ms)', async () => {
    await renderWithTheme(<Rate initial={2} />);
    await advanceTime(400);
    expect(scaleOf(2)).toBeCloseTo(1.08, 5);
    expect(scaleOf(4)).toBeCloseTo(1, 5);

    await fireEvent.press(star(4));
    await advanceTime(80);
    expect(litOpacity(4)).toBeGreaterThan(0);
    expect(litOpacity(4)).toBeLessThan(1);
    await advanceTime(300);
    expect(litOpacity(4)).toBe(1);
    expect(scaleOf(4)).toBeCloseTo(1.08, 5);
    expect(scaleOf(5)).toBeCloseTo(1, 5);
  });

  it('presionada se achica a .88 y al soltar vuelve', async () => {
    await renderPicker({ value: 5 });
    await fireEvent(star(2), 'pressIn');
    await advanceTime(300);
    expect(scaleOf(2)).toBeCloseTo(0.88, 5);
    await fireEvent(star(2), 'pressOut');
    await advanceTime(300);
    expect(scaleOf(2)).toBeCloseTo(1.08, 5);
  });

  it('con reduce motion no escala (ni al encender ni al presionar)', async () => {
    enableReduceMotion();
    await renderWithTheme(<RatingPicker value={5} onChange={() => {}} />);
    await settleReduceMotion();
    await advanceTime(400);
    expect(scaleOf(5)).toBe(1);
    await fireEvent(star(2), 'pressIn');
    await advanceTime(300);
    expect(scaleOf(2)).toBe(1);
  });

  it('en oscuro: la marca y `starOff` oscuros', async () => {
    await renderPicker({ value: 1, mode: 'dark' });
    const all = icons('star');
    expect(all.filter((s) => s.color === darkPalette.starOff)).toHaveLength(5);
    expect(all.filter((s) => s.color === darkPalette.brand)).toHaveLength(5);
  });
});

describe('RatingLabel', () => {
  const values = { targetOriginX: 0, targetOriginY: 0, targetWidth: 120, targetHeight: 24 } as never;

  it('el nombre de la calificación en 17/800 de la marca', async () => {
    await renderWithTheme(<RatingLabel rating={4} />);
    expect(StyleSheet.flatten(screen.getByText('Buena').props.style)).toMatchObject({
      fontSize: 17,
      fontFamily: 'Manrope_800ExtraBold',
      color: lightPalette.brand,
    });
  });

  it('cada etiqueta nueva entra desde 6 px abajo con un fundido (220 ms `ease-out`)', async () => {
    await renderWithTheme(<Rate initial={5} />);
    expect(screen.getByTestId('rating-label').props.entering).toBe(ratingLabelEntering);
    const animation = ratingLabelEntering(values);
    expect(animation.initialValues).toEqual({ opacity: 0, transform: [{ translateY: 6 }] });
    expect(Object.keys(animation.animations).sort()).toEqual(['opacity', 'transform']);

    await fireEvent.press(screen.getByTestId('rating-star-3'));
    expect(screen.getByText('Regular')).toBeOnTheScreen();
    expect(screen.queryByText('¡Excelente!')).toBeNull();
  });

  it('con reduce motion cambia de una', async () => {
    enableReduceMotion();
    await renderWithTheme(<RatingLabel rating={2} />);
    await settleReduceMotion();
    expect(screen.getByTestId('rating-label').props.entering).toBeUndefined();
  });
});

describe('NewBadge', () => {
  it('dice «Nueva» en primary sobre primary al 10 %', async () => {
    await renderWithTheme(<NewBadge />);
    const text = screen.getByText('Nueva');
    const s = styleOf(text);
    expect(s.color).toBe(lightTheme.colorScheme.primary);
    expect(s.fontSize).toBe(11.5);
    expect(s.fontFamily).toBe('Manrope_700Bold');
    const box = styleOf(screen.getByTestId('new-badge'));
    expect(box.backgroundColor).toBe(withAlpha(lightTheme.colorScheme.primary, 0.1));
    expect(box.paddingHorizontal).toBe(8);
    expect(box.paddingVertical).toBe(2);
  });

  it('texto configurable', async () => {
    await renderWithTheme(<NewBadge text="Nuevo" />);
    expect(screen.getByText('Nuevo')).toBeOnTheScreen();
  });
});
