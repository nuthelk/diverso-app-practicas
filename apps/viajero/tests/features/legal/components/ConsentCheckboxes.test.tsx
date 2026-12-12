import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ConsentCheckboxes } from '@/features/legal/components/ConsentCheckboxes';
import { lightPalette, linkStyle } from '@/ui/theme';

import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { renderWithTheme } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * Casillas de autorización (Ley 1581) con la casilla Niebla: compartidas por el registro (texto
 * 13/19, sin separador) y la tarjeta del consentimiento (`FinalConsentimiento`: 14/21, con un
 * separador entre las dos). Los enlaces abren el documento sin marcar la casilla.
 */

const SIGN_UP_MESSAGE = 'Debes aceptar ambos documentos para crear tu cuenta.';

async function renderCheckboxes(
  props: {
    acceptsDataPolicy?: boolean;
    acceptsTerms?: boolean;
    showError?: boolean;
    variant?: 'inline' | 'card';
    errorMessage?: string;
    onDataPolicyChange?: (v: boolean) => void;
  } = {},
) {
  await renderWithTheme(
    <ConsentCheckboxes
      acceptsDataPolicy={props.acceptsDataPolicy ?? false}
      acceptsTerms={props.acceptsTerms ?? false}
      showError={props.showError ?? false}
      onDataPolicyChange={props.onDataPolicyChange ?? (() => {})}
      onTermsChange={() => {}}
      variant={props.variant}
      errorMessage={props.errorMessage}
    />,
  );
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};

beforeEach(resetFakeRouter);

test('sin intento de envío no hay aviso', async () => {
  await renderCheckboxes();
  expect(screen.queryByText(SIGN_UP_MESSAGE)).toBeNull();
});

test('el aviso empieza donde empieza el texto de las casillas (después de la caja de 22 y los 12 de aire)', async () => {
  await renderCheckboxes({ showError: true });
  expect(flat(screen.getByText(SIGN_UP_MESSAGE))).toMatchObject({ paddingLeft: 34, color: lightPalette.danger });
});

test('con las dos casillas marcadas el aviso desaparece', async () => {
  await renderCheckboxes({ showError: true, acceptsDataPolicy: true, acceptsTerms: true });
  expect(screen.queryByText(SIGN_UP_MESSAGE)).toBeNull();
});

test('el aviso puede decir otra cosa (el consentimiento no crea una cuenta)', async () => {
  await renderCheckboxes({ showError: true, errorMessage: 'Debes aceptar ambos documentos para continuar.' });
  expect(screen.getByText('Debes aceptar ambos documentos para continuar.')).toBeOnTheScreen();
  expect(screen.queryByText(SIGN_UP_MESSAGE)).toBeNull();
});

test('son casillas Niebla: la pendiente se marca en `danger` tras el intento', async () => {
  await renderCheckboxes({ showError: true, acceptsDataPolicy: true });
  const boxes = screen.getAllByTestId('checkbox-box', { includeHiddenElements: true });
  expect(boxes.map((b) => flat(b).borderColor)).toEqual([lightPalette.inverse, lightPalette.danger]);
  expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityState.checked)).toEqual([true, false]);
});

test('registro (`inline`): texto 13/19 y sin separador', async () => {
  await renderCheckboxes();
  expect(flat(screen.getByText(/^Acepto los/))).toMatchObject({ fontSize: 13, lineHeight: 19 });
  expect(screen.queryByTestId('consent-divider')).toBeNull();
});

test('tarjeta del consentimiento (`card`): texto 14/21, 14 de aire y un separador de 1 en `divider`', async () => {
  await renderCheckboxes({ variant: 'card' });
  expect(flat(screen.getByText(/^Acepto los/))).toMatchObject({ fontSize: 14, lineHeight: 21 });
  expect(flat(screen.getByTestId('consent-divider'))).toMatchObject({ height: 1, backgroundColor: lightPalette.divider });
  expect(flat(screen.getByTestId('consent-checkboxes')).gap).toBe(14);
});

test('los enlaces van en la marca a 700 y abren el documento sin marcar la casilla', async () => {
  const onDataPolicyChange = jest.fn();
  await renderCheckboxes({ onDataPolicyChange });
  const link = screen.getByText('política de tratamiento de datos');
  expect(flat(link)).toMatchObject({ ...linkStyle(lightPalette), fontFamily: 'Manrope_700Bold' });

  await fireEvent.press(link);
  await fireEvent.press(screen.getByText('términos y condiciones'));

  expect(fakeRouter.push.mock.calls).toEqual([['/legal/privacidad'], ['/legal/terminos-viajeros']]);
  expect(onDataPolicyChange).not.toHaveBeenCalled();
});
