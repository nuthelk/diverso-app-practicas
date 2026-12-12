import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ConsentProvider } from '@/features/legal/view-models/ConsentProvider';
import { ConsentView } from '@/features/legal/views/ConsentView';
import { darkPalette, lightPalette } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { createGate, flushMicrotasks } from '../../../support/gate';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icon, icons, testTopInset } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Antes de continuar» como `FinalConsentimiento`: el escudo en un círculo menta, el título y el
 * párrafo centrados, la tarjeta con las dos casillas y un separador, y abajo «Aceptar y continuar» y
 * «Cerrar sesión». Los estados (verificando, error, guardando) conservan su conducta (las pruebas de
 * rutas de `tests/app/consent.test.tsx`).
 */

const PENDING = ['tratamiento_datos', 'terminos_viajero'];

async function renderConsent({
  auth = new FakeAuth({ consentResponses: [PENDING] }),
  mode = 'light' as 'light' | 'dark',
  height = 844,
}: { auth?: FakeAuth; mode?: 'light' | 'dark'; height?: number } = {}) {
  await setWindowSize(390, height);
  await renderScreen(
    <ConsentProvider>
      <ConsentView />
    </ConsentProvider>,
    { dependencies: testDependencies({ auth }), mode },
  );
  await act(flushMicrotasks);
  return auth;
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};

beforeEach(resetFakeRouter);
afterEach(restoreWindowSize);

test('el escudo en un círculo menta de 72 y el título 28/34/800 centrado', async () => {
  await renderConsent();
  expect(flat(screen.getByTestId('consent-icon'))).toMatchObject({
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: lightPalette.mint,
  });
  expect(icon('shield-alert')).toMatchObject({ size: 34, color: lightPalette.onMint });

  const title = screen.getByRole('header', { name: 'Antes de continuar' });
  expect(flat(title)).toMatchObject({ fontSize: 28, lineHeight: 34, textAlign: 'center', color: lightPalette.ink });
  const paragraph = screen.getByText(/^Actualizamos nuestros documentos legales\./);
  expect(flat(paragraph)).toMatchObject({ fontSize: 15, lineHeight: 23, textAlign: 'center', color: lightPalette.body });
});

test('la tarjeta: radio 28, relleno 18, borde de 1 y las dos casillas 14/21 con el separador', async () => {
  await renderConsent();
  const card = screen.getByTestId('consent-card');
  expect(flat(card)).toMatchObject({
    borderRadius: 28,
    padding: 18,
    borderWidth: 1,
    borderColor: lightPalette.border,
    backgroundColor: lightPalette.surface,
  });
  expect(within(card).getAllByRole('checkbox')).toHaveLength(2);
  expect(within(card).getByTestId('consent-divider')).toBeOnTheScreen();
  expect(flat(within(card).getByText(/^Acepto los/))).toMatchObject({ fontSize: 14, lineHeight: 21 });
});

test('abajo: «Aceptar y continuar» (CTA de 56) y «Cerrar sesión» de texto apagado de 48, a 8', async () => {
  await renderConsent();
  const actions = screen.getByTestId('consent-actions');
  expect(flat(actions)).toMatchObject({ gap: 8, paddingHorizontal: 16 });
  const accept = within(actions).getByRole('button', { name: 'Aceptar y continuar' });
  expect(flat(accept)).toMatchObject({ minHeight: 56, backgroundColor: lightPalette.brand });
  const signOut = within(actions).getByRole('button', { name: 'Cerrar sesión' });
  expect(flat(signOut).minHeight).toBe(48);
  expect(flat(within(signOut).getByText('Cerrar sesión')).color).toBe(lightPalette.muted);
});

test('arriba deja el aire del mockup en pantallas altas y menos en las bajas', async () => {
  await renderConsent();
  const top = () => StyleSheet.flatten(screen.getByTestId('consent-scroll').props.contentContainerStyle).paddingTop;
  expect(top()).toBe(testTopInset + 73);

  await setWindowSize(360, 640);
  expect(top()).toBe(testTopInset + 32);
});

test('sin marcar las dos casillas no guarda y avisa en la tarjeta', async () => {
  const auth = await renderConsent();
  await fireEvent.press(screen.getByRole('button', { name: 'Aceptar y continuar' }));
  expect(within(screen.getByTestId('consent-card')).getByText('Debes aceptar ambos documentos para continuar.')).toBeOnTheScreen();
  expect(auth.recordedConsents).toEqual([]);
});

