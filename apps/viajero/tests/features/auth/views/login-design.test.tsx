import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { FAN_LIFT_START } from '@/features/auth/components/LoginPhotoFan';
import { SessionProvider, useSession } from '@/features/auth/view-models/SessionProvider';
import { LoginView } from '@/features/auth/views/LoginView';
import { darkPalette, lightPalette } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate } from '../../../support/gate';
import { loadLoginFanPhotos } from '../../../support/login-fan';
import { advanceTime, animatedTransform, getAnimatedStyle } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons, testTopInset } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * El login como `FinalLogin` («F · Profundidad»): el abanico de fotos con el colibrí, el título, la
 * tarjeta blanca flotante con los campos, «Entrar», «Crear cuenta nueva» y «Cuenta demo», los
 * enlaces legales y «Apariencia». Y sus fases con la pausa del guard (D-l): «cargando» separa las
 * fotos, «listo» las reúne mientras el formulario baja, y la pausa se suelta cuando el abanico
 * empieza a subir: la pantalla siguiente entra con su fundido mientras el abanico sigue a la vista.
 */

/** Como supabase-js: la sesión nueva se avisa antes de que `signIn` responda. */
class SigningInAuth extends FakeAuth {
  override async signIn(credentials: { email: string; password: string }): Promise<void> {
    this.changeSession('viajero-1');
    this.signIns.push(credentials);
  }
}

function HoldProbe() {
  return <Text testID="hold">{String(useSession().holdAuthScreen)}</Text>;
}

async function renderLogin({
  demoAccount = true,
  auth = new FakeAuth({ userId: null }),
  mode = 'light' as const,
}: { demoAccount?: boolean; auth?: FakeAuth; mode?: 'light' | 'dark' } = {}) {
  await setWindowSize(390, 844);
  await renderScreen(
    <SessionProvider>
      <HoldProbe />
      <LoginView showDemoAccount={demoAccount} />
    </SessionProvider>,
    { dependencies: testDependencies({ auth }), mode },
  );
  // Como en el dispositivo: las fotos del abanico avisan que cargaron (si no, esperaría su tope).
  await loadLoginFanPhotos();
  return auth;
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const card = () => screen.getByTestId('login-card');
const form = () => screen.getByTestId('login-form');
const held = () => screen.getByTestId('hold').props.children;

beforeEach(resetFakeRouter);
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
});

