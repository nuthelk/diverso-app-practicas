import { fireEvent, screen, within } from '@testing-library/react-native';
import { Image } from 'expo-image';
import { Linking, StyleSheet } from 'react-native';

import { AccountDeletionBlockers, DiversoError, LEGAL_VERSION, Profile, StateError, UserRole } from '@/core';
import { AppUpdateProvider } from '@/features/app-update/view-models/AppUpdateProvider';
import { forgetLoginNotice, loginNotice } from '@/features/auth/model/login-notice';
import { hideSnackbar } from '@/features/shared/components/snackbar';
import { ProfileView } from '@/features/profile/views/ProfileView';
import { darkPalette, lightPalette, SnackbarDurations } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { FakeBookingRepository } from '../../../support/fake-booking-repository';
import { fakeFileSystem, resetFakeFileSystem } from '../../../support/fake-file-system';
import { deniedPermission, launchImageLibraryAsync, pickedResult, requestCameraPermissionsAsync, resetFakeImagePicker } from '../../../support/fake-image-picker';
import { FakeProfileRepository, photoCacheKey, signedPhotoUrl, testProfile } from '../../../support/fake-profile-repository';
import { createGate } from '../../../support/gate';
import { rawText } from '../../../support/raw-text';
import { advanceTime, animatedTransform } from '../../../support/reanimated';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));
jest.mock('expo-image-picker', () => require('../../../support/fake-image-picker'));
jest.mock('expo-file-system', () => require('../../../support/fake-file-system'));

/**
 * «Perfil» (`FinalPerfil`, T18): la tarjeta con el avatar, el nombre y «Viajero desde…», el aviso
 * «Completa tus datos», «Información básica», «Apariencia», «Confianza», «Documentos legales» y
 * «Cerrar sesión»; la hoja «Editar perfil» con la foto. Sin red ni Supabase: `FakeAuth` (lo básico),
 * `FakeProfileRepository` (el perfil de viajero) y los dobles de la cámara/galería y del archivo.
 * El diseño contra el mockup va en `profile-design.test`.
 */

let auth: FakeAuth;
let profiles: FakeProfileRepository;
let bookings: FakeBookingRepository;

