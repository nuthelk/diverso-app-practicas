import { fireEvent, screen, within } from 'expo-router/testing-library';

import { AppRoutes } from '@/router';

import { settle, startApp, visibleScreen } from '../support/app';
import { FakeAuth } from '../support/fake-auth';
import { FakeProfileRepository, testProfile } from '../support/fake-profile-repository';
import { testDependencies } from '../support/test-dependencies';

/** Como supabase-js con la confirmación de correo apagada: crear la cuenta deja la sesión abierta. */
class SigningUpAuth extends FakeAuth {
  override async signUpTraveler(data: { name: string; email: string; password: string; acceptsDocuments: boolean }) {
    await super.signUpTraveler(data);
    this.changeSession('nuevo-1');
  }
}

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

  test('/registro sin sesión monta «Crea tu cuenta»', async () => {
    const r = await startApp(AppRoutes.signUp, signedOut());
    expect(r.getPathname()).toBe('/registro');
    expect(visibleScreen('SignUpView')).toBeOnTheScreen();
  });

  test('/registro con sesión lleva a «Completa tus datos»', async () => {
    const r = await startApp(AppRoutes.signUp);
    expect(r.getPathname()).toBe('/registro/datos');
    expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
    expect(visibleScreen('SignUpView')).toBeNull();
  });

  /** Del login a «Crea tu cuenta», con los campos y las dos casillas, y «Crear cuenta». */
  async function createAccount(auth: FakeAuth) {
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta nueva' }));
    await settle();
    const signUp = within(visibleScreen('SignUpView')!);
    await fireEvent.changeText(signUp.getByLabelText('Nombre completo'), 'Ana María');
    await fireEvent.changeText(signUp.getByLabelText('Correo'), 'ana@correo.test');
    await fireEvent.changeText(signUp.getByLabelText('Contraseña'), 'secreto1');
    for (const box of signUp.getAllByRole('checkbox')) await fireEvent.press(box);
    await fireEvent.press(signUp.getByRole('button', { name: 'Crear cuenta' }));
    await settle();
    expect(auth.signUps).toHaveLength(1);
  }

  test('login → «Crear cuenta nueva» → «Volver» regresa al login', async () => {
    const r = await startApp(AppRoutes.login, signedOut());
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta nueva' }));
    await settle();
    expect(r.getPathname()).toBe('/registro');

    await fireEvent.press(within(visibleScreen('SignUpView')!).getByRole('button', { name: 'Volver' }));
    await settle();
    expect(r.getPathname()).toBe('/login');
    expect(visibleScreen('SignUpView')).toBeNull();
  });

  test('crear la cuenta lleva a «Completa tus datos» y «Completar después», a Explorar (sin guardar)', async () => {
    const auth = new SigningUpAuth({ userId: null });
    const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
    const r = await startApp(AppRoutes.login, testDependencies({ auth, profiles }));

    await createAccount(auth);
    expect(r.getPathname()).toBe('/registro/datos');
    expect(visibleScreen('TravelerDetailsView')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Paso 2 de 2' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Completar después' }));
    await settle();
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
    expect(profiles.savedDetails).toEqual([]);
  });

  test('crear la cuenta, completar los datos y «Guardar y continuar» lleva a Explorar con los datos guardados', async () => {
    const auth = new SigningUpAuth({ userId: null });
    const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
    const r = await startApp(AppRoutes.login, testDependencies({ auth, profiles }));

    await createAccount(auth);
    const details = within(visibleScreen('TravelerDetailsView')!);
    await fireEvent.changeText(details.getByLabelText('Fecha de nacimiento'), '17041998');
    await fireEvent.changeText(details.getByLabelText('Teléfono celular'), '3104567890');
    await fireEvent.changeText(details.getByLabelText('Celular de contacto de emergencia'), '3109876543');
    await fireEvent.changeText(details.getByLabelText('Número de documento'), '1020304050');
    await fireEvent.press(details.getByRole('button', { name: 'Guardar y continuar' }));
    await settle();

    expect(profiles.savedDetails).toHaveLength(1);
    expect(profiles.profile.hasTravelerDetails).toBe(true);
    expect(r.getPathname()).toBe('/');
    expect(visibleScreen('CatalogView')).toBeOnTheScreen();
  });

  test('Perfil → aviso «Completa tus datos» → guardar vuelve a Perfil, que se recarga y ya no lo muestra (T18)', async () => {
    const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
    const r = await startApp(AppRoutes.profile, testDependencies({ profiles }));
    await fireEvent.press(within(visibleScreen('ProfileView')!).getByRole('button', { name: 'Completa tus datos' }));
    await settle();
    expect(r.getPathnameWithParams()).toBe('/registro/datos?desde=%2Fperfil');
    expect(screen.queryByRole('progressbar')).toBeNull();

    const details = within(visibleScreen('TravelerDetailsView')!);
    await fireEvent.changeText(details.getByLabelText('Fecha de nacimiento'), '17041998');
    await fireEvent.changeText(details.getByLabelText('Teléfono celular'), '3104567890');
    await fireEvent.changeText(details.getByLabelText('Celular de contacto de emergencia'), '3109876543');
    await fireEvent.changeText(details.getByLabelText('Número de documento'), '1020304050');
    await fireEvent.press(details.getByRole('button', { name: 'Guardar y continuar' }));
    await settle();

    expect(r.getPathname()).toBe('/perfil');
    expect(visibleScreen('ProfileView')).toBeOnTheScreen();
    expect(within(visibleScreen('ProfileView')!).queryByTestId('traveler-details-notice')).toBeNull();
  });
});
