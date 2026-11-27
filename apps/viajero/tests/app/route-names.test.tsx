import { screen, within } from 'expo-router/testing-library';

import { AppRoutes } from '@/router';

import { startApp, visibleScreen } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { testDependencies } from '../support/test-dependencies';

/**
 * Expo Router arma el estado inicial con las rutas en su orden canónico. Si los navegadores las
 * declaran en otro orden (lista de Stack.Screen / Tabs.Screen), React Navigation despacha
 * ROUTE_NAMES_CHANGED en cada arranque y en desarrollo sale un error rojo («was not handled by any
 * navigator»). Los navegadores no declaran listas ordenadas: el orden visual lo pone la barra.
 */
// El error solo se reproduce en el dispositivo (en Jest, renderRouter arma el estado de otra forma):
// se verificó con un log en useNavigationBuilder. Aquí se fija el orden visual de la barra.
describe('nombres de rutas', () => {
  test('la barra muestra las pestañas en el orden de la marca: Explorar, Agencias, Reservas, Perfil', async () => {
    await startApp('/');
    const tabs = within(screen.getByTestId('tab-bar')).getAllByRole('tab');
    expect(tabs.map((p) => p.props.accessibilityLabel)).toEqual(['Explorar', 'Agencias', 'Reservas', 'Perfil']);
  });
});

/**
 * Registro (T17, D-j): `/registro` crea la cuenta (sin sesión) y `/registro/datos` completa el
 * perfil (con sesión). El guard lleva de una a la otra al crear la cuenta.
 */
describe('registro y «Completa tus datos»', () => {
  const signedOut = () => testDependencies({ auth: new FakeAuth({ userId: null }) });

  test('/registro/datos con sesión monta «Completa tus datos» (paso 2 del registro)', async () => {
    const r = await startApp(AppRoutes.travelerDetails);
    expect(r.getPathname()).toBe('/registro/datos');
    expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Paso 2 de 2' })).toBeOnTheScreen();
  });

  test('/registro/datos?desde=… llega a la pantalla (el texto del pago, sin «Paso 2 de 2»)', async () => {
    await startApp(AppRoutes.travelerDetailsFrom(AppRoutes.checkout('p1', 'f1')));
    expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
    expect(
      screen.getByText('Antes de pagar, completa tus datos: las agencias los necesitan para el seguro y la lista de viajeros.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  test('/registro/datos sin sesión lleva al login', async () => {
    const r = await startApp(AppRoutes.travelerDetails, signedOut());
    expect(r.getPathname()).toBe('/login');
    expect(visibleScreen('TravelerDetailsView')).toBeNull();
  });
});
