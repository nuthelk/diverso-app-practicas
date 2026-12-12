import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Profiler } from 'react';

import { AppProviders } from '@/composition/AppRoot';
import { AppNavigation } from '@/router/AppNavigation';

import { settle } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { FakeCatalogRepository } from '../support/fake-catalog-repository';
import { createGate, type Gate } from '../support/gate';
import { testDependencies } from '../support/test-dependencies';

/**
 * «Antes de continuar» → la pantalla siguiente sin cuadros vacíos (T21). Al quedar aceptado el
 * consentimiento, el guard manda de `/consentimiento` a `desde` (o a Explorar). Antes, en ese mismo
 * render el guard cambiaba el consentimiento por su fondo vacío y recién después montaba el destino:
 * quedaban commits sin ninguna pantalla. Ahora el consentimiento sigue a la vista (con «Aceptar y
 * continuar» cargando, o con su progreso si no hubo que aceptar nada) hasta que la navegación lo
 * quita y el destino entra encima. Lo mismo al cerrar sesión ahí: el login entra encima.
 *
 * Se mira CADA commit de React (un `Profiler` alrededor del stack), no solo el estado final.
 */

const testPendingDocuments = ['tratamiento_datos', 'terminos_viajero'];

/** Cada consulta del consentimiento queda en [openQueries] hasta que la prueba responde. */
class ManualAuth extends FakeAuth {
  readonly openQueries: Gate<string[]>[] = [];

  override pendingConsents(): Promise<string[]> {
    this.consentQueries++;
    const query = createGate<string[]>();
    this.openQueries.push(query);
    return query.promise;
  }
}

/**
 * Lo que se ve en cada commit desde que se empezó a grabar: las pantallas (`screen-*`, el login y
 * el consentimiento) y, del consentimiento, si muestra su progreso, la tarjeta o el botón cargando.
 */
const frames: string[][] = [];
let recording = false;
function recordFrame() {
  if (!recording) return;
  frames.push(
    screen
      .queryAllByTestId(/^(screen-|login-screen$|consent-screen$|consent-checking$|consent-card$|button-spinner$)/)
      .map((element) => String(element.props.testID)),
  );
}

beforeEach(() => {
  frames.length = 0;
  recording = false;
});
afterEach(() => jest.useRealTimers());

async function openApp(auth: FakeAuth, url: string) {
  const r = await renderRouter(
    {
      appDir: 'src/app',
      overrides: {
        _layout: () => (
          <AppProviders dependencies={testDependencies({ auth, catalog: new FakeCatalogRepository() })} initialThemeMode="light">
            <Profiler id="stack" onRender={recordFrame}>
              <AppNavigation ready />
            </Profiler>
          </AppProviders>
        ),
      },
    },
    { initialUrl: url },
  );
  await settle();
  return r;
}

async function respond(query: Gate<string[]> | undefined, value: string[]) {
  await act(async () => query!.resolve(value));
  await settle();
}

/** Commits en los que no se ve ni el consentimiento ni [next]. */
const framesWithout = (next: string) => frames.filter((frame) => !frame.includes('consent-screen') && !frame.includes(next));

/** Commits en los que el consentimiento se ve con [part] (`consent-card`, `consent-checking`…). */
const consentFramesWith = (part: string) => frames.filter((frame) => frame.includes('consent-screen') && frame.includes(part));

test.each([
  ['Explorar (sin `desde` a otra pantalla)', '/', '/consentimiento?desde=%2F', '/', 'screen-CatalogView'],
  ['la pantalla protegida que se pidió (`desde`)', '/perfil', '/consentimiento?desde=%2Fperfil', '/perfil', 'screen-ProfileView'],
] as const)(
  'aceptar los documentos lleva a %s sin cuadros vacíos: «Antes de continuar» sigue a la vista y cargando hasta que entra',
  async (_case, url, consentUrl, destination, destinationScreen) => {
    const auth = new ManualAuth();
    const r = await openApp(auth, url);
    await respond(auth.openQueries[0], testPendingDocuments);
    expect(r.getPathnameWithParams()).toBe(consentUrl);

    for (const checkbox of screen.getAllByRole('checkbox')) await fireEvent.press(checkbox);
    recording = true;
    await fireEvent.press(screen.getByText('Aceptar y continuar'));
    await settle();

    // Guardada la autorización, se vuelve a consultar: mientras tanto, el botón carga.
    expect(auth.recordedConsents).toEqual(testPendingDocuments);
    expect(auth.openQueries).toHaveLength(2);
    expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();

    await respond(auth.openQueries[1], []);

    expect(r.getPathname()).toBe(destination);
    expect(screen.getByTestId(destinationScreen)).toBeOnTheScreen();
    expect(screen.queryByTestId('consent-screen')).toBeNull();
    expect(frames.length).toBeGreaterThan(0);
    expect(framesWithout(destinationScreen)).toEqual([]);
    // Mientras se va, el consentimiento no vuelve a ofrecer el botón: sigue cargando.
    expect(consentFramesWith('consent-card').filter((frame) => !frame.includes('button-spinner'))).toEqual([]);
  },
);

test('un enlace a una pantalla protegida con el consentimiento al día: el progreso de «Antes de continuar» sigue a la vista hasta que entra, sin mostrar las casillas', async () => {
  const auth = new ManualAuth();
  const r = await openApp(auth, '/perfil');
  expect(r.getPathnameWithParams()).toBe('/consentimiento?desde=%2Fperfil');
  expect(screen.getByTestId('consent-checking')).toBeOnTheScreen();
  expect(screen.queryByText('Antes de continuar')).toBeNull();
  expect(screen.queryAllByTestId(/^screen-/)).toHaveLength(0);

  recording = true;
  await respond(auth.openQueries[0], []);

  expect(r.getPathname()).toBe('/perfil');
  expect(screen.getByTestId('screen-ProfileView')).toBeOnTheScreen();
  expect(frames.length).toBeGreaterThan(0);
  expect(framesWithout('screen-ProfileView')).toEqual([]);
  expect(consentFramesWith('consent-card')).toEqual([]);
});

test('«Cerrar sesión» en «Antes de continuar»: el login entra sin cuadros vacíos', async () => {
  const auth = new ManualAuth();
  const r = await openApp(auth, '/');
  await respond(auth.openQueries[0], testPendingDocuments);

  recording = true;
  await fireEvent.press(screen.getByText('Cerrar sesión'));
  await settle();

  expect(r.getPathname()).toBe('/login');
  expect(screen.getByTestId('login-screen')).toBeOnTheScreen();
  expect(screen.queryByTestId('consent-screen')).toBeNull();
  expect(frames.length).toBeGreaterThan(0);
  expect(framesWithout('login-screen')).toEqual([]);
});
