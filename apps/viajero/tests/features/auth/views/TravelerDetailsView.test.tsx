import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { BackHandler, Keyboard, StyleSheet } from 'react-native';

import { DocumentType, localDate } from '@/core';
import { TravelerDetailsView } from '@/features/auth/views/TravelerDetailsView';
import { darkPalette, lightPalette } from '@/ui/theme';

import { fakeRouter, resetFakeRouter } from '../../../support/fake-expo-router';
import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';
import { advanceTime } from '../../../support/reanimated';
import { enableReduceMotion, settleReduceMotion } from '../../../support/reduce-motion';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { testDependencies } from '../../../support/test-dependencies';
import { icons } from '../../../ui/support/render-with-theme';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

/**
 * «Completa tus datos» (`/registro/datos`, `FinalDatos`, T17): «Paso 2 de 2», fecha con máscara,
 * celular con +57, tipo de documento con su menú (teclado según el tipo), número, el
 * aviso de la Ley 1581, «Guardar y continuar» y «Completar después». Con `desde` (el checkout que
 * pidió los datos) vuelve ahí al guardar.
 */

let profiles: FakeProfileRepository;

async function renderDetails({ from = null, mode = 'light' }: { from?: string | null; mode?: 'light' | 'dark' } = {}) {
  await setWindowSize(390, 844);
  await renderScreen(<TravelerDetailsView from={from} />, { dependencies: testDependencies({ profiles }), mode });
  // `load()` al montar.
  await act(async () => {});
}

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};
const typeInto = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const documentButton = () => screen.getByTestId('document-type-button');
const menu = () => screen.queryByTestId('document-type-menu');

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];

/** Las escuchas del atrás de Android (como en `LoginView.test`). */
function captureBackListeners() {
  const listeners: BackListener[] = [];
  const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, listener) => {
    listeners.push(listener);
    return { remove: () => void listeners.splice(listeners.indexOf(listener), 1) };
  });
  return { listeners, spy };
}

/** Lo que hace Android: de la escucha más nueva a la más vieja hasta que una lo consume. */
const pressBack = (listeners: BackListener[]) => [...listeners].reverse().some((l) => (l as () => unknown)() === true);

async function fillValid() {
  await typeInto('Fecha de nacimiento', '17041998');
  await typeInto('Teléfono celular', '3104567890');
  await typeInto('Celular de contacto de emergencia', '3109876543');
  await typeInto('Número de documento', '1.020.304.050');
}

beforeEach(() => {
  resetFakeRouter();
  profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
});
afterEach(async () => {
  await restoreWindowSize();
  jest.useRealTimers();
});