describe('diseño', () => {
  test('el abanico (con el colibrí) arriba, después el título 24/30/800 centrado y la tarjeta', async () => {
    await renderLogin();
    expect(screen.getByTestId('login-fan', { includeHiddenElements: true })).toBeTruthy();
    // Un solo colibrí, el del abanico: sin el panel de marca ni el colibrí que volaba.
    expect(screen.getAllByTestId('diverso-logo', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.queryByTestId('brand-panel')).toBeNull();

    const title = screen.getByRole('header', { name: 'Entra para seguir explorando Antioquia.' });
    expect(flat(title)).toMatchObject({ fontSize: 24, lineHeight: 30, textAlign: 'center', color: lightPalette.ink });
    expect(within(form()).getByRole('header')).toBe(title);
  });

  test('tarjeta blanca flotante: radio 28, relleno 18, 10 entre filas y la sombra `floating`', async () => {
    await renderLogin();
    expect(flat(card())).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderRadius: 28,
      padding: 18,
      gap: 10,
    });
    expect(flat(card()).boxShadow).toContain('0 24px 48px');
    // Las dos columnas del mockup: 16 a cada lado de la tarjeta.
    expect(flat(screen.getByTestId('login-column')).paddingHorizontal).toBe(16);
  });

  test('campos de 58 con el ícono del sobre y del candado; la contraseña con «Mostrar contraseña»', async () => {
    await renderLogin();
    expect(icons('mail')).toHaveLength(1);
    expect(icons('lock')).toHaveLength(1);
    expect(icons('eye')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Correo').props.keyboardType).toBe('email-address');
  });

  test('«Entrar» es el CTA de 56 de la marca', async () => {
    await renderLogin();
    const enter = screen.getByRole('button', { name: 'Entrar' });
    expect(flat(enter)).toMatchObject({ minHeight: 56, backgroundColor: lightPalette.brand });
  });

  test('«Crear cuenta nueva» (texto de la marca) y «Cuenta demo» (contorno suave con el matraz) comparten la fila', async () => {
    await renderLogin();
    const create = screen.getByRole('button', { name: 'Crear cuenta nueva' });
    const demo = screen.getByRole('button', { name: 'Cuenta demo' });
    expect(flat(create).flex).toBe(1);
    expect(flat(demo)).toMatchObject({
      flex: 1,
      minHeight: 46,
      borderRadius: 23,
      borderWidth: 1.5,
      borderColor: lightPalette.borderStrong,
      backgroundColor: lightPalette.surface,
    });
    expect(flat(within(demo).getByText('Cuenta demo'))).toMatchObject({ fontSize: 15, color: lightPalette.ink });
    expect(icons('flask')[0]?.size).toBe(17);
    expect(create.parent?.parent).toBe(demo.parent?.parent);
  });

  test('sin la cuenta demo (producción) «Crear cuenta nueva» queda sola', async () => {
    await renderLogin({ demoAccount: false });
    expect(screen.queryByRole('button', { name: 'Cuenta demo' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Crear cuenta nueva' })).toBeOnTheScreen();
  });

  test('enlaces legales 13/600 en `muted`', async () => {
    await renderLogin();
    for (const name of ['Política de datos', 'Términos y condiciones']) {
      const text = within(screen.getByRole('link', { name })).getByText(name);
      expect(flat(text)).toMatchObject({ fontSize: 13, color: lightPalette.muted });
    }
  });

  test('«Apariencia» arriba a la derecha (5 bajo la zona segura, a 16 del borde)', async () => {
    await renderLogin();
    const slot = screen.getByTestId('login-appearance');
    expect(flat(slot)).toMatchObject({ position: 'absolute', top: testTopInset + 5, right: 16 });
    expect(within(slot).getByRole('button', { name: 'Apariencia: Claro' })).toBeOnTheScreen();
  });

  test('el abanico crece desde el centro de la pantalla, no desde su bloque', async () => {
    await renderLogin();
    const top = testTopInset + 9;
    expect(StyleSheet.flatten(screen.getByTestId('login-content').props.contentContainerStyle).paddingTop).toBe(top);
    expect(flat(screen.getByTestId('login-fan', { includeHiddenElements: true })).transformOrigin).toEqual([
      '50%',
      844 / 2 - top,
      0,
    ]);
  });

  test('un error de acceso va en una caja `dangerContainer` que se anuncia', async () => {
    const auth = new FakeAuth({ userId: null });
    auth.signInFailure = new Error('Invalid login credentials');
    await renderLogin({ auth });
    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.test');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreto1');
    await fireEvent.press(screen.getByText('Entrar'));
    await act(async () => {});

    const alert = screen.getByRole('alert');
    expect(flat(alert).backgroundColor).toBe(lightPalette.dangerContainer);
    expect(within(alert).getByText('Correo o contraseña incorrectos, o no hay conexión.')).toBeOnTheScreen();
  });

  test('en oscuro: fondo y tarjeta de la paleta oscura', async () => {
    await renderLogin({ mode: 'dark' });
    expect(flat(screen.getByTestId('login-screen')).backgroundColor).toBe(darkPalette.background);
    expect(flat(card()).backgroundColor).toBe(darkPalette.surface);
  });

  test('en pantallas anchas la columna se queda en 420, centrada', async () => {
    await renderLogin();
    await setWindowSize(1024, 800);
    expect(flat(screen.getByTestId('login-column'))).toMatchObject({ maxWidth: 420, width: '100%', alignSelf: 'center' });
  });
});

describe('fases y pausa del guard (D-l)', () => {
  async function fillAndEnter() {
    await fireEvent.changeText(screen.getByLabelText('Correo'), 'ana@correo.test');
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreto1');
    await fireEvent.press(screen.getByText('Entrar'));
  }

  test('«cargando»: pausa puesta, el progreso en «Entrar» y las fotos separadas', async () => {
    jest.useFakeTimers();
    const auth = await renderLogin();
    auth.gate = createGate();
    await advanceTime(1200);

    await fillAndEnter();
    await advanceTime(450);

    expect(held()).toBe('true');
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
    const left = screen.getByTestId('login-fan-left', { includeHiddenElements: true });
    expect(animatedTransform(left, 'rotate')).toBe('-12deg');
    auth.gate.resolve();
  });

  test('«listo»: la pausa se suelta cuando el abanico EMPIEZA a subir (260 ms), no al terminar, con el abanico entero', async () => {
    jest.useFakeTimers();
    await renderLogin({ auth: new SigningInAuth({ userId: null }) });
    await advanceTime(1200);

    await fillAndEnter();
    await advanceTime(0);
    expect(held()).toBe('true');
    expect(form().props.pointerEvents).toBe('none');

    await advanceTime(FAN_LIFT_START - 20);
    expect(held()).toBe('true');

    await advanceTime(60);
    expect(held()).toBe('false');
    // Ahí recién arranca la subida: el abanico se ve entero mientras entra Explorar.
    const fan = screen.getByTestId('login-fan', { includeHiddenElements: true });
    expect(getAnimatedStyle(fan).opacity).toBe(1);
    expect(animatedTransform(fan, 'translateY')).toBeGreaterThan(-6);
  });

  test('«listo» con sesión: el formulario baja 60, se apaga y no recibe toques mientras la pantalla se va', async () => {
    jest.useFakeTimers();
    await renderLogin({ auth: new SigningInAuth({ userId: null }) });
    await advanceTime(1200);

    await fillAndEnter();
    await advanceTime(600);

    expect(held()).toBe('false');
    expect(form().props.pointerEvents).toBe('none');
    expect(animatedTransform(form(), 'translateY')).toBe(60);
    expect(getAnimatedStyle(form()).opacity).toBe(0);
  });

  test('«listo» sin sesión (no debería pasar): al soltar la pausa vuelve el formulario', async () => {
    jest.useFakeTimers();
    await renderLogin();
    await advanceTime(1200);

    await fillAndEnter();
    await advanceTime(FAN_LIFT_START + 40);

    expect(held()).toBe('false');
    expect(form().props.pointerEvents).toBe('auto');
  });

  test('un error suelta la pausa y deja el formulario como estaba', async () => {
    jest.useFakeTimers();
    const auth = await renderLogin();
    auth.signInFailure = new Error('Invalid login credentials');

    await fillAndEnter();
    await advanceTime(450);

    expect(held()).toBe('false');
    expect(form().props.pointerEvents).toBe('auto');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  test('con reduce motion la pausa se suelta en cuanto entra, sin esperar animación', async () => {
    jest.useFakeTimers();
    enableReduceMotion();
    await renderLogin();
    await settleReduceMotion();

    await fillAndEnter();
    await advanceTime(0);

    expect(held()).toBe('false');
  });
});