test('guardando: «Aceptar y continuar» muestra el progreso y «Cerrar sesión» no se puede usar', async () => {
  const auth = new FakeAuth({ consentResponses: [PENDING, []] });
  const gate = createGate();
  const record = auth.recordConsent.bind(auth);
  jest.spyOn(auth, 'recordConsent').mockImplementation(async (doc) => {
    await gate.promise;
    return record(doc);
  });
  await renderConsent({ auth });
  for (const checkbox of screen.getAllByRole('checkbox')) await fireEvent.press(checkbox);

  await fireEvent.press(screen.getByRole('button', { name: 'Aceptar y continuar' }));

  expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeDisabled();
  await act(async () => gate.resolve());
});

/** Marca las dos casillas, toca «Aceptar y continuar» y deja que se guarde y se vuelva a consultar. */
async function acceptDocuments() {
  for (const checkbox of screen.getAllByRole('checkbox')) await fireEvent.press(checkbox);
  await fireEvent.press(screen.getByRole('button', { name: 'Aceptar y continuar' }));
  await act(flushMicrotasks);
  await act(flushMicrotasks);
}

test('aceptada desde aquí, mientras el guard se la lleva: la tarjeta sigue con «Aceptar y continuar» cargando y «Cerrar sesión» sin poder usarse (T21)', async () => {
  const auth = await renderConsent({ auth: new FakeAuth({ consentResponses: [PENDING, []] }) });
  await acceptDocuments();

  expect(auth.recordedConsents).toEqual(PENDING);
  expect(auth.consentQueries).toBe(2);
  expect(screen.getByTestId('consent-card')).toBeOnTheScreen();
  expect(screen.getByTestId('button-spinner')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeDisabled();
});

test('aceptada desde aquí pero el servidor pide otra versión: se puede volver a aceptar', async () => {
  const auth = await renderConsent({ auth: new FakeAuth({ consentResponses: [PENDING, ['terminos_viajero']] }) });
  await acceptDocuments();

  expect(auth.consentQueries).toBe(2);
  expect(screen.queryByTestId('button-spinner')).toBeNull();
  expect(screen.getByRole('button', { name: 'Aceptar y continuar' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeEnabled();
});

/** El texto legal («Antes de continuar»), su párrafo y el escudo: lo que NO se ve mientras se verifica. */
function expectNoLegalCopy() {
  expect(screen.queryByText('Antes de continuar')).toBeNull();
  expect(screen.queryByRole('header', { name: 'Antes de continuar' })).toBeNull();
  expect(screen.queryByText(/Actualizamos nuestros documentos legales/)).toBeNull();
  expect(screen.queryByTestId('consent-icon')).toBeNull();
  expect(icons('shield-alert')).toEqual([]);
}

test('al día sin aceptar nada aquí (el guard se la lleva): el cargador, nunca la tarjeta ni el texto legal (T21)', async () => {
  await renderConsent({ auth: new FakeAuth() });
  expect(screen.getByTestId('consent-checking')).toBeOnTheScreen();
  expectNoLegalCopy();
  expect(screen.queryByTestId('consent-card')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Aceptar y continuar' })).toBeNull();
});

test('verificando: un cargador neutro accesible, sin el título, el párrafo legal ni el escudo', async () => {
  const auth = new FakeAuth();
  jest.spyOn(auth, 'pendingConsents').mockReturnValue(new Promise(() => {}));
  await renderConsent({ auth });
  expect(screen.getByTestId('consent-checking')).toBeOnTheScreen();
  expect(screen.getByRole('progressbar', { name: 'Verificando tu autorización' })).toBeOnTheScreen();
  expectNoLegalCopy();
  expect(screen.queryByRole('button', { name: 'Aceptar y continuar' })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByTestId('consent-card')).toBeNull();
  expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeOnTheScreen();
});

test('sin poder verificar: aviso `dangerContainer` que se anuncia y «Reintentar» en lugar de aceptar', async () => {
  await renderConsent({ auth: new FakeAuth({ consentResponses: [new Error('sin red')] }) });
  const alert = screen.getByRole('alert');
  expect(flat(alert).backgroundColor).toBe(lightPalette.dangerContainer);
  expect(within(alert).getByText(/No pudimos verificar tu autorización/)).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Reintentar' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Aceptar y continuar' })).toBeNull();
  expect(screen.queryByTestId('consent-card')).toBeNull();
});

test('en oscuro: fondo, tarjeta y círculo de la paleta oscura', async () => {
  await renderConsent({ mode: 'dark' });
  expect(flat(screen.getByTestId('consent-screen')).backgroundColor).toBe(darkPalette.background);
  expect(flat(screen.getByTestId('consent-card')).backgroundColor).toBe(darkPalette.surface);
  expect(flat(screen.getByTestId('consent-icon')).backgroundColor).toBe(darkPalette.mint);
});
