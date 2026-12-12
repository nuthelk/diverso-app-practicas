import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, BackHandler, DeviceEventEmitter, Platform, StyleSheet } from 'react-native';

import { LOGIN_NOTICE_VISIBLE_MS } from '@/features/auth/components/LoginNotice';
import { forgetLoginNotice, leaveLoginNotice, loginNotice } from '@/features/auth/model/login-notice';
import { LoginView } from '@/features/auth/views/LoginView';
import { darkPalette, lightPalette, Timings } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { testDependencies } from '../../../support/test-dependencies';
import { resetFakeRouter, fakeRouter } from '../../../support/fake-expo-router';
import { advanceTime } from '../../../support/reanimated';
import { setWindowSize, renderScreen, restoreWindowSize } from '../../../support/render-screen';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Pantalla de acceso: «Cuenta demo» solo existe cuando el flag lo permite (en la app,
 * `__DEV__`: las builds de producción no regalan la clave de la cuenta de pruebas), entrar y
 * crear cuenta pasan por el view model. Sin red ni Supabase
 * (+ enlaces legales). El diseño de `FinalLogin` y sus fases: `login-design.test.tsx`.
 */

async function renderLogin({ demoAccount, auth = new FakeAuth() }: { demoAccount?: boolean; auth?: FakeAuth } = {}) {
  await setWindowSize(420, 1000);
  await renderScreen(<LoginView showDemoAccount={demoAccount} />, { dependencies: testDependencies({ auth }) });
  return auth;
}

const typeInto = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const tap = (text: string) => fireEvent.press(screen.getByText(text));

beforeEach(resetFakeRouter);
afterEach(restoreWindowSize);

describe('bug A: «Cuenta demo»', () => {
  test('con el flag apagado (producción) el botón no existe', async () => {
    await renderLogin({ demoAccount: false });

    expect(screen.queryByText('Cuenta demo')).toBeNull();
    expect(screen.getByText('Entrar')).toBeOnTheScreen();
  });

  test('con el flag encendido (desarrollo) rellena el correo y la clave de la cuenta demo', async () => {
    await renderLogin({ demoAccount: true });

    expect(screen.getByText('Cuenta demo')).toBeOnTheScreen();
    await tap('Cuenta demo');

    expect(screen.getByLabelText('Correo').props.value).toBe('viajero@demo.com');
    expect(screen.getByLabelText('Contraseña').props.value).toBe('demo1234');
  });

  test('por defecto sigue a __DEV__', async () => {
    await renderLogin();
    expect(screen.getByText('Cuenta demo')).toBeOnTheScreen();
  });

});

