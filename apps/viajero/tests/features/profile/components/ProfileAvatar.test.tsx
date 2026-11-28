import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { ProfileAvatar } from '@/features/profile/components/ProfileAvatar';
import { darkPalette, lightPalette } from '@/ui/theme';

import { advanceTime, animatedTransform } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Avatar del perfil (`FinalPerfil`): 92 en la tarjeta y 72 en la hoja. La foto (URL firmada, con la
 * ruta como clave de caché) o la inicial blanca 800 sobre la marca; si la foto no carga, la inicial.
 * Al guardar hace pop (.85 → 1 en 420 ms con el resorte de las hojas); con reduce motion, no.
 */

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const hidden = { includeHiddenElements: true };

/** Arnés con estado: «pop» sube el contador como lo hace guardar (el `rerender` pierde el tema). */
function Harness({ initialPop = 0 }: { initialPop?: number }) {
  const [pop, setPop] = useState(initialPop);
  return (
    <>
      <ProfileAvatar testID="avatar" size={92} initial="A" photoUri={null} photoKey={null} pop={pop} />
      <Pressable testID="pop" onPress={() => setPop((n) => n + 1)} />
    </>
  );
}

const scale = () => animatedTransform(screen.getByTestId('avatar', hidden), 'scale') ?? 1;

describe('sin foto', () => {
  test('92: círculo de la marca con la inicial 36/800 en `onBrand`, oculto al lector (el nombre va al lado)', async () => {
    await renderWithTheme(<ProfileAvatar testID="avatar" size={92} initial="A" photoUri={null} photoKey={null} pop={0} />);
    const avatar = screen.getByTestId('avatar', hidden);
    expect(flat(avatar)).toMatchObject({ width: 92, height: 92, borderRadius: 46, overflow: 'hidden', backgroundColor: lightPalette.brand });
    expect(avatar.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(flat(screen.getByText('A', hidden))).toMatchObject({ fontSize: 36, fontFamily: 'Manrope_800ExtraBold', color: lightPalette.onBrand });
  });

  test('72 (la hoja): inicial 28', async () => {
    await renderWithTheme(<ProfileAvatar testID="avatar" size={72} initial="B" photoUri={null} photoKey={null} pop={0} />);
    expect(flat(screen.getByTestId('avatar', hidden))).toMatchObject({ width: 72, height: 72, borderRadius: 36 });
    expect(flat(screen.getByText('B', hidden)).fontSize).toBe(28);
  });

  test('en oscuro: la marca y `onBrand` oscuros', async () => {
    await renderWithTheme(<ProfileAvatar testID="avatar" size={92} initial="A" photoUri={null} photoKey={null} pop={0} />, {
      mode: 'dark',
    });
    expect(flat(screen.getByTestId('avatar', hidden)).backgroundColor).toBe(darkPalette.brand);
    expect(flat(screen.getByText('A', hidden)).color).toBe(darkPalette.onBrand);
  });
});

describe('con foto', () => {
  test('la imagen cubre el círculo, con su clave de caché (ruta + versión), y se anuncia «Foto de perfil»', async () => {
    await renderWithTheme(
      <ProfileAvatar testID="avatar" size={92} initial="A" photoUri="https://firmada.test/u/avatar" photoKey="u/avatar#v1" pop={0} />,
    );
    const photo = screen.getByTestId('avatar-photo');
    expect(photo.props.source).toEqual([expect.objectContaining({ uri: 'https://firmada.test/u/avatar', cacheKey: 'u/avatar#v1' })]);
    expect(photo.props.contentFit).toBe('cover');
    expect(screen.getByRole('image', { name: 'Foto de perfil' })).toBeOnTheScreen();
    expect(screen.queryByText('A', hidden)).toBeNull();
    expect(flat(screen.getByTestId('avatar')).backgroundColor).toBe(lightPalette.mint);
  });

  test('si la foto no carga, la inicial', async () => {
    await renderWithTheme(
      <ProfileAvatar testID="avatar" size={92} initial="A" photoUri="https://firmada.test/u/1.jpg" photoKey="u/1.jpg" pop={0} />,
    );
    await fireEvent(screen.getByTestId('avatar-photo'), 'error', { nativeEvent: { error: 'HTTP 403' } });
    expect(screen.getByText('A', hidden)).toBeTruthy();
    expect(screen.queryByTestId('avatar-photo')).toBeNull();
    expect(screen.queryByRole('image')).toBeNull();
  });
});

describe('pop', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('al montar no hace pop, aunque el contador no sea 0', async () => {
    await renderWithTheme(<Harness initialPop={3} />);
    await advanceTime(16);
    expect(scale()).toBe(1);
  });

  test('cada vez que sube el contador: de .85 a 1 en 420 ms', async () => {
    await renderWithTheme(<Harness />);
    await fireEvent.press(screen.getByTestId('pop'));
    await advanceTime(16);
    expect(scale()).toBeGreaterThanOrEqual(0.85);
    expect(scale()).toBeLessThan(1);
    await advanceTime(500);
    expect(scale()).toBeCloseTo(1, 5);
  });

  test('con reduce motion no escala', async () => {
    enableReduceMotion();
    await renderWithTheme(<Harness />);
    await settleReduceMotion();
    await fireEvent.press(screen.getByTestId('pop'));
    await advanceTime(16);
    expect(scale()).toBe(1);
  });
});
