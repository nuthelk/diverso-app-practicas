import { screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { LEGAL_VERSION } from '@/core';
import { AppUpdateProvider } from '@/features/app-update/view-models/AppUpdateProvider';
import { ProfileView } from '@/features/profile/views/ProfileView';
import { darkPalette, lightPalette, type Palette } from '@/ui/theme';

import { FakeAuth } from '../../../support/fake-auth';
import { resetFakeRouter } from '../../../support/fake-expo-router';
import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons, testTopInset } from '../../../ui/support/render-with-theme';
import { settleScreen } from '../../bookings/support';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Perfil» contra `FinalPerfil` (medidas, tipografía y colores de la paleta, en claro y en oscuro).
 * El comportamiento va en `ProfileView.test`.
 */

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const hidden = { includeHiddenElements: true };

async function renderProfile({
  mode = 'light',
  withDetails = true,
  supportWhatsApp = null,
}: { mode?: 'light' | 'dark'; withDetails?: boolean; supportWhatsApp?: string | null } = {}) {
  const auth = new FakeAuth();
  auth.profile = testProfile({ name: 'Valentina Restrepo', phone: '3104567890', createdAt: new Date('2026-11-02T15:00:00Z') });
  const profiles = new FakeProfileRepository({ profile: testProfile({ withDetails }) });
  await setWindowSize(390, 844);
  await renderScreen(
    <AppUpdateProvider>
      <ProfileView />
    </AppUpdateProvider>,
    { dependencies: testDependencies({ auth, profiles, supportWhatsApp }), mode },
  );
  await settleScreen();
}

beforeEach(resetFakeRouter);
afterEach(restoreWindowSize);