describe('diseño', () => {
  test('paso 2 del registro: «Volver», la barra «Paso 2 de 2» y el título con su texto', async () => {
    await renderDetails();
    expect(screen.getByRole('button', { name: 'Volver' })).toBeOnTheScreen();
    const progress = screen.getByRole('progressbar', { name: 'Paso 2 de 2' });
    expect(progress.props.accessibilityValue).toEqual({ min: 1, max: 2, now: 2 });
    const segments = within(progress).getAllByTestId('signup-progress-segment', { includeHiddenElements: true });
    expect(segments).toHaveLength(2);
    for (const s of segments) expect(flat(s)).toMatchObject({ height: 6, borderRadius: 3, backgroundColor: lightPalette.brand });
    expect(screen.getByText('Paso 2 de 2', { includeHiddenElements: true })).toBeTruthy();

    const title = screen.getByRole('header', { name: 'Completa tus datos' });
    expect(flat(title)).toMatchObject({ fontSize: 28, lineHeight: 34, color: lightPalette.ink });
    expect(flat(screen.getByText('Las agencias los necesitan para el seguro y la lista de viajeros de cada salida.'))).toMatchObject({
      fontSize: 15,
      lineHeight: 22,
      color: lightPalette.muted,
    });
  });

  test('tarjeta blanca flotante (radio 28, relleno 18, 12 entre campos) con los campos de 60', async () => {
    await renderDetails();
    expect(flat(screen.getByTestId('traveler-details-card'))).toMatchObject({
      backgroundColor: lightPalette.surface,
      borderRadius: 28,
      padding: 18,
      gap: 12,
    });
    expect(flat(screen.getByTestId('traveler-details-card')).boxShadow).toContain('0 24px 48px');
    expect(flat(documentButton())).toMatchObject({ height: 60, borderRadius: 18, backgroundColor: lightPalette.background });
  });

  test('en reposo el placeholder de cada campo es su etiqueta (fecha con teclado numérico, celular con el de teléfono) y el +57 solo aparece al enfocar el celular', async () => {
    await renderDetails();
    const birth = screen.getByLabelText('Fecha de nacimiento');
    expect(birth.props).toMatchObject({ placeholder: 'Fecha de nacimiento', keyboardType: 'number-pad', maxLength: 10 });
    const phone = screen.getByLabelText('Teléfono celular');
    expect(phone.props).toMatchObject({ placeholder: 'Teléfono celular', keyboardType: 'phone-pad' });
    // El prefijo aparece cuando el campo se enfoca (etiqueta flotante).
    expect(screen.queryByText('+57', { includeHiddenElements: true })).toBeNull();
    await fireEvent(phone, 'focus');
    expect(screen.getByText('+57', { includeHiddenElements: true })).toBeTruthy();
  });

  test('«Celular de contacto de emergencia» va bajo el celular, con teclado de teléfono y sin prefijo fijo (puede ser internacional)', async () => {
    await renderDetails();
    const emergency = screen.getByLabelText('Celular de contacto de emergencia');
    // Sin autocompletado de «mi número»: es el de OTRA persona.
    expect(emergency.props).toMatchObject({ keyboardType: 'phone-pad', maxLength: 20 });
    expect(emergency.props.textContentType).toBeUndefined();
    const labels = screen
      .getAllByLabelText(/Teléfono celular|Celular de contacto de emergencia|Número de documento/)
      .map((e) => e.props.accessibilityLabel);
    expect(labels).toEqual(['Teléfono celular', 'Celular de contacto de emergencia', 'Número de documento']);
  });

  test('el teclado va de campo en campo con «siguiente» y cierra con «listo» en el último', async () => {
    await renderDetails();
    expect(screen.getByLabelText('Fecha de nacimiento').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('Teléfono celular').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('Celular de contacto de emergencia').props.returnKeyType).toBe('next');
    expect(screen.getByLabelText('Número de documento').props.returnKeyType).toBe('done');
  });

  test('aviso de la Ley 1581 con el candado de la marca', async () => {
    await renderDetails();
    expect(
      screen.getByText('Tratamos estos datos conforme a la Ley 1581 de 2012 y solo los compartimos con la agencia de cada reserva.'),
    ).toBeOnTheScreen();
    expect(icons('lock').map((i) => [i.size, i.color])).toEqual([[15, lightPalette.brand]]);
  });

  test('abajo, en la barra: «Guardar y continuar» (el CTA) y «Completar después» (de texto, apagado)', async () => {
    await renderDetails();
    const bar = screen.getByTestId('traveler-details-bar');
    const save = within(bar).getByRole('button', { name: 'Guardar y continuar' });
    expect(flat(save)).toMatchObject({ minHeight: 56, backgroundColor: lightPalette.brand });
    expect(within(bar).getByRole('button', { name: 'Completar después' })).toBeOnTheScreen();
  });

  test('en oscuro: la tarjeta y los segmentos con la paleta oscura', async () => {
    await renderDetails({ mode: 'dark' });
    expect(flat(screen.getByTestId('traveler-details-card')).backgroundColor).toBe(darkPalette.surface);
    const progress = screen.getByRole('progressbar', { name: 'Paso 2 de 2' });
    for (const s of within(progress).getAllByTestId('signup-progress-segment', { includeHiddenElements: true })) {
      expect(flat(s).backgroundColor).toBe(darkPalette.brand);
    }
  });
});