async function renderProfile({
  mode = 'system',
  supportWhatsApp = null,
}: { mode?: 'system' | 'light' | 'dark'; supportWhatsApp?: string | null } = {}) {
  await setWindowSize(800, 1600);
  // El tema arranca en «Sistema», como la app (no se persiste).
  await renderScreen(
    <AppUpdateProvider>
      <ProfileView />
    </AppUpdateProvider>,
    { dependencies: testDependencies({ auth, profiles, bookings, supportWhatsApp }), mode },
  );
  await settleScreen();
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const hidden = { includeHiddenElements: true };

const tap = async (text: string) => {
  await fireEvent.press(screen.getByText(text));
  await settleScreen();
};

beforeEach(() => {
  resetFakeRouter();
  resetFakeImagePicker();
  resetFakeFileSystem();
  auth = new FakeAuth();
  auth.profile = testProfile({ name: 'Ana', phone: '3104567890', createdAt: new Date('2026-12-01T03:30:00Z') });
  profiles = new FakeProfileRepository();
  bookings = new FakeBookingRepository();
});
afterEach(async () => {
  hideSnackbar();
  forgetLoginNotice();
  jest.restoreAllMocks();
  await restoreWindowSize();
});

describe('lo que se muestra', () => {
  test('el título, el nombre con su inicial y «Viajero desde» con el mes de Bogotá (1 dic 03:30 UTC = noviembre)', async () => {
    await renderProfile();

    expect(screen.getByRole('header', { name: 'Perfil' })).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-card')).getByText('Ana')).toBeOnTheScreen();
    expect(screen.getByText('A', hidden)).toBeTruthy();
    expect(screen.getByText('Viajero desde noviembre de 2026')).toBeOnTheScreen();
    expect(screen.queryByText('No pudimos cargar tu perfil.')).toBeNull();
  });

  test('«Información básica»: nombre, correo de la sesión y teléfono «+57 310 456 7890»', async () => {
    await renderProfile();
    const info = screen.getByTestId('basic-info');
    expect(within(info).getByLabelText('Nombre: Ana')).toBeOnTheScreen();
    expect(within(info).getByLabelText('Correo: ana@correo.test')).toBeOnTheScreen();
    expect(within(info).getByLabelText('Teléfono: +57 310 456 7890')).toBeOnTheScreen();
    expect(within(info).getByText('+57 310 456 7890')).toBeOnTheScreen();
  });

  test('sin teléfono dice «Sin agregar»; sin fecha de alta no hay «Viajero desde»', async () => {
    auth.profile = new Profile({ id: 'u', role: UserRole.traveler, name: 'Ana' });
    await renderProfile();
    expect(within(screen.getByTestId('basic-info')).getByLabelText('Teléfono: Sin agregar')).toBeOnTheScreen();
    expect(screen.queryByText(/Viajero desde/)).toBeNull();
  });

  test('si el perfil no carga avisa con «Reintentar» y al reintentar muestra el nombre', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    auth.profileFailure = new Error('sin red');
    profiles.failure = new Error('sin red');
    await renderProfile();

    expect(within(screen.getByTestId('profile-card')).getByText('Viajero')).toBeOnTheScreen();
    expect(screen.getByText('V', hidden)).toBeTruthy();
    expect(within(screen.getByTestId('basic-info')).getByLabelText('Correo: ana@correo.test')).toBeOnTheScreen();
    expect(flat(screen.getByText('No pudimos cargar tu perfil.')).color).toBe(lightPalette.danger);
    // Sin perfil no hay qué editar.
    expect(screen.getByRole('button', { name: 'Editar perfil' })).toBeDisabled();

    auth.profileFailure = null;
    profiles.failure = null;
    await tap('Reintentar');

    expect(within(screen.getByTestId('profile-card')).getByText('Ana')).toBeOnTheScreen();
    expect(screen.queryByText('No pudimos cargar tu perfil.')).toBeNull();
  });

  test('secciones: información básica, apariencia, confianza y documentos legales con la versión vigente', async () => {
    await renderProfile();

    for (const title of ['Información básica', 'Apariencia', 'Confianza', 'Documentos legales']) {
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
    }
    expect(screen.getByText('Compra protegida')).toBeOnTheScreen();
    expect(screen.getByText('Tus datos')).toBeOnTheScreen();
    expect(screen.getByText(/Ley 1581 de 2012 \(Habeas Data\)/)).toBeOnTheScreen();
    expect(screen.getAllByText(`Versión ${LEGAL_VERSION}`)).toHaveLength(2);
  });

  test('«Compra protegida» promete el 100 % si la agencia cancela la salida (T5), además de la verificación', async () => {
    await renderProfile();

    expect(
      screen.getByText(
        'Solo mostramos agencias con RNT vigente y matrícula mercantil verificadas por el equipo Diverso. ' +
          'Si una agencia cambia sus datos o se le vence el RNT, sus planes se ocultan hasta revalidarla. ' +
          'Si la agencia cancela la salida, te devolvemos el 100 % de lo que pagaste.',
      ),
    ).toBeOnTheScreen();
  });

  test('los documentos legales se abren encima del perfil', async () => {
    await renderProfile();

    await fireEvent.press(screen.getByRole('button', { name: `Política de tratamiento de datos, versión ${LEGAL_VERSION}` }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/legal/privacidad');

    await fireEvent.press(screen.getByRole('button', { name: `Términos y condiciones, versión ${LEGAL_VERSION}` }));
    expect(fakeRouter.push).toHaveBeenLastCalledWith('/legal/terminos-viajeros');
  });

  test('`foto_path` apunta a una foto que ya no está (eliminación a medias, L8): la inicial, sin aviso de error', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/avatar' });
    profiles.photoUrlFailure = new Error('Object not found');
    await renderProfile();

    expect(profiles.signedPaths).toEqual(['viajero-1/avatar']);
    expect(screen.queryByTestId('profile-avatar-photo')).toBeNull();
    expect(within(screen.getByTestId('profile-avatar', hidden)).getByText('A', hidden)).toBeTruthy();
    expect(screen.queryByText('No pudimos cargar tu perfil.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Editar perfil' })).toBeEnabled();
  });

  test('en pantallas anchas el contenido va en una columna centrada de 720 como máximo', async () => {
    await renderProfile();
    await setWindowSize(1280, 900);

    const column = flat(screen.getByTestId('profile-column'));
    expect(column.maxWidth).toBe(720);
    expect(column.alignSelf).toBe('center');
    expect(column.width).toBe('100%');
  });
});

describe('versión de la app', () => {
  test('es lo último de la pantalla, debajo de «Eliminar cuenta»', async () => {
    await renderProfile();
    const column = screen.getByTestId('profile-column');
    const last = column.children.at(-1) as { props: { testID?: string } };
    expect(last.props.testID).toBe('section-app-version');
    expect(within(screen.getByTestId('section-app-version')).getByLabelText(/^Versión instalada: /)).toBeOnTheScreen();
  });
});

