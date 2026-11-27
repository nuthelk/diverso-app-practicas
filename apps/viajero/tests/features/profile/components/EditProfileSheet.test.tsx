import { fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { EditProfileSheet, type EditProfileSheetProps } from '@/features/profile/components/EditProfileSheet';
import type { ProfileViewModel } from '@/features/profile/view-models/useProfileViewModel';
import { darkPalette, lightPalette, type ThemeMode } from '@/ui/theme';

import { advanceTime } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { icons, renderWithTheme } from '../../../ui/support/render-with-theme';

/**
 * Hoja «Editar perfil» (`FinalPerfil`) sobre `BottomSheet`: avatar 72 con «Cambiar foto» (menú
 * «Tomar foto» / «Elegir de la galería») y «Quitar foto», Nombre y Teléfono contorneados, el correo
 * de solo lectura y «Cancelar» / «Guardar cambios». Solo dibuja: el borrador vive en el view model
 * (sus reglas están en `profile-view-model.test`).
 */

type Draft = ProfileViewModel['edit'];

const baseDraft: Draft = {
  open: true,
  name: 'Ana',
  phone: '310 456 7890',
  phoneError: null,
  saving: false,
  message: null,
  pop: 0,
  initial: 'A',
  hasPhoto: false,
  photoUri: null,
  photoKey: null,
};

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const hidden = { includeHiddenElements: true };

async function renderSheet(draft: Partial<Draft> = {}, { mode = 'light' }: { mode?: ThemeMode } = {}) {
  const handlers = {
    onChangeName: jest.fn(),
    onChangePhone: jest.fn(),
    onPickPhoto: jest.fn(),
    onRemovePhoto: jest.fn(),
    onCancel: jest.fn(),
    onSave: jest.fn(),
  } satisfies Omit<EditProfileSheetProps, 'draft' | 'email'>;
  await renderWithTheme(<EditProfileSheet draft={{ ...baseDraft, ...draft }} email="ana@correo.test" {...handlers} />, { mode });
  await advanceTime(600);
  return handlers;
}

const changePhoto = () => screen.getByRole('button', { name: 'Cambiar foto' });
const menu = () => screen.queryByTestId('photo-source-menu');

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('es una hoja «Editar perfil»; el velo se llama «Cerrar sin guardar» y cancela', async () => {
  const { onCancel } = await renderSheet();
  expect(screen.getByTestId('edit-profile-sheet').props.role).toBe('dialog');
  expect(screen.getByRole('header', { name: 'Editar perfil' })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Cerrar sin guardar', ...hidden }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

describe('foto', () => {
  test('avatar 72 con la inicial, «Cambiar foto» (menta, chico, con la cámara) y «Desde la cámara o tu galería»', async () => {
    await renderSheet();
    expect(flat(screen.getByTestId('edit-profile-avatar', hidden))).toMatchObject({ width: 72, height: 72 });
    expect(flat(changePhoto())).toMatchObject({ minHeight: 40, backgroundColor: lightPalette.mint });
    expect(icons('camera').map((i) => i.size)).toEqual([16]);
    expect(flat(screen.getByText('Desde la cámara o tu galería'))).toMatchObject({ fontSize: 12, color: lightPalette.muted });
    expect(screen.queryByRole('button', { name: 'Quitar foto' })).toBeNull();
  });

  test('con foto: el avatar la muestra y aparece «Quitar foto»', async () => {
    const { onRemovePhoto } = await renderSheet({ hasPhoto: true, photoUri: 'file:///cache/nueva.jpg', photoKey: 'file:///cache/nueva.jpg' });
    expect(screen.getByTestId('edit-profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: 'file:///cache/nueva.jpg' }),
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar foto' }));
    expect(onRemovePhoto).toHaveBeenCalledTimes(1);
  });

  test('«Cambiar foto» abre el menú: «Tomar foto» y «Elegir de la galería»; elegir avisa la fuente y lo cierra', async () => {
    const { onPickPhoto } = await renderSheet();
    expect(menu()).toBeNull();

    await fireEvent.press(changePhoto());
    expect(within(menu()!).getByRole('button', { name: 'Tomar foto' })).toBeOnTheScreen();
    expect(within(menu()!).getByRole('button', { name: 'Elegir de la galería' })).toBeOnTheScreen();
    expect(icons('image').map((i) => [i.size, i.color])).toEqual([[18, lightPalette.brand]]);

    await fireEvent.press(screen.getByRole('button', { name: 'Tomar foto' }));
    expect(onPickPhoto).toHaveBeenCalledWith('camera');
    expect(menu()).toBeNull();

    await fireEvent.press(changePhoto());
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir de la galería' }));
    expect(onPickPhoto).toHaveBeenLastCalledWith('library');
  });

  test('tocar «Cambiar foto» otra vez cierra el menú', async () => {
    await renderSheet();
    await fireEvent.press(changePhoto());
    await fireEvent.press(changePhoto());
    expect(menu()).toBeNull();
  });

  test('el menú flota como el del tipo de documento (radio 20, relleno 6, opciones de 48) y entra con resorte', async () => {
    await renderSheet();
    await fireEvent.press(changePhoto());
    expect(flat(menu()!)).toMatchObject({ borderRadius: 20, padding: 6, backgroundColor: lightPalette.surface });
    expect(flat(screen.getByRole('button', { name: 'Tomar foto' }))).toMatchObject({ minHeight: 48, borderRadius: 14 });
    expect(menu()!.props.entering).toEqual(expect.any(Function));
  });
});

test('con reduce motion el menú aparece sin entrada', async () => {
  enableReduceMotion();
  await renderSheet();
  await settleReduceMotion();
  await fireEvent.press(changePhoto());
  expect(menu()!.props.entering).toBeUndefined();
});

describe('datos', () => {
  test('Nombre y Teléfono contorneados (Teléfono con +57 y el teclado de teléfono); escribir avisa', async () => {
    const { onChangeName, onChangePhone } = await renderSheet();
    const name = screen.getByLabelText('Nombre');
    expect(name.props.value).toBe('Ana');
    expect(flat(screen.getByTestId('edit-profile-name'))).toMatchObject({ borderColor: lightPalette.borderStrong, backgroundColor: 'transparent' });
    const phone = screen.getByLabelText('Teléfono');
    expect(phone.props).toMatchObject({ value: '310 456 7890', keyboardType: 'phone-pad', placeholder: '300 000 0000' });
    expect(screen.getByText('+57', hidden)).toBeTruthy();

    await fireEvent.changeText(name, 'Bea');
    await fireEvent.changeText(phone, '3001234567');
    expect(onChangeName).toHaveBeenCalledWith('Bea');
    expect(onChangePhone).toHaveBeenCalledWith('3001234567');
  });

  test('el aviso del celular va en su campo', async () => {
    await renderSheet({ phoneError: 'Escribe un celular de 10 dígitos que empiece por 3.' });
    expect(screen.getByText('Escribe un celular de 10 dígitos que empiece por 3.')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('edit-profile-phone')).borderColor).toBe(lightPalette.danger);
  });

  test('el correo es de solo lectura: caja `background` con el correo y por qué no se cambia', async () => {
    await renderSheet();
    const email = screen.getByTestId('edit-profile-email');
    expect(flat(email)).toMatchObject({ backgroundColor: lightPalette.background, borderRadius: 18 });
    expect(email.props.accessibilityLabel).toBe(
      'Correo: ana@correo.test. El correo es tu usuario para entrar y no se cambia desde aquí.',
    );
    expect(screen.getByText('ana@correo.test', hidden)).toBeTruthy();
    expect(screen.queryByDisplayValue('ana@correo.test')).toBeNull();
  });
});

describe('acciones', () => {
  test('«Cancelar» contorneado y «Guardar cambios» el CTA, de 54, uno al lado del otro (1 : 1,3)', async () => {
    const { onCancel, onSave } = await renderSheet();
    const cancel = screen.getByRole('button', { name: 'Cancelar' });
    const save = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(flat(cancel)).toMatchObject({ minHeight: 54, flex: 1, borderColor: lightPalette.outline });
    expect(flat(save)).toMatchObject({ minHeight: 54, flex: 1.3, backgroundColor: lightPalette.brand });

    await fireEvent.press(cancel);
    await fireEvent.press(save);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test('mientras guarda: «Guardar cambios» con progreso y «Cancelar» deshabilitado', async () => {
    await renderSheet({ saving: true });
    expect(screen.getByRole('button', { name: 'Guardar cambios' }).props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  });

  test('un aviso (guardar falló, permiso negado) va en una caja de alerta dentro de la hoja', async () => {
    await renderSheet({ message: 'No pudimos subir la foto. Tu foto anterior sigue igual.' });
    const alert = screen.getByRole('alert');
    expect(flat(alert)).toMatchObject({ backgroundColor: lightPalette.dangerContainer });
    expect(within(alert).getByText('No pudimos subir la foto. Tu foto anterior sigue igual.')).toBeOnTheScreen();
  });
});

test('en oscuro: el menú, el correo y los campos con la paleta oscura', async () => {
  await renderSheet({}, { mode: 'dark' });
  expect(flat(screen.getByTestId('edit-profile-email')).backgroundColor).toBe(darkPalette.background);
  expect(flat(screen.getByTestId('edit-profile-name')).borderColor).toBe(darkPalette.borderStrong);
  expect(flat(changePhoto()).backgroundColor).toBe(darkPalette.mint);
  await fireEvent.press(changePhoto());
  expect(flat(menu()!).backgroundColor).toBe(darkPalette.surface);
});
