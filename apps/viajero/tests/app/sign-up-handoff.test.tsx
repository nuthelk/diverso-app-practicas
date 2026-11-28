import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';
import { Profiler } from 'react';

import { AppProviders } from '@/composition/AppRoot';
import { AppRoutes } from '@/router';
import { AppNavigation } from '@/router/AppNavigation';

import { settle, visibleScreen } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { FakeProfileRepository, testProfile } from '../support/fake-profile-repository';
import { createGate, type Gate } from '../support/gate';
import { testDependencies } from '../support/test-dependencies';

/**
 * Crear la cuenta → «Completa tus datos» sin cuadros vacíos (T21). Con la sesión nueva el guard
 * todavía no sabe si el consentimiento quedó guardado (el trigger `handle_new_user` lo guarda solo si
 * la versión legal de la app coincide con la del servidor), así que lo consulta. Mientras tanto el
 * registro sigue a la vista con «Crear cuenta» cargando; con la respuesta, «Completa tus datos» entra
 * encima (o el consentimiento, si quedó pendiente). Antes pasaba por `/consentimiento`, que al quedar
 * aceptado se cambiaba por el fondo vacío del guard hasta que montaba la pantalla siguiente.
 *
 * Se mira CADA commit de React (un `Profiler` alrededor del stack), no solo el estado final.
 */

/**
 * Como supabase-js con la confirmación de correo apagada: crear la cuenta avisa la sesión nueva antes
 * de responder. Cada consulta del consentimiento queda en [openQueries] hasta que la prueba responde.
 */
class SigningUpAuth extends FakeAuth {
  readonly openQueries: Gate<string[]>[] = [];

  override async signUpTraveler(data: { name: string; email: string; password: string; acceptsDocuments: boolean }) {
    this.changeSession('nuevo-1');
    await super.signUpTraveler(data);
  }

  override pendingConsents(): Promise<string[]> {
    this.consentQueries++;
    const query = createGate<string[]>();
    this.openQueries.push(query);
    return query.promise;
  }
}

/** Las pantallas a la vista en cada commit desde que se empezó a grabar. */
const frames: string[][] = [];
let recording = false;
function recordFrame() {
  if (!recording) return;
  frames.push(screen.queryAllByTestId(/^(screen-|consent-screen$)/).map((element) => String(element.props.testID)));
}

beforeEach(() => {
  frames.length = 0;
  recording = false;
});
afterEach(() => jest.useRealTimers());

async function openSignUp(auth: FakeAuth) {
  const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
  const r = await renderRouter(
    {
      appDir: 'src/app',
      overrides: {
        _layout: () => (
          <AppProviders dependencies={testDependencies({ auth, profiles })} initialThemeMode="light">
            <Profiler id="stack" onRender={recordFrame}>
              <AppNavigation ready />
            </Profiler>
          </AppProviders>
        ),
      },
    },
    { initialUrl: AppRoutes.signUp },
  );
  await settle();
  return r;
}

/** Llena «Crea tu cuenta», marca las dos casillas y toca «Crear cuenta» (grabando desde el toque). */
async function createAccount() {
  const signUp = within(visibleScreen('SignUpView')!);
  await fireEvent.changeText(signUp.getByLabelText('Nombre completo'), 'Ana María');
  await fireEvent.changeText(signUp.getByLabelText('Correo'), 'ana@correo.test');
  await fireEvent.changeText(signUp.getByLabelText('Contraseña'), 'secreto1');
  for (const box of signUp.getAllByRole('checkbox')) await fireEvent.press(box);
  recording = true;
  await fireEvent.press(signUp.getByRole('button', { name: 'Crear cuenta' }));
  await settle();
}

/** Commits en los que no se ve ni el registro ni [next]. */
const framesWithout = (next: string) =>
  frames.filter((frame) => !frame.includes('screen-SignUpView') && !frame.includes(next));

test('crear la cuenta: el registro sigue a la vista y cargando mientras se verifica el consentimiento, y «Completa tus datos» entra directo, sin cuadros vacíos', async () => {
  const auth = new SigningUpAuth({ userId: null });
  const r = await openSignUp(auth);

  await createAccount();

  // Ya hay sesión y la consulta del consentimiento no respondió: ni el consentimiento ni el fondo solo.
  expect(auth.signUps).toHaveLength(1);
  expect(auth.openQueries).toHaveLength(1);
  expect(r.getPathname()).toBe('/registro');
  const signUp = visibleScreen('SignUpView');
  expect(signUp).toBeOnTheScreen();
  expect(within(signUp!).getByTestId('button-spinner')).toBeOnTheScreen();
  expect(screen.queryByTestId('consent-screen')).toBeNull();

  await act(async () => auth.openQueries[0]!.resolve([]));
  await settle();

  expect(r.getPathname()).toBe('/registro/datos');
  expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
  expect(frames.length).toBeGreaterThan(0);
  expect(framesWithout('screen-TravelerDetailsView')).toEqual([]);
  expect(frames.flat()).not.toContain('consent-screen');
});

test.each([
  ['pendiente (el servidor tiene otra versión legal)', ['tratamiento_datos', 'terminos_viajero'], 'Aceptar y continuar'],
  ['sin poder verificarlo', new Error('sin red'), 'Reintentar'],
] as const)(
  'crear la cuenta con el consentimiento %s: del registro se pasa a la autorización, nunca a «Completa tus datos»',
  async (_case, response, action) => {
    const auth = new SigningUpAuth({ userId: null });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const r = await openSignUp(auth);
      await createAccount();
      expect(r.getPathname()).toBe('/registro');
      expect(visibleScreen('SignUpView')).toBeOnTheScreen();

      await act(async () => {
        if (response instanceof Error) auth.openQueries[0]!.reject(response);
        else auth.openQueries[0]!.resolve([...response]);
      });
      await settle();

      expect(r.getPathnameWithParams()).toBe('/consentimiento?desde=%2Fregistro%2Fdatos');
      expect(screen.getByText(action)).toBeOnTheScreen();
      expect(frames.flat()).not.toContain('screen-TravelerDetailsView');
      expect(framesWithout('consent-screen')).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  },
);

test('crear la cuenta con el consentimiento pendiente y aceptarlo: «Antes de continuar» sigue a la vista hasta que entra «Completa tus datos», sin cuadros vacíos', async () => {
  const auth = new SigningUpAuth({ userId: null });
  const r = await openSignUp(auth);
  await createAccount();
  await act(async () => auth.openQueries[0]!.resolve(['tratamiento_datos', 'terminos_viajero']));
  await settle();
  expect(r.getPathnameWithParams()).toBe('/consentimiento?desde=%2Fregistro%2Fdatos');

  for (const box of screen.getAllByRole('checkbox')) await fireEvent.press(box);
  frames.length = 0;
  await fireEvent.press(screen.getByText('Aceptar y continuar'));
  await settle();
  expect(auth.recordedConsents).toEqual(['tratamiento_datos', 'terminos_viajero']);
  expect(auth.openQueries).toHaveLength(2);

  await act(async () => auth.openQueries[1]!.resolve([]));
  await settle();

  // Se sigue con el paso 2 del registro, no se vuelve al formulario de la cuenta.
  expect(r.getPathname()).toBe('/registro/datos');
  expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
  expect(screen.queryByTestId('consent-screen')).toBeNull();
  expect(frames.length).toBeGreaterThan(0);
  expect(frames.filter((frame) => !frame.includes('consent-screen') && !frame.includes('screen-TravelerDetailsView'))).toEqual(
    [],
  );
  expect(frames.flat()).not.toContain('screen-SignUpView');
});