describe('aviso «Completa tus datos»', () => {
  test('sin los datos del paso 2 aparece y lleva a «Completa tus datos» con vuelta a Perfil', async () => {
    profiles.profile = testProfile({ withDetails: false });
    await renderProfile();

    await fireEvent.press(screen.getByRole('button', { name: 'Completa tus datos' }));
    expect(fakeRouter.push).toHaveBeenCalledWith('/registro/datos?desde=%2Fperfil');
  });

  test('con los datos no aparece', async () => {
    await renderProfile();
    expect(screen.queryByTestId('traveler-details-notice')).toBeNull();
  });

  test('si el perfil de viajero no se puede leer (base sin 0019) tampoco: no sabemos si faltan, y la pantalla se ve igual', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    auth.profile = testProfile({ withDetails: false, name: 'Ana' });
    profiles.failure = new StateError('column profiles.fecha_nacimiento does not exist');
    await renderProfile();

    expect(screen.queryByTestId('traveler-details-notice')).toBeNull();
    expect(within(screen.getByTestId('profile-card')).getByText('Ana')).toBeOnTheScreen();
    expect(screen.queryByText('No pudimos cargar tu perfil.')).toBeNull();
    expect(screen.queryByTestId('profile-avatar-photo')).toBeNull();
  });
});

describe('apariencia', () => {
  test('arranca en «Sistema» y elegir «Oscuro» o «Claro» cambia el tema', async () => {
    await renderProfile();
    const segment = (name: string) => screen.getByRole('radio', { name });
    const title = () => screen.getByRole('header', { name: 'Perfil' });

    expect(segment('Sistema')).toBeChecked();
    expect(screen.getByTestId('appearance-picker').props).toMatchObject({ accessibilityRole: 'radiogroup', accessibilityLabel: 'Apariencia' });

    await fireEvent.press(segment('Oscuro'));
    await settleScreen();
    expect(segment('Oscuro')).toBeChecked();
    expect(segment('Sistema')).not.toBeChecked();
    expect(flat(title()).color).toBe(darkPalette.ink);

    await fireEvent.press(segment('Claro'));
    await settleScreen();
    expect(segment('Claro')).toBeChecked();
    expect(flat(title()).color).toBe(lightPalette.ink);
  });
});

describe('ayuda por WhatsApp (T4)', () => {
  /** Número de prueba; el de verdad es `SUPPORT_WHATSAPP` (OK-2). */
  const NUMBER = '573001234567';
  const HELP_ROW = 'Escríbenos por WhatsApp, te responde una persona del equipo Diverso';
  const headers = () => screen.getAllByRole('header').map((h) => rawText(h as never));

  test('con número: la sección «Ayuda» va antes de «Documentos legales», con su fila', async () => {
    await renderProfile({ supportWhatsApp: NUMBER });

    expect(headers().slice(-4)).toEqual(['Confianza', 'Ayuda', 'Documentos legales', 'Versión de la app']);
    const row = screen.getByRole('button', { name: HELP_ROW });
    expect(row.props.accessibilityHint).toBe('Abre WhatsApp');
    expect(within(row).getByText('Escríbenos por WhatsApp', hidden)).toBeTruthy();
    expect(within(row).getByText('Te responde una persona del equipo Diverso', hidden)).toBeTruthy();
  });

  test.each([
    ['sin número (OK-2 pendiente)', null],
    ['con un número sin indicativo', '3001234567'],
  ])('%s no hay sección ni botón: nada que no lleve a ningún lado', async (_name, supportWhatsApp) => {
    await renderProfile({ supportWhatsApp });

    expect(screen.queryByRole('header', { name: 'Ayuda' })).toBeNull();
    expect(screen.queryByText('Escríbenos por WhatsApp')).toBeNull();
    expect(headers().slice(-3)).toEqual(['Confianza', 'Documentos legales', 'Versión de la app']);
  });

  test('tocarla abre wa.me con el mensaje general escrito', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderProfile({ supportWhatsApp: NUMBER });

    await fireEvent.press(screen.getByRole('button', { name: HELP_ROW }));
    await settleScreen();

    expect(openURL).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('https://wa.me/573001234567?text=Hola%2C%20Diverso.%20Necesito%20ayuda%20con%20la%20app.');
    expect(screen.queryByTestId('snackbar')).toBeNull();
  });

  test('si WhatsApp no abre, avisa con el número sobre la barra flotante (sin romperse)', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No Activity found to handle Intent'));
    await renderProfile({ supportWhatsApp: NUMBER });

    await fireEvent.press(screen.getByRole('button', { name: HELP_ROW }));
    await settleScreen();

    expect(screen.getByText('No pudimos abrir WhatsApp. Escríbenos al +57 300 123 4567.')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('snackbar-layer')).bottom).toBe(112);
    expect(screen.getByTestId('screen-ProfileView')).toBeOnTheScreen();
  });
});