describe('crear cuenta (T17: su propia ruta)', () => {
  test('«Crear cuenta nueva» abre /registro encima del login (sin cambiar esta pantalla)', async () => {
    await renderLogin({ demoAccount: true });

    await tap('Crear cuenta nueva');

    expect(fakeRouter.push.mock.calls).toEqual([['/registro']]);
    expect(screen.getByRole('header', { name: 'Entra para seguir explorando Antioquia.' })).toBeOnTheScreen();
    expect(screen.queryByText('Crea tu cuenta')).toBeNull();
    expect(screen.queryByLabelText('Tu nombre')).toBeNull();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
});

describe('entrar', () => {
  test('entrar con datos válidos llama a signIn con el correo recortado', async () => {
    const auth = await renderLogin({ demoAccount: false });

    await typeInto('Correo', ' ana@correo.test ');
    await typeInto('Contraseña', 'secreto1');
    await tap('Entrar');

    expect(auth.signIns).toEqual([{ email: 'ana@correo.test', password: 'secreto1' }]);
  });

  test('datos inválidos muestran los avisos del formulario y no llaman a nada', async () => {
    const auth = await renderLogin({ demoAccount: false });

    await tap('Entrar');

    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();
    expect(screen.getByText('Mínimo 6 caracteres')).toBeOnTheScreen();
    expect(auth.signIns).toEqual([]);
  });

  test('credenciales rechazadas: se ve el mensaje y el botón vuelve a estar activo', async () => {
    const auth = new FakeAuth();
    auth.signInFailure = new Error('Invalid login credentials');
    await renderLogin({ demoAccount: false, auth });

    await typeInto('Correo', 'ana@correo.test');
    await typeInto('Contraseña', 'secreto1');
    await tap('Entrar');
    await act(async () => {});

    expect(screen.getByText('Correo o contraseña incorrectos, o no hay conexión.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });
});

describe('aviso al llegar (T8: «Eliminar cuenta» lo deja antes de cerrar la sesión)', () => {
  const NOTICE = 'Eliminamos tu cuenta y tus datos personales.';
  const flatStyle = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};

  afterEach(() => {
    forgetLoginNotice();
    jest.restoreAllMocks();
  });

  test('lo muestra al principio de la tarjeta, como alerta, lo anuncia y lo olvida (no vuelve a aparecer)', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    leaveLoginNotice(NOTICE);
    await renderLogin({ demoAccount: false });

    const notice = screen.getByTestId('login-notice');
    expect(within(screen.getByTestId('login-card')).getByTestId('login-notice')).toBe(notice);
    expect(notice.props.accessibilityRole).toBe('alert');
    expect(notice.props.accessibilityLabel).toBe(NOTICE);
    expect(within(notice).getByText(NOTICE, { includeHiddenElements: true })).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(NOTICE);
    expect(loginNotice()).toBeNull();
    // Entrar sigue igual.
    expect(screen.getByText('Entrar')).toBeOnTheScreen();
  });

  test('es temporal: a los pocos segundos se va solo y la tarjeta sigue con «Entrar» (el detalle, en LoginNotice.test)', async () => {
    jest.useFakeTimers();
    try {
      leaveLoginNotice(NOTICE);
      await renderLogin({ demoAccount: false });
      expect(screen.getByTestId('login-notice')).toBeOnTheScreen();

      // El temporizador se dispara en el primer avance; la animación arranca al cerrar ese `act`.
      await advanceTime(LOGIN_NOTICE_VISIBLE_MS);
      await advanceTime(Timings.noticeCollapse.duration + 50);
      expect(screen.queryByTestId('login-notice')).toBeNull();
      expect(screen.getByText('Entrar')).toBeOnTheScreen();
    } finally {
      // Como en `login-design.test.tsx`: el tamaño de ventana (un `act`) se restaura con el reloj falso puesto.
      await restoreWindowSize();
      jest.useRealTimers();
    }
  });

  test('sin aviso no hay caja ni anuncio', async () => {
    // El mock de React Native ya es un `jest.fn`: `spyOn` lo devuelve tal cual, con las llamadas de antes.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    await renderLogin({ demoAccount: false });
    expect(screen.queryByTestId('login-notice')).toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  test.each([
    ['claro', 'light', lightPalette],
    ['oscuro', 'dark', darkPalette],
  ] as const)('en %s: caja `tonal` con el check y el texto en `ink`', async (_name, mode, p) => {
    leaveLoginNotice(NOTICE);
    await setWindowSize(420, 1000);
    await renderScreen(<LoginView showDemoAccount={false} />, { dependencies: testDependencies(), mode });
    const notice = screen.getByTestId('login-notice');
    expect(flatStyle(notice)).toMatchObject({ backgroundColor: p.tonal, borderRadius: 18 });
    expect(flatStyle(within(notice).getByText(NOTICE, { includeHiddenElements: true })).color).toBe(p.ink);
    expect(flatStyle(within(notice).getByTestId('icon-check', { includeHiddenElements: true })).color).toBe(p.ink);
  });
});

describe('textos y enlaces', () => {
  test('entrar lleva la frase como título', async () => {
    await renderLogin({ demoAccount: false });
    expect(screen.queryByText('Bienvenido de vuelta')).toBeNull();
    expect(screen.getByRole('header', { name: 'Entra para seguir explorando Antioquia.' })).toBeOnTheScreen();
  });

  test('el pie abre la política de datos y los términos', async () => {
    await renderLogin({ demoAccount: false });
    await tap('Política de datos');
    await tap('Términos y condiciones');
    expect(fakeRouter.push.mock.calls).toEqual([['/legal/privacidad'], ['/legal/terminos-viajeros']]);
  });

  test('los enlaces legales son enlaces (abren un documento, no hacen una acción)', async () => {
    await renderLogin({ demoAccount: false });
    expect(screen.getByRole('link', { name: 'Política de datos' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Términos y condiciones' })).toBeOnTheScreen();
  });
});

describe('contraseña', () => {
  test('el ojo muestra y oculta la contraseña', async () => {
    await renderLogin({ demoAccount: false });
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
  });
});

describe('avisos de los campos', () => {
  test('antes del primer envío escribir no muestra avisos', async () => {
    await renderLogin({ demoAccount: false });

    await typeInto('Correo', 'ana');
    await typeInto('Contraseña', '12');

    expect(screen.queryByText('Correo inválido')).toBeNull();
    expect(screen.queryByText('Mínimo 6 caracteres')).toBeNull();
  });

  test('tras un envío fallido, corregir un campo quita su aviso (y romperlo lo vuelve a mostrar)', async () => {
    await renderLogin({ demoAccount: false });
    await tap('Entrar');
    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();

    await typeInto('Correo', 'ana@correo.test');

    expect(screen.queryByText('Correo inválido')).toBeNull();
    expect(screen.getByText('Mínimo 6 caracteres')).toBeOnTheScreen();

    await typeInto('Contraseña', 'secreto1');
    expect(screen.queryByText('Mínimo 6 caracteres')).toBeNull();

    await typeInto('Correo', 'ana');
    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();
  });

  test('tras un envío fallido, «Cuenta demo» rellena y quita los avisos', async () => {
    await renderLogin({ demoAccount: true });
    await tap('Entrar');
    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();

    await tap('Cuenta demo');

    expect(screen.queryByText('Correo inválido')).toBeNull();
    expect(screen.queryByText('Mínimo 6 caracteres')).toBeNull();
  });
});

describe('atrás del sistema (Android)', () => {
  // Crear la cuenta ya no es un modo de esta pantalla (es `/registro`): el login no intercepta el atrás.
  type Listener = Parameters<typeof BackHandler.addEventListener>[1];
  let listeners: Listener[] = [];
  let spy: jest.SpyInstance;
  beforeEach(() => {
    listeners = [];
    spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener);
      return { remove: () => void listeners.splice(listeners.indexOf(listener), 1) };
    });
  });
  afterEach(() => spy.mockRestore());

  /** Lo que hace Android: avisa a las escuchas de la más nueva a la más vieja hasta que una lo consume. */
  const pressBack = async () => {
    let consumed = false;
    await act(async () => {
      consumed = [...listeners].reverse().some((e) => (e as () => unknown)() === true);
    });
    return consumed;
  };

  test('no lo intercepta: el sistema hace lo de siempre', async () => {
    await renderLogin({ demoAccount: false });
    expect(await pressBack()).toBe(false);
    expect(listeners).toHaveLength(0);
  });
});

describe('teclado', () => {
  // Expo SDK 58: Android es edge-to-edge y la ventana ya no se achica con el teclado; sin
  // `behavior` el teclado taparía «Entrar» también en Android.
  test.each([
    ['ios', 'keyboardWillShow'],
    ['android', 'keyboardDidShow'],
  ] as const)('en %s el formulario deja sitio al teclado (relleno inferior)', async (os, event) => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
    try {
      await renderLogin({ demoAccount: false });
      const container = screen.getByTestId('login-keyboard');
      await fireEvent(container, 'layout', {
        persist: () => {},
        nativeEvent: { layout: { x: 0, y: 0, width: 420, height: 1000 } },
      });

      await act(async () => {
        DeviceEventEmitter.emit(event, {
          duration: 0,
          easing: 'keyboard',
          endCoordinates: { screenX: 0, screenY: 700, width: 420, height: 300 },
        });
      });

      expect(StyleSheet.flatten(screen.getByTestId('login-keyboard').props.style).paddingBottom).toBe(300);
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original });
    }
  });
});