describe('calendario de la fecha de nacimiento', () => {
  // La hoja sale con una animación: con el reloj falso se avanza hasta que se desmonta.
  beforeEach(() => jest.useFakeTimers());
  const openCalendar = () => fireEvent.press(screen.getByRole('button', { name: 'Elegir fecha en el calendario' }));
  const pick = (name: string) => fireEvent.press(within(screen.getByTestId('birth-date-sheet')).getByRole('button', { name }));

  test('el campo lleva a la derecha el ícono de calendario y sigue admitiendo escribir la fecha', async () => {
    await renderDetails();
    expect(screen.getByRole('button', { name: 'Elegir fecha en el calendario' })).toBeOnTheScreen();
    expect(icons('calendar')).toHaveLength(1);
    expect(screen.queryByTestId('birth-date-sheet')).toBeNull();
    await typeInto('Fecha de nacimiento', '17041998');
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
  });

  test('elegir año, mes y día llena DD/MM/AAAA y cierra el calendario', async () => {
    await renderDetails();
    await openCalendar();
    await pick('1998');
    await pick('abril de 1998');
    await pick('17 de abril de 1998');
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
    await advanceTime(600);
    expect(screen.queryByTestId('birth-date-sheet')).toBeNull();
  });

  test('con una fecha ya escrita, el calendario abre en ese mes con el día marcado', async () => {
    await renderDetails();
    await typeInto('Fecha de nacimiento', '17041998');
    await openCalendar();
    expect(within(screen.getByTestId('birth-date-sheet')).getByText('abril de 1998')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('birth-date-sheet')).getByRole('button', { name: '17 de abril de 1998' }).props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  test('elegir la fecha limpia el aviso de la fecha y deja guardar con la validación de siempre', async () => {
    await renderDetails();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
    expect(screen.getByText('Escribe tu fecha de nacimiento.')).toBeOnTheScreen();

    await openCalendar();
    await pick('1998');
    await pick('abril de 1998');
    await pick('17 de abril de 1998');
    expect(screen.queryByText('Escribe tu fecha de nacimiento.')).toBeNull();

    await typeInto('Teléfono celular', '3104567890');
    await typeInto('Celular de contacto de emergencia', '3109876543');
    await typeInto('Número de documento', '1.020.304.050');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await act(async () => {});
    expect(profiles.savedDetails.map((d) => d.birthDate)).toEqual([localDate(1998, 4, 17)]);
  });

  test('cerrar el calendario deja la fecha como estaba', async () => {
    await renderDetails();
    await typeInto('Fecha de nacimiento', '17041998');
    await openCalendar();
    await pick('Cerrar');
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
  });
});

describe('desde el checkout (OK-8)', () => {
  test('sin barra de progreso ni «Completar después», y explica que hacen falta para pagar', async () => {
    await renderDetails({ from: '/checkout/p1/f1' });
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Completar después' })).toBeNull();
    expect(
      screen.getByText('Antes de pagar, completa tus datos: las agencias los necesitan para el seguro y la lista de viajeros.'),
    ).toBeOnTheScreen();
  });

  test('guardar vuelve al checkout de donde vino (el mismo, con `dismissTo`)', async () => {
    await renderDetails({ from: '/checkout/p1/f1' });
    await fillValid();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await act(async () => {});
    expect(profiles.savedDetails).toHaveLength(1);
    expect(fakeRouter.dismissTo.mock.calls).toEqual([['/checkout/p1/f1']]);
  });

  test('«Volver» regresa al checkout (atrás si hay historial; si no, a `desde`)', async () => {
    fakeRouter.canGoBack.mockImplementation(() => true);
    await renderDetails({ from: '/checkout/p1/f1' });
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.back).toHaveBeenCalledTimes(1);

    fakeRouter.canGoBack.mockImplementation(() => false);
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace.mock.calls).toEqual([['/checkout/p1/f1']]);
  });
});

