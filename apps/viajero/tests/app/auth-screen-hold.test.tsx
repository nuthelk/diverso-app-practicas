import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { AppProviders } from '@/composition/AppRoot';
import { useAuthScreenHold } from '@/features/auth/view-models/SessionProvider';
import { AppNavigation } from '@/router/AppNavigation';

import { settle, startApp, visibleScreen } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { createGate } from '../support/gate';
import { testDependencies } from '../support/test-dependencies';

/**
 * La pausa del guard (D-l) cableada de punta a punta: `SessionProvider` guarda la pausa que pide la
 * pantalla de acceso y `AppNavigation` se la pasa al guard. Mientras dura, quien ya tiene sesión se
 * queda en `/login` con el login montado (no el fondo vacío del guard); al soltarla, sigue al inicio.
 */

afterEach(() => jest.useRealTimers());

let controls!: ReturnType<typeof useAuthScreenHold>;
function HoldCapture() {
  controls = useAuthScreenHold();
  return null;
}

async function openLogin(auth: FakeAuth) {
  const r = await renderRouter(
    {
      appDir: 'src/app',
      overrides: {
        _layout: () => (
          <AppProviders dependencies={testDependencies({ auth })} initialThemeMode="light">
            <HoldCapture />
            <AppNavigation ready />
          </AppProviders>
        ),
      },
    },
    { initialUrl: '/login' },
  );
  await settle();
  return r;
}

const loginTitle = () => screen.queryByText('Entra para seguir explorando Antioquia.');

test('con la pausa, la sesión nueva no saca del login; al soltarla se llega al inicio', async () => {
  const auth = new FakeAuth({ userId: null });
  const r = await openLogin(auth);
  expect(loginTitle()).toBeOnTheScreen();

  await act(async () => controls.hold());
  await act(async () => auth.changeSession('viajero-1'));
  await settle();

  expect(r.getPathname()).toBe('/login');
  expect(loginTitle()).toBeOnTheScreen();
  expect(visibleScreen('CatalogView')).toBeNull();

  await act(async () => controls.release());
  await settle();

  expect(r.getPathname()).toBe('/');
  expect(visibleScreen('CatalogView')).toBeOnTheScreen();
});

test('con la pausa y el consentimiento pendiente, al soltarla se pide la autorización', async () => {
  const auth = new FakeAuth({ userId: null, consentResponses: [['tratamiento_datos']] });
  const r = await openLogin(auth);

  await act(async () => controls.hold());
  await act(async () => auth.changeSession('viajero-1'));
  await settle();
  expect(r.getPathname()).toBe('/login');
  expect(screen.queryByText('Antes de continuar')).toBeNull();

  await act(async () => controls.release());
  await settle();

  expect(r.getPathname()).toBe('/consentimiento');
  expect(screen.getByText('Antes de continuar')).toBeOnTheScreen();
});

/**
 * Como supabase-js: la sesión nueva se avisa ANTES de que `signIn` responda. La respuesta queda en
 * [response] hasta que la prueba la suelta.
 */
class SigningInAuth extends FakeAuth {
  readonly response = createGate();

  override async signIn(credentials: { email: string; password: string }): Promise<void> {
    this.changeSession('viajero-1');
    await this.response.promise;
    this.signIns.push(credentials);
  }
}

test('entrar con «Cuenta demo»: el login sigue hasta que el abanico se reúne y después llega Explorar, sin pantallas vacías', async () => {
  const auth = new SigningInAuth({ userId: null });
  const r = await startApp('/login', testDependencies({ auth }));

  await fireEvent.press(screen.getByRole('button', { name: 'Cuenta demo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await settle();

  // Ya hay sesión (y el consentimiento está al día), pero el login sigue montado y cargando: ni el
  // fondo vacío del guard ni la verificación del consentimiento.
  expect(r.getPathname()).toBe('/login');
  expect(loginTitle()).toBeOnTheScreen();
  expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
  expect(screen.queryByTestId('consent-checking')).toBeNull();
  expect(visibleScreen('CatalogView')).toBeNull();

  await act(async () => auth.response.resolve());
  await settle();

  expect(auth.signIns).toHaveLength(1);
  expect(r.getPathname()).toBe('/');
  expect(visibleScreen('CatalogView')).toBeOnTheScreen();
});

test('sin pausa, la sesión nueva saca del login enseguida (como siempre)', async () => {
  const auth = new FakeAuth({ userId: null });
  const r = await openLogin(auth);

  await act(async () => auth.changeSession('viajero-1'));
  await settle();

  expect(r.getPathname()).toBe('/');
  expect(loginTitle()).toBeNull();
});