describe.each([
  ['claro', 'light', lightPalette],
  ['oscuro', 'dark', darkPalette],
] as const)('en %s', (_name, mode, p: Palette) => {
  test('fondo de la pantalla y la barra de estado tapada con el mismo fondo', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByTestId('screen-ProfileView')).backgroundColor).toBe(p.background);
    expect(flat(screen.getByTestId('status-bar-backdrop', hidden))).toMatchObject({ height: testTopInset, backgroundColor: p.background });
  });

  test('tarjeta de identidad: superficie con borde, radio 26 y relleno 22/16/18, centrada con 12 entre piezas', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByTestId('profile-card'))).toMatchObject({
      backgroundColor: p.surface,
      borderWidth: 1,
      borderColor: p.border,
      borderRadius: 26,
      paddingTop: 22,
      paddingHorizontal: 16,
      paddingBottom: 18,
      alignItems: 'center',
      gap: 12,
    });
    expect(flat(screen.getByTestId('profile-avatar', hidden))).toMatchObject({ width: 92, height: 92, backgroundColor: p.tonal });
  });

  test('botón de la cámara: 36, `inverse` con el borde de 3 de la superficie, abajo a la derecha del avatar', async () => {
    await renderProfile({ mode });
    const camera = screen.getByRole('button', { name: 'Cambiar foto de perfil' });
    expect(flat(camera)).toMatchObject({
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 36,
      height: 36,
      borderRadius: 18,
      borderWidth: 3,
      borderColor: p.surface,
      backgroundColor: p.inverse,
    });
    expect(icons('camera').map((i) => [i.size, i.color])).toEqual([[16, p.onInverse]]);
  });

  test('nombre 20/800 y «Viajero desde» 14/600 `muted`; «Editar perfil» contorneado de 42 con el lápiz', async () => {
    await renderProfile({ mode });
    const card = screen.getByTestId('profile-card');
    expect(flat(within(card).getByText('Valentina Restrepo'))).toMatchObject({ fontSize: 20, fontFamily: 'Manrope_800ExtraBold', color: p.ink });
    expect(flat(screen.getByText('Viajero desde noviembre de 2026'))).toMatchObject({
      fontSize: 14,
      fontFamily: 'Manrope_600SemiBold',
      color: p.muted,
    });
    const edit = screen.getByRole('button', { name: 'Editar perfil' });
    expect(flat(edit)).toMatchObject({ minHeight: 42, borderRadius: 21, paddingHorizontal: 18, borderColor: p.outline, backgroundColor: p.surface });
    expect(icons('edit').map((i) => [i.size, i.color])).toEqual([[16, p.ink]]);
  });

  test('títulos de sección 16/800 y 10 entre el título y su contenido; 22 entre bloques', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByRole('header', { name: 'Información básica' }))).toMatchObject({
      fontSize: 16,
      fontFamily: 'Manrope_800ExtraBold',
      color: p.ink,
    });
    expect(flat(screen.getByTestId('section-basic-info')).gap).toBe(10);
    expect(flat(screen.getByTestId('profile-column')).gap).toBe(22);
    expect(flat(screen.getByRole('header', { name: 'Perfil' }))).toMatchObject({ fontSize: 28, lineHeight: 36, color: p.ink });
  });

  test('«Información básica»: tarjeta de radio 22, filas 14/16 con el ícono en un círculo de 36 y separadores', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByTestId('basic-info'))).toMatchObject({ borderRadius: 22, borderColor: p.border, overflow: 'hidden' });
    const rows = ['name', 'email', 'phone'].map((key) => screen.getByTestId(`basic-info-${key}`));
    expect(rows.map((r) => flat(r))).toEqual([
      expect.objectContaining({ paddingVertical: 14, paddingHorizontal: 16, gap: 14, borderBottomWidth: 1, borderBottomColor: p.divider }),
      expect.objectContaining({ borderBottomWidth: 1 }),
      expect.objectContaining({ borderBottomWidth: 0 }),
    ]);
    for (const name of ['user', 'mail', 'smartphone']) {
      expect(icons(name).map((i) => [i.size, i.color])).toEqual([[18, p.ink]]);
    }
    expect(flat(screen.getAllByTestId('basic-info-icon', hidden)[0]!)).toMatchObject({
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: p.field,
    });
    expect(flat(within(rows[2]!).getByText('Teléfono', hidden))).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_700Bold', color: p.muted });
    expect(flat(within(rows[2]!).getByText('+57 310 456 7890', hidden))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold', color: p.ink });
  });

  test('«Apariencia»: el segmentado de 48 sobre `tonal`', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByTestId('appearance-picker'))).toMatchObject({ height: 48, borderRadius: 24, backgroundColor: p.tonal });
  });

  test('«Confianza»: dos tarjetas de radio 22; «Compra protegida» es la sección teñida y «Tus datos» queda neutra', async () => {
    await renderProfile({ mode });
    const cards = screen.getAllByTestId('trust-card');
    expect(cards).toHaveLength(2);
    expect(flat(cards[0]!)).toMatchObject({ borderRadius: 22, padding: 16, gap: 12, backgroundColor: p.mint, borderColor: p.mintBorder });
    expect(flat(cards[1]!)).toMatchObject({ backgroundColor: p.surface, borderColor: p.border });
    expect(icons('shield-check').map((i) => [i.size, i.color])).toEqual([[20, p.onMint]]);
    expect(icons('lock').map((i) => [i.size, i.color])).toEqual([[20, p.ink]]);
    const circles = screen.getAllByTestId('trust-card-icon', hidden);
    expect(flat(circles[0]!)).toMatchObject({ width: 40, height: 40, borderRadius: 20, backgroundColor: p.surface });
    expect(flat(circles[1]!)).toMatchObject({ backgroundColor: p.field });
    expect(flat(screen.getByText('Compra protegida'))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_800ExtraBold', color: p.ink });
    expect(flat(screen.getByText(/^Solo mostramos agencias/))).toMatchObject({ fontSize: 13, lineHeight: 20, fontFamily: 'Manrope_500Medium', color: p.body });
  });

  test('«Documentos legales»: filas con el título 15/700, la versión 12/600 y la flecha de 18', async () => {
    await renderProfile({ mode });
    expect(flat(screen.getByTestId('legal-documents'))).toMatchObject({ borderRadius: 22, overflow: 'hidden' });
    expect(flat(screen.getByText('Política de tratamiento de datos', hidden))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold', color: p.ink });
    const version = screen.getAllByText(`Versión ${LEGAL_VERSION}`, hidden)[0]!;
    expect(flat(version)).toMatchObject({ fontSize: 12, fontFamily: 'Manrope_600SemiBold', color: p.muted });
    expect(icons('chevron-right').map((i) => [i.size, i.color])).toEqual([
      [18, p.muted],
      [18, p.muted],
    ]);
  });

  test('«Ayuda»: fila de tarjeta interna con el globo en el círculo de «Información básica» y el ícono de salir de la app', async () => {
    await renderProfile({ mode, supportWhatsApp: '573001234567' });
    expect(flat(screen.getByTestId('support-help'))).toMatchObject({ borderRadius: 22, borderColor: p.border, backgroundColor: p.surface, overflow: 'hidden' });
    const row = screen.getByRole('button', { name: /^Escríbenos por WhatsApp/ });
    expect(flat(row)).toMatchObject({ paddingVertical: 14, paddingHorizontal: 16, gap: 14, minHeight: 44 });
    expect(flat(within(row).getByTestId('support-help-icon', hidden))).toMatchObject({ width: 36, height: 36, borderRadius: 18, backgroundColor: p.field });
    expect(icons('message-circle').map((i) => [i.size, i.color])).toEqual([[18, p.ink]]);
    expect(flat(within(row).getByText('Escríbenos por WhatsApp', hidden))).toMatchObject({ fontSize: 15, fontFamily: 'Manrope_700Bold', color: p.ink });
    expect(flat(within(row).getByText('Te responde una persona del equipo Diverso', hidden))).toMatchObject({
      fontSize: 12,
      fontFamily: 'Manrope_600SemiBold',
      color: p.muted,
    });
    expect(icons('external-link').map((i) => [i.size, i.color])).toEqual([[18, p.muted]]);
  });

  test('«Cerrar sesión»: contorneado de peligro de 52 con el ícono de salir', async () => {
    await renderProfile({ mode });
    const signOut = screen.getByRole('button', { name: 'Cerrar sesión' });
    expect(flat(signOut)).toMatchObject({ minHeight: 52, borderRadius: 26, borderColor: p.dangerBorder, backgroundColor: p.surface });
    expect(icons('log-out').map((i) => [i.size, i.color])).toEqual([[18, p.danger]]);
  });

  test('«Eliminar cuenta» (T8): de texto en rojo con la papelera, centrado y pegado a «Cerrar sesión»', async () => {
    await renderProfile({ mode });
    const entry = screen.getByRole('button', { name: 'Eliminar cuenta' });
    expect(flat(entry)).toMatchObject({ backgroundColor: 'transparent', minHeight: 46, alignSelf: 'center' });
    expect(flat(entry).borderWidth ?? 0).toBe(0);
    expect(flat(within(entry).getByText('Eliminar cuenta', hidden))).toMatchObject({ fontSize: 15, color: p.danger });
    expect(icons('trash').map((i) => [i.size, i.color])).toEqual([[18, p.danger]]);
    expect(flat(screen.getByTestId('session-actions'))).toMatchObject({ gap: 6 });
  });

  test('aviso «Completa tus datos»: tarjeta `warning` de radio 22 con su texto en `onWarning`', async () => {
    await renderProfile({ mode, withDetails: false });
    const notice = screen.getByTestId('traveler-details-notice');
    expect(flat(notice)).toMatchObject({ backgroundColor: p.warning, borderRadius: 22, padding: 16, gap: 12 });
    expect(flat(within(notice).getByText('Completa tus datos', hidden))).toMatchObject({ fontSize: 15, color: p.onWarning });
    expect(notice.props.accessibilityHint).toBe('Las agencias los necesitan para el seguro y la lista de viajeros. Sin ellos no puedes pagar.');
  });
});

test('el contenido: 16 a los lados, el título a 7 de la barra de estado y abajo la holgura de la barra flotante (112)', async () => {
  await renderProfile();
  expect(flat({ props: { style: screen.getByTestId('profile-scroll').props.contentContainerStyle } })).toMatchObject({
    paddingHorizontal: 16,
    paddingTop: testTopInset + 7,
    paddingBottom: 112,
  });
});