describe('tipo de documento', () => {
  test('el botón dice el tipo elegido (cédula de ciudadanía) y abre el menú con los 5 tipos (sin registro civil)', async () => {
    await renderDetails();
    expect(documentButton().props.accessibilityLabel).toBe('Tipo de documento: Cédula de ciudadanía');
    expect(documentButton().props.accessibilityState).toMatchObject({ expanded: false });
    expect(menu()).toBeNull();

    await fireEvent.press(documentButton());
    expect(documentButton().props.accessibilityState).toMatchObject({ expanded: true });
    const options = within(menu()!).getAllByRole('radio');
    expect(options.map((o) => o.props.accessibilityLabel)).toEqual([
      'Cédula de ciudadanía',
      'Cédula de extranjería',
      'Tarjeta de identidad',
      'Pasaporte',
      'Permiso por Protección Temporal (PPT)',
    ]);
    expect(options.map((o) => o.props.accessibilityState.checked)).toEqual([true, false, false, false, false]);
    // El elegido en `selectedTint` y con el check de la marca.
    expect(flat(options[0]!).backgroundColor).toBe(lightPalette.selectedTint);
    expect(icons('check').map((i) => i.color)).toEqual([lightPalette.brand]);
  });

  test('abrir el menú baja el teclado (si no, en el teléfono tapa las opciones de abajo)', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    try {
      await renderDetails();
      await typeInto('Teléfono celular', '3104567890');
      expect(dismiss).not.toHaveBeenCalled();
      await fireEvent.press(documentButton());
      expect(dismiss).toHaveBeenCalledTimes(1);
      expect(menu()).not.toBeNull();
    } finally {
      dismiss.mockRestore();
    }
  });

  test('menú flotante: blanco, radio 20, relleno 6 y la sombra `menu`, a 66 del campo', async () => {
    await renderDetails();
    await fireEvent.press(documentButton());
    expect(flat(menu()!)).toMatchObject({
      position: 'absolute',
      top: 66,
      padding: 6,
      borderRadius: 20,
      backgroundColor: lightPalette.surface,
    });
    expect(flat(menu()!).boxShadow).toContain('0 12px 32px');
  });

  test('entra con resorte (`entering`)', async () => {
    await renderDetails();
    await fireEvent.press(documentButton());
    expect(menu()!.props.entering).toEqual(expect.any(Function));
  });

  test('con reduce motion el menú no tiene entrada', async () => {
    enableReduceMotion();
    await renderDetails();
    await settleReduceMotion();
    await fireEvent.press(documentButton());
    expect(menu()!.props.entering).toBeUndefined();
  });

  test('elegir pasaporte cierra el menú y cambia solo el teclado del número', async () => {
    await renderDetails();
    expect(screen.getByLabelText('Número de documento').props).toMatchObject({
      placeholder: 'Número de documento',
      keyboardType: 'number-pad',
    });
    await fireEvent.press(documentButton());
    await fireEvent.press(within(menu()!).getByRole('radio', { name: 'Pasaporte' }));
    expect(menu()).toBeNull();
    expect(documentButton().props.accessibilityLabel).toBe('Tipo de documento: Pasaporte');
    expect(screen.getByLabelText('Número de documento').props).toMatchObject({
      placeholder: 'Número de documento',
      keyboardType: 'default',
      autoCapitalize: 'characters',
    });
  });

  test('el fondo que cierra el menú llega hasta la barra aunque el contenido sea más bajo que la pantalla', async () => {
    await renderDetails();
    await fireEvent.press(documentButton());
    // El fondo es `absoluteFill` del contenido del scroll: sin crecer, en un teléfono alto quedaba un
    // hueco entre la tarjeta y la barra donde tocar no cerraba el menú.
    const content = flat({ props: { style: screen.getByTestId('traveler-details-scroll').props.contentContainerStyle } });
    expect(content).toMatchObject({ flexGrow: 1 });
    expect(flat(screen.getByTestId('document-type-backdrop'))).toMatchObject({ position: 'absolute', top: 0, bottom: 0 });
  });

  test('tocar fuera del menú lo cierra; el atrás de Android también (sin salir de la pantalla)', async () => {
    const { listeners, spy } = captureBackListeners();
    try {
      await renderDetails();
      await fireEvent.press(documentButton());
      await fireEvent.press(screen.getByTestId('document-type-backdrop'));
      expect(menu()).toBeNull();

      await fireEvent.press(documentButton());
      let consumed = false;
      await act(async () => {
        consumed = pressBack(listeners);
      });
      expect(consumed).toBe(true);
      expect(menu()).toBeNull();
      expect(fakeRouter.replace).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe('guardar', () => {
  test('las máscaras se aplican al escribir', async () => {
    await renderDetails();
    await typeInto('Fecha de nacimiento', '17041998');
    await typeInto('Teléfono celular', '3104567890');
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
    expect(screen.getByLabelText('Teléfono celular').props.value).toBe('310 456 7890');
  });

  test('si falta algo no guarda y avisa en cada campo', async () => {
    await renderDetails();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
    expect(screen.getByText('Escribe tu fecha de nacimiento.')).toBeOnTheScreen();
    expect(screen.getByText('Escribe tu celular.')).toBeOnTheScreen();
    expect(screen.getByText('Escribe un celular de contacto de emergencia.')).toBeOnTheScreen();
    expect(screen.getByText('Escribe el número de documento.')).toBeOnTheScreen();
    expect(profiles.savedDetails).toEqual([]);
    expect(fakeRouter.dismissTo).not.toHaveBeenCalled();
  });

  test('con todo bien guarda y, en el registro, lleva a Explorar', async () => {
    await renderDetails();
    await fillValid();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
    await act(async () => {});
    expect(profiles.savedDetails).toEqual([
      {
        birthDate: localDate(1998, 4, 17),
        phone: '3104567890',
        emergencyPhone: '3109876543',
        documentType: DocumentType.citizenId,
        documentNumber: '1020304050',
      },
    ]);
    expect(fakeRouter.dismissTo.mock.calls).toEqual([['/']]);
  });

  test('si falla se ve el error amable (una sola parada, `alert`) y no navega', async () => {
    profiles.saveFailure = new Error('sin red');
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await renderDetails();
      await fillValid();
      await fireEvent.press(screen.getByRole('button', { name: 'Guardar y continuar' }));
      await act(async () => {});
      expect(screen.getByRole('alert')).toHaveTextContent(/No pudimos guardar tus datos/);
      expect(fakeRouter.dismissTo).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  test('«Completar después» lleva a Explorar sin guardar', async () => {
    await renderDetails();
    await fillValid();
    await fireEvent.press(screen.getByRole('button', { name: 'Completar después' }));
    expect(profiles.savedDetails).toEqual([]);
    expect(fakeRouter.dismissTo.mock.calls).toEqual([['/']]);
  });

  test('rellena con lo que el perfil ya tenía', async () => {
    profiles.profile = testProfile({ withDetails: true });
    await renderDetails();
    expect(screen.getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
    expect(screen.getByLabelText('Teléfono celular').props.value).toBe('310 456 7890');
    expect(screen.getByLabelText('Celular de contacto de emergencia').props.value).toBe('3109876543');
    expect(screen.getByLabelText('Número de documento').props.value).toBe('1020304050');
  });
});

describe('volver en el registro', () => {
  test('sin historial (la cuenta recién creada) «Volver» lleva a Explorar', async () => {
    await renderDetails();
    await fireEvent.press(screen.getByRole('button', { name: 'Volver' }));
    expect(fakeRouter.replace.mock.calls).toEqual([['/']]);
  });

  test('el atrás de Android sin historial hace lo mismo en vez de cerrar la app', async () => {
    const { listeners, spy } = captureBackListeners();
    try {
      await renderDetails();
      let consumed = false;
      await act(async () => {
        consumed = pressBack(listeners);
      });
      expect(consumed).toBe(true);
      expect(fakeRouter.replace.mock.calls).toEqual([['/']]);
    } finally {
      spy.mockRestore();
    }
  });

  test('con historial el atrás de Android es el del sistema', async () => {
    fakeRouter.canGoBack.mockImplementation(() => true);
    const { listeners, spy } = captureBackListeners();
    try {
      await renderDetails({ from: '/checkout/p1/f1' });
      let consumed = true;
      await act(async () => {
        consumed = pressBack(listeners);
      });
      expect(consumed).toBe(false);
    } finally {
      spy.mockRestore();
    }
  });
});