describe('cerrar sesión', () => {
  test('«Cerrar sesión» cierra la sesión', async () => {
    await renderProfile();
    await tap('Cerrar sesión');
    expect(await auth.currentUserId()).toBeNull();
  });

  test('si cerrar la sesión falla lo dice en un aviso, sobre la barra flotante (112)', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    auth.signOutFailure = new Error('sin red');
    await renderProfile();

    await tap('Cerrar sesión');

    expect(screen.getByText('No pudimos cerrar la sesión. Intenta de nuevo.')).toBeOnTheScreen();
    expect(flat(screen.getByTestId('snackbar-layer')).bottom).toBe(112);
    expect(await auth.currentUserId()).toBe('viajero-1');
  });

  test('se deshabilita con un indicador mientras cierra: dos toques, una sola llamada', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    const signOutGate = createGate();
    const signOut = jest.spyOn(auth, 'signOut').mockImplementation(() => signOutGate.promise);
    await renderProfile();
    const button = () => screen.getByRole('button', { name: 'Cerrar sesión' });

    await fireEvent.press(button());
    await fireEvent.press(button());
    await settleScreen();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(button()).toBeDisabled();
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    expect(screen.queryByText('No pudimos cerrar la sesión. Intenta de nuevo.')).toBeNull();

    signOutGate.reject(new Error('sin red'));
    await settleScreen();

    expect(button()).toBeEnabled();
    expect(screen.queryByTestId('button-spinner')).toBeNull();
    expect(screen.getByText('No pudimos cerrar la sesión. Intenta de nuevo.')).toBeOnTheScreen();
  });
});

