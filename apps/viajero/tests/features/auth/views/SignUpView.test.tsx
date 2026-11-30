import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { SignUpView } from '@/features/auth/views/SignUpView';
import { darkPalette, lightPalette } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Crea tu cuenta» (`/registro`, `FinalRegistro`, T17): «Volver», el título con el colibrí, la
 * tarjeta flotante con Nombre completo, Correo y Contraseña, las dos casillas de la Ley 1581, «Crear
 * cuenta», «Ya tengo cuenta — entrar» y los enlaces legales. Sale del modo registro que tenía el
 * login (port de sus pruebas de crear cuenta).
 */

let auth: FakeAuth;

async function renderSignUp({ mode = 'light' }: { mode?: 'light' | 'dark' } = {}) {
  await setWindowSize(390, 844);
  await renderScreen(<SignUpView />, { dependencies: testDependencies({ auth }), mode });
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const typeInto = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const tap = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function fillValid() {
  await typeInto('Nombre completo', 'Ana María Restrepo');
  await typeInto('Correo', 'ana@correo.test');
  await typeInto('Contraseña', 'secreto1');
}

beforeEach(() => {
  resetFakeRouter();
  auth = new FakeAuth({ userId: null });
});
afterEach(restoreWindowSize);

describe('diseño', () => {
  test('«Volver» tonal, «Crea tu cuenta» 30/36/800 con su subtítulo y el colibrí de la marca', async () => {
    await renderSignUp();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    const title = screen.getByRole('header', { name: 'Crea tu cuenta' });
    expect(flat(title)).toMatchObject({ fontSize: 30, lineHeight: 36, color: lightPalette.ink });
    expect(flat(screen.getByText('Explora y reserva planes de agencias verificadas.'))).toMatchObject({
      fontSize: 15,
      lineHeight: 22,
      color: lightPalette.muted,
    });
    const logo = screen.getByTestId('diverso-logo', { includeHiddenElements: true });
    expect(flat(logo)).toMatchObject({ width: 52, tintColor: lightPalette.brand });
  });

  test('tarjeta blanca flotante: radio 28, relleno 18 y 10 entre filas', async () => {
    await renderSignUp();
    const card = screen.getByTestId('signup-card');
    expect(flat(card)).toMatchObject({ backgroundColor: lightPalette.surface, borderRadius: 28, padding: 18, gap: 10 });
    expect(flat(card).boxShadow).toContain('0 24px 48px');
  });

  test('campos con ícono: «Nombre completo» (no un nombre de ejemplo), Correo y Contraseña de 6 o más', async () => {
    await renderSignUp();
    expect(screen.getByLabelText('Nombre completo').props).toMatchObject({
      placeholder: 'Nombres y apellidos',
      autoCapitalize: 'words',
      autoComplete: 'name',
    });
    expect(screen.getByLabelText('Correo').props).toMatchObject({ placeholder: 'tu@correo.com', keyboardType: 'email-address' });
    expect(screen.getByLabelText('Contraseña').props).toMatchObject({
      placeholder: 'Mínimo 6 caracteres',
      secureTextEntry: true,
      autoComplete: 'new-password',
    });
    expect(icons('user')).toHaveLength(1);
    expect(icons('mail')).toHaveLength(1);
    expect(icons('lock')).toHaveLength(1);
  });

  test('las dos casillas de la Ley 1581 sin marcar, con sus enlaces', async () => {
    await renderSignUp();
    const boxes = within(screen.getByTestId('signup-card')).getAllByRole('checkbox');
    expect(boxes).toHaveLength(2);
    for (const box of boxes) expect(box.props.accessibilityState).toMatchObject({ checked: false });
    expect(screen.getByText('política de tratamiento de datos')).toBeOnTheScreen();
    expect(screen.getByText('términos y condiciones')).toBeOnTheScreen();
  });

  test('«Crear cuenta» es el CTA de 56 y «Ya tengo cuenta — entrar» el de texto; abajo, los enlaces legales', async () => {
    await renderSignUp();
    expect(flat(screen.getByRole('button', { name: 'Crear cuenta' }))).toMatchObject({
      minHeight: 56,
      backgroundColor: lightPalette.brand,
    });
    expect(screen.getByRole('button', { name: 'Ya tengo cuenta — entrar' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Política de datos' })).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: 'Términos y condiciones' })).toBeOnTheScreen();
  });

  test('en oscuro la tarjeta y el colibrí siguen la paleta', async () => {
    await renderSignUp({ mode: 'dark' });
    expect(flat(screen.getByTestId('signup-card')).backgroundColor).toBe(darkPalette.surface);
    expect(flat(screen.getByTestId('diverso-logo', { includeHiddenElements: true })).tintColor).toBe(darkPalette.brand);
  });
});

describe('crear la cuenta', () => {
  test('sin marcar las casillas no registra y las resalta', async () => {
    await renderSignUp();
    await fillValid();
    await tap('Crear cuenta');
    expect(auth.signUps).toEqual([]);
    expect(screen.getByText('Debes aceptar ambos documentos para crear tu cuenta.')).toBeOnTheScreen();
  });

  test('con las dos casillas registra con autorización expresa (y no navega: lo hace el guard)', async () => {
    await renderSignUp();
    await fillValid();
    for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box);
    await tap('Crear cuenta');
    await act(async () => {});
    expect(auth.signUps).toEqual([
      { name: 'Ana María Restrepo', email: 'ana@correo.test', password: 'secreto1', acceptsDocuments: true },
    ]);
    expect(fakeRouter.push).not.toHaveBeenCalled();
    expect(fakeRouter.replace).not.toHaveBeenCalled();
  });

  test('avisos de los campos: nombre de menos de 2 letras, correo y contraseña de menos de 6', async () => {
    await renderSignUp();
    await typeInto('Nombre completo', ' A ');
    await typeInto('Correo', 'ana');
    await typeInto('Contraseña', '12345');
    await tap('Crear cuenta');
    expect(screen.getByText('Escribe tu nombre')).toBeOnTheScreen();
    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();
    expect(screen.getByText('Mínimo 6 caracteres')).toBeOnTheScreen();
    expect(auth.signUps).toEqual([]);
  });

  test('antes del primer envío no hay avisos; después, corregir un campo quita el suyo', async () => {
    await renderSignUp();
    await typeInto('Correo', 'ana');
    expect(screen.queryByText('Correo inválido')).toBeNull();
    await tap('Crear cuenta');
    expect(screen.getByText('Correo inválido')).toBeOnTheScreen();
    await typeInto('Correo', 'ana@correo.test');
    expect(screen.queryByText('Correo inválido')).toBeNull();
  });

  test('si el servidor lo rechaza se ve el mensaje (una sola parada, `alert`)', async () => {
    auth.signInFailure = new Error('User already registered');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await renderSignUp();
      await fillValid();
      for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box);
      await tap('Crear cuenta');
      await act(async () => {});
      expect(screen.getByRole('alert')).toHaveTextContent(/No pudimos crear la cuenta\. ¿Ese correo ya está registrado\?/);
      expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled();
    } finally {
      warn.mockRestore();
    }
  });

  test('el ojo muestra y oculta la contraseña', async () => {
    await renderSignUp();
    await tap('Mostrar contraseña');
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(false);
    await tap('Ocultar contraseña');
    expect(screen.getByLabelText('Contraseña').props.secureTextEntry).toBe(true);
  });
});

describe('navegación', () => {
  test('«Volver» y «Ya tengo cuenta — entrar» vuelven al login (atrás si se vino de ahí)', async () => {
    fakeRouter.canGoBack.mockImplementation(() => true);
    await renderSignUp();
    await tap('Volver');
    await tap('Ya tengo cuenta — entrar');
    expect(fakeRouter.back).toHaveBeenCalledTimes(2);
  });

  test('abierta en frío (sin historial) van a /login', async () => {
    await renderSignUp();
    await tap('Ya tengo cuenta — entrar');
    expect(fakeRouter.replace.mock.calls).toEqual([['/login']]);
  });

  test('los enlaces del pie abren la política de datos y los términos', async () => {
    await renderSignUp();
    await fireEvent.press(screen.getByRole('link', { name: 'Política de datos' }));
    await fireEvent.press(screen.getByRole('link', { name: 'Términos y condiciones' }));
    expect(fakeRouter.push.mock.calls).toEqual([['/legal/privacidad'], ['/legal/terminos-viajeros']]);
  });
});