describe('«Editar perfil»', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  async function openSheet(button: string = 'Editar perfil') {
    await fireEvent.press(screen.getByRole('button', { name: button }));
    await advanceTime(600);
  }
  const sheet = () => screen.queryByTestId('edit-profile-sheet');
  const card = () => screen.getByTestId('profile-card');

  test('«Editar perfil» y el botón de la cámara abren la hoja con el borrador', async () => {
    await renderProfile();
    await openSheet();
    expect(screen.getByLabelText('Nombre').props.value).toBe('Ana');
    expect(screen.getByLabelText('Teléfono').props.value).toBe('310 456 7890');
    expect(screen.getByLabelText(/^Correo: ana@correo\.test\./)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    await advanceTime(600);
    expect(sheet()).toBeNull();

    await openSheet('Cambiar foto de perfil');
    expect(sheet()).not.toBeNull();
  });

  test('guardar: cierra la hoja, el perfil cambia, el avatar hace pop y avisa «Perfil actualizado.» (3,2 s)', async () => {
    await renderProfile();
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Beatriz');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(16);

    expect(animatedTransform(screen.getByTestId('profile-avatar', hidden), 'scale')).toBeLessThan(1);
    await advanceTime(600);

    expect(sheet()).toBeNull();
    expect(within(card()).getByText('Beatriz')).toBeOnTheScreen();
    expect(within(screen.getByTestId('basic-info')).getByLabelText('Nombre: Beatriz')).toBeOnTheScreen();
    expect(profiles.savedBasics).toEqual([{ name: 'Beatriz', phone: '3104567890' }]);
    expect(screen.getByText('Perfil actualizado.')).toBeOnTheScreen();

    await advanceTime(SnackbarDurations.short - 700);
    expect(screen.getByText('Perfil actualizado.')).toBeOnTheScreen();
    await advanceTime(200);
    expect(screen.queryByText('Perfil actualizado.')).toBeNull();
  });

  test('sin cambios: cierra sin escribir ni avisar', async () => {
    await renderProfile();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);
    expect(sheet()).toBeNull();
    expect(profiles.savedBasics).toEqual([]);
    expect(screen.queryByText('Perfil actualizado.')).toBeNull();
  });

  test('si guardar falla: aviso amable en la hoja y nada cambia', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.saveFailure = new StateError('sin conexión');
    await renderProfile();
    await openSheet();
    await fireEvent.changeText(screen.getByLabelText('Nombre'), 'Beatriz');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);

    expect(sheet()).not.toBeNull();
    expect(within(screen.getByRole('alert')).getByText('No pudimos guardar los cambios. Revisa tu conexión e intenta de nuevo.')).toBeOnTheScreen();
    expect(within(card()).getByText('Ana')).toBeOnTheScreen();
    expect(screen.queryByText('Perfil actualizado.')).toBeNull();
  });

  test('foto de la galería: se ve en la hoja, al guardar se sube con los bytes del archivo y el avatar muestra la nueva', async () => {
    launchImageLibraryAsync.mockResolvedValueOnce(pickedResult({ uri: 'file:///cache/ImagePicker/nueva.jpg' }));
    await renderProfile();
    await openSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar foto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir de la galería' }));
    await advanceTime(600);
    expect(screen.getByTestId('edit-profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: 'file:///cache/ImagePicker/nueva.jpg' }),
    ]);
    expect(screen.queryByTestId('profile-avatar-photo')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);

    expect(fakeFileSystem.reads).toEqual(['file:///cache/ImagePicker/nueva.jpg']);
    expect(profiles.uploads).toEqual(['image/jpeg']);
    expect(profiles.uploadedBytes).toEqual([fakeFileSystem.bytes]);
    expect(screen.getByTestId('profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: signedPhotoUrl('viajero-1/avatar'), cacheKey: photoCacheKey('viajero-1/avatar', 2) }),
    ]);
    expect(screen.getByText('Perfil actualizado.')).toBeOnTheScreen();
  });

  test('pisar el avatar: la misma ruta, pero `expo-image` recibe otra clave de caché (no muestra la foto vieja)', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/avatar' });
    launchImageLibraryAsync.mockResolvedValueOnce(pickedResult({ uri: 'file:///cache/ImagePicker/otra.jpg' }));
    await renderProfile();
    expect(screen.getByTestId('profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: signedPhotoUrl('viajero-1/avatar'), cacheKey: photoCacheKey('viajero-1/avatar', 1) }),
    ]);
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar foto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir de la galería' }));
    await advanceTime(600);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);

    expect(profiles.profile.photoPath).toBe('viajero-1/avatar');
    expect(screen.getByTestId('profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: signedPhotoUrl('viajero-1/avatar'), cacheKey: photoCacheKey('viajero-1/avatar', 2) }),
    ]);
  });

  test('si la subida falla, la foto anterior se queda y la hoja lo dice', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    profiles.photoFailure = new Error('sin red');
    launchImageLibraryAsync.mockResolvedValueOnce(pickedResult());
    await renderProfile();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar foto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Elegir de la galería' }));
    await advanceTime(600);
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);

    expect(within(screen.getByRole('alert')).getByText('No pudimos subir la foto. Tu foto anterior sigue igual.')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-avatar-photo').props.source).toEqual([
      expect.objectContaining({ uri: signedPhotoUrl('viajero-1/7.jpg') }),
    ]);
  });

  test('con el permiso de cámara negado: el mensaje en la hoja y la cámara no se abre', async () => {
    requestCameraPermissionsAsync.mockResolvedValueOnce(deniedPermission);
    await renderProfile();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Cambiar foto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tomar foto' }));
    await advanceTime(16);

    expect(
      within(screen.getByRole('alert')).getByText('Para tomar la foto, permite el acceso a la cámara en los ajustes del teléfono.'),
    ).toBeOnTheScreen();
  });

  test('«Quitar foto» y guardar: el avatar vuelve a la inicial', async () => {
    profiles.profile = testProfile({ photoPath: 'viajero-1/7.jpg' });
    await renderProfile();
    expect(screen.getByTestId('profile-avatar-photo')).toBeOnTheScreen();
    await openSheet();
    await fireEvent.press(screen.getByRole('button', { name: 'Quitar foto' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar cambios' }));
    await advanceTime(600);

    expect(profiles.photoRemovals).toBe(1);
    expect(screen.queryByTestId('profile-avatar-photo')).toBeNull();
    expect(screen.getByText('A', hidden)).toBeTruthy();
  });
});

describe('«Eliminar cuenta» (T8)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** Número de prueba; el de verdad es `SUPPORT_WHATSAPP` (OK-2). */
  const NUMBER = '573001234567';
  const sheet = () => screen.queryByTestId('delete-account-sheet');
  const deleteButton = () => screen.getByRole('button', { name: 'Eliminar mi cuenta' });
  const blockedBy = (activeBookings: string[]) =>
    new AccountDeletionBlockers({ deletable: false, role: UserRole.traveler, activeBookings, refundsInProgress: [] });

  async function openDeletion() {
    await fireEvent.press(screen.getByRole('button', { name: 'Eliminar cuenta' }));
    await settleScreen();
    await advanceTime(600);
  }

  async function typeAndConfirm() {
    await fireEvent.changeText(screen.getByLabelText('Escribe ELIMINAR para confirmar'), 'eliminar');
    await fireEvent.press(deleteButton());
    await settleScreen();
    await advanceTime(16);
  }

  test('un botón de texto discreto, después de «Cerrar sesión», con su pista; la hoja no está abierta', async () => {
    await renderProfile();
    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel as string);
    expect(labels.slice(-2)).toEqual(['Cerrar sesión', 'Eliminar cuenta']);
    expect(screen.getByRole('button', { name: 'Eliminar cuenta' }).props.accessibilityHint).toBe(
      'Abre los pasos para eliminarla. Antes de confirmar, te mostramos qué se borra.',
    );
    expect(sheet()).toBeNull();
    expect(auth.blockersQueries).toBe(0);
  });

  test('abre la hoja: revisa la cuenta y las reservas y dice qué se borra; «Cancelar» la cierra sin eliminar', async () => {
    await renderProfile();
    await openDeletion();

    expect(sheet()).not.toBeNull();
    expect(auth.blockersQueries).toBe(1);
    expect(bookings.listQueries).toBe(1);
    expect(screen.getByText('Tu foto de perfil')).toBeOnTheScreen();
    expect(deleteButton()).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    await advanceTime(600);
    expect(sheet()).toBeNull();
    expect(auth.deleteCalls).toBe(0);
  });

  test('escribir ELIMINAR y confirmar: elimina, vacía la caché de imágenes, deja el aviso del login y cierra la sesión', async () => {
    const disk = jest.spyOn(Image, 'clearDiskCache').mockResolvedValue(true);
    const memory = jest.spyOn(Image, 'clearMemoryCache').mockResolvedValue(true);
    await renderProfile();
    await openDeletion();

    await typeAndConfirm();

    expect(auth.deleteCalls).toBe(1);
    expect(disk).toHaveBeenCalledTimes(1);
    expect(memory).toHaveBeenCalledTimes(1);
    expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');
    expect(auth.signOutCalls).toBe(1);
    expect(await auth.currentUserId()).toBeNull();
  });

  test('bloqueada por una reserva activa: el código, sin el campo ni «Eliminar mi cuenta»', async () => {
    auth.blockers = blockedBy(['DIV-FUT01']);
    await renderProfile();
    await openDeletion();

    expect(screen.getByText(/^Tu reserva DIV-FUT01 sigue activa/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Entendido' }));
    await advanceTime(600);
    expect(sheet()).toBeNull();
  });

  test('con WhatsApp: la ayuda cierra la hoja y abre WhatsApp con el mensaje de eliminar la cuenta', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    auth.blockers = blockedBy(['DIV-FUT01']);
    await renderProfile({ supportWhatsApp: NUMBER });
    await openDeletion();

    await fireEvent.press(screen.getByRole('button', { name: 'Escríbenos por WhatsApp' }));
    await settleScreen();
    await advanceTime(600);

    expect(sheet()).toBeNull();
    expect(openURL).toHaveBeenCalledWith(
      'https://wa.me/573001234567?text=Hola%2C%20Diverso.%20Necesito%20ayuda%20para%20eliminar%20mi%20cuenta.',
    );
  });

  test('si el servidor falla (500): el aviso dentro de la hoja, el botón sigue y la sesión también', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    auth.deleteFailure = new DiversoError('ERROR_INTERNO', 'x', null, 500);
    await renderProfile();
    await openDeletion();

    await typeAndConfirm();

    expect(within(screen.getByRole('alert')).getByText(
      'No pudimos eliminar tu cuenta. El servidor tuvo un problema. Intenta de nuevo en un momento.',
    )).toBeOnTheScreen();
    expect(deleteButton()).toBeEnabled();
    expect(sheet()).not.toBeNull();
    expect(auth.signOutCalls).toBe(0);
    expect(await auth.currentUserId()).toBe('viajero-1');
    expect(loginNotice()).toBeNull();
  });
});
