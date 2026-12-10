import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { DiversoError, DocumentType, type BookingRepository, type CatalogRepository, type Public } from '@/core';
import { CheckoutView } from '@/features/checkout/views/CheckoutView';

import { resetFakeRouter } from '../../../support/fake-expo-router';
import { FakeProfileRepository } from '../../../support/fake-profile-repository';
import { renderScreen, restoreWindowSize, setWindowSize } from '../../../support/render-screen';
import { stub, testDependencies } from '../../../support/test-dependencies';
import {
  ADULT_COMPANION,
  ADULT_INPUT,
  DECLARATION_TEXT,
  MINOR_COMPANION,
  MINOR_INPUT,
  acceptDeclaration,
  fillCompanionForm,
} from '../support/companions';
import { FakeBookings, testPendingBooking } from '../support/fake-bookings';
import { FakeCatalog, testPlan, testPlanDate } from '../support/fake-catalog';
import { FakePaymentGateway } from '../support/fake-payment-gateway';

jest.mock('expo-router', () => require('../../../support/fake-expo-router'));

let webview: Record<string, any> | null = null;
jest.mock('react-native-webview', () => ({
  WebView: (props: Record<string, unknown>) => {
    webview = props;
    return null;
  },
}));

/**
 * «Tus acompañantes» en el checkout (S1–S5): con más de una persona, un formulario por acompañante
 * y la declaración antes de pagar; con una sola, la pantalla de siempre. La lógica (orden de las
 * llamadas, normalización, errores de la base) está en `checkout-companions.test.ts`; aquí, lo que
 * ve y toca la persona.
 */

const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) ?? {};

let bookings: FakeBookings;
let gateway: FakePaymentGateway;

beforeEach(() => {
  resetFakeRouter();
  webview = null;
  bookings = new FakeBookings();
  gateway = new FakePaymentGateway();
  gateway.checkoutUrl = 'https://checkout.wompi.co/p/?public-key=pub_test_x&reference=DIV-1';
});
afterEach(restoreWindowSize);

async function openCheckout({ spots = 8 }: { spots?: number } = {}) {
  await setWindowSize(900, 4000);
  const catalog = new FakeCatalog({ details: { 'plan-1': testPlan({ dates: [testPlanDate('fecha-1', { spots })] }) } });
  await renderScreen(<CheckoutView planId="plan-1" dateId="fecha-1" />, {
    dependencies: testDependencies({
      catalog: stub<Public<CatalogRepository>>('CatalogRepository', catalog),
      bookings: stub<Public<BookingRepository>>('BookingRepository', bookings),
      gateway,
      profiles: new FakeProfileRepository(),
    }),
  });
  await screen.findByText('¿Cuántos viajan?');
}

const addPerson = () => fireEvent.press(screen.getByRole('button', { name: 'Agregar una persona' }));
const removePerson = () => fireEvent.press(screen.getByRole('button', { name: 'Quitar una persona' }));
const pay = () => fireEvent.press(screen.getByRole('button', { name: 'Pagar con Wompi' }));
const form = (index: number) => within(screen.getByTestId(`companion-${index}`));

describe('cuántos formularios', () => {
  test('con una sola persona no hay paso de acompañantes ni declaración: la pantalla de siempre', async () => {
    await openCheckout();
    expect(screen.queryByText('Tus acompañantes')).toBeNull();
    expect(screen.queryByTestId('companion-0')).toBeNull();
    expect(screen.queryByRole('checkbox', { name: DECLARATION_TEXT })).toBeNull();

    await pay();
    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 1 }]);
    expect(bookings.savedCompanions).toEqual([]);
    expect(gateway.startedCheckouts).toHaveLength(1);
  });

  test('con 3 personas hay «Tus acompañantes» con 2 formularios, y siguen al número de personas', async () => {
    await openCheckout();
    await addPerson();
    await addPerson();
    expect(screen.getByRole('header', { name: 'Tus acompañantes' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Acompañante 1' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Acompañante 2' })).toBeOnTheScreen();
    expect(screen.queryByTestId('companion-2')).toBeNull();

    await removePerson();
    expect(screen.queryByTestId('companion-1')).toBeNull();
    expect(screen.getByTestId('companion-0')).toBeOnTheScreen();

    await removePerson();
    expect(screen.queryByText('Tus acompañantes')).toBeNull();
  });

  test('lo escrito se conserva al quitar y volver a sumar personas', async () => {
    await openCheckout();
    await addPerson();
    await fillCompanionForm(0, ADULT_INPUT);
    await removePerson();
    await addPerson();
    expect(form(0).getByLabelText('Nombre completo').props.value).toBe('Camila Restrepo Gómez');
    expect(form(0).getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
  });

  test('el paso va entre «Personas» y «Pago»', async () => {
    await openCheckout();
    await addPerson();
    const headers = screen.getAllByRole('header');
    const position = (name: string) => headers.indexOf(screen.getByRole('header', { name }));
    expect(position('Personas')).toBeGreaterThan(-1);
    expect(position('Personas')).toBeLessThan(position('Tus acompañantes'));
    expect(position('Tus acompañantes')).toBeLessThan(position('Pago'));
  });
});

describe('cada formulario', () => {
  test('nombre completo, fecha, tipo y número de documento, celular («opcional para menores de edad») y emergencia', async () => {
    await openCheckout();
    await addPerson();
    const f = form(0);
    expect(f.getByLabelText('Nombre completo').props).toMatchObject({
      autoCapitalize: 'words',
      autoComplete: 'name',
      textContentType: 'name',
    });
    expect(f.getByLabelText('Fecha de nacimiento').props).toMatchObject({
      placeholder: 'Fecha de nacimiento',
      keyboardType: 'number-pad',
      maxLength: 10,
    });
    expect(f.getByTestId('document-type-button').props.accessibilityLabel).toBe('Tipo de documento: Cédula de ciudadanía');
    expect(f.getByLabelText('Número de documento').props).toMatchObject({ keyboardType: 'number-pad' });
    expect(f.getByLabelText('Celular (opcional para menores de edad)').props).toMatchObject({ keyboardType: 'phone-pad' });
    expect(f.getByLabelText('Celular de contacto de emergencia').props).toMatchObject({ keyboardType: 'phone-pad' });
  });

  test('el tipo de documento ofrece los 6 tipos, con «Registro civil», y la lista empuja el contenido (no flota sobre los campos)', async () => {
    await openCheckout();
    await addPerson();
    await fireEvent.press(form(0).getByTestId('document-type-button'));
    const menu = form(0).getByTestId('document-type-menu');
    expect(within(menu).getAllByRole('radio').map((o) => o.props.accessibilityLabel)).toEqual([
      'Cédula de ciudadanía',
      'Cédula de extranjería',
      'Tarjeta de identidad',
      'Pasaporte',
      'Permiso por Protección Temporal (PPT)',
      'Registro civil',
    ]);
    expect(flat(menu).position).not.toBe('absolute');

    await fireEvent.press(form(0).getByTestId('document-type-option-rc'));
    expect(form(0).queryByTestId('document-type-menu')).toBeNull();
    expect(form(0).getByTestId('document-type-button').props.accessibilityLabel).toBe('Tipo de documento: Registro civil');
  });

  test('el pasaporte cambia el teclado del número a uno con letras', async () => {
    await openCheckout();
    await addPerson();
    await fireEvent.press(form(0).getByTestId('document-type-button'));
    await fireEvent.press(form(0).getByTestId(`document-type-option-${DocumentType.passport}`));
    expect(form(0).getByLabelText('Número de documento').props).toMatchObject({ keyboardType: 'default', autoCapitalize: 'characters' });
  });

  test('«siguiente» recorre los campos en orden, también entre acompañantes, y «listo» cierra el último', async () => {
    await openCheckout();
    await addPerson();
    await addPerson();
    const labels = ['Nombre completo', 'Fecha de nacimiento', 'Número de documento', 'Celular (opcional para menores de edad)'];
    for (const label of labels) expect([label, form(0).getByLabelText(label).props.returnKeyType]).toEqual([label, 'next']);
    expect(form(0).getByLabelText('Celular de contacto de emergencia').props.returnKeyType).toBe('next');
    expect(form(1).getByLabelText('Celular de contacto de emergencia').props.returnKeyType).toBe('done');
  });

  test('las áreas táctiles llegan a 44: el tipo de documento (60) y las opciones del menú (48)', async () => {
    await openCheckout();
    await addPerson();
    expect(flat(form(0).getByTestId('document-type-button')).height).toBeGreaterThanOrEqual(44);
    await fireEvent.press(form(0).getByTestId('document-type-button'));
    for (const option of within(form(0).getByTestId('document-type-menu')).getAllByRole('radio')) {
      expect(flat(option).minHeight).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('la declaración', () => {
  test('es una casilla sin marcar con el texto exacto del contrato', async () => {
    await openCheckout();
    await addPerson();
    const checkbox = screen.getByRole('checkbox', { name: DECLARATION_TEXT });
    expect(checkbox.props.accessibilityState).toMatchObject({ checked: false });
    expect(within(checkbox).getByText(DECLARATION_TEXT)).toBeOnTheScreen();
    await acceptDeclaration();
    expect(screen.getByRole('checkbox', { name: DECLARATION_TEXT }).props.accessibilityState).toMatchObject({ checked: true });
  });
});

describe('pagar', () => {
  test('con los formularios vacíos no reserva ni abre Wompi: avisa en cada campo, en la declaración y arriba (alerta)', async () => {
    await openCheckout();
    await addPerson();
    await pay();

    expect(bookings.calls).toEqual([]);
    expect(gateway.startedCheckouts).toEqual([]);
    expect(webview).toBeNull();
    const f = form(0);
    expect(f.getByText('Escribe el nombre completo.')).toBeOnTheScreen();
    expect(f.getByText('Escribe la fecha de nacimiento.')).toBeOnTheScreen();
    expect(f.getByText('Escribe el número de documento.')).toBeOnTheScreen();
    expect(f.getByText('Escribe el celular.')).toBeOnTheScreen();
    expect(f.getByText('Escribe un celular de contacto de emergencia.')).toBeOnTheScreen();
    expect(screen.getByText('Marca la declaración para continuar.')).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toHaveTextContent(/Revisa los datos de tus acompañantes y marca la declaración antes de pagar\./);
    // El botón sigue disponible para reintentar.
    expect(screen.getByRole('button', { name: 'Pagar con Wompi' })).toBeEnabled();
  });

  test('con todo válido pero sin la declaración tampoco avanza', async () => {
    await openCheckout();
    await addPerson();
    await fillCompanionForm(0, ADULT_INPUT);
    await pay();
    expect(bookings.calls).toEqual([]);
    expect(screen.getByText('Marca la declaración para continuar.')).toBeOnTheScreen();
    expect(form(0).queryByText('Escribe el nombre completo.')).toBeNull();

    await acceptDeclaration();
    expect(screen.queryByText('Marca la declaración para continuar.')).toBeNull();
  });

  test('un menor con cédula: el aviso explica la regla bajo el tipo de documento', async () => {
    await openCheckout();
    await addPerson();
    await fillCompanionForm(0, { ...MINOR_INPUT, documentType: DocumentType.citizenId });
    await acceptDeclaration();
    await pay();
    expect(
      form(0).getByText('La cédula de ciudadanía es solo para mayores de edad. Para un menor usa tarjeta de identidad o registro civil.'),
    ).toBeOnTheScreen();
    expect(bookings.calls).toEqual([]);
  });

  test('con todo bien: crea la reserva, guarda los acompañantes una sola vez, normalizados, y abre Wompi', async () => {
    await openCheckout();
    await addPerson();
    await addPerson();
    await fillCompanionForm(0, ADULT_INPUT);
    await fillCompanionForm(1, MINOR_INPUT);
    await acceptDeclaration();
    await pay();

    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 3 }]);
    expect(bookings.savedCompanions).toEqual([
      { bookingId: 'nueva-1', companions: [ADULT_COMPANION, MINOR_COMPANION], authorization: true },
    ]);
    expect(bookings.calls).toEqual(['createBooking', 'saveCompanions']);
    expect(gateway.startedCheckouts.map((c) => c.bookingId)).toEqual(['nueva-1']);
    expect(screen.getByText('Pago de prueba con Wompi')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('si la base rechaza a un acompañante lo dice en español, no abre Wompi y deja corregir sin perder lo escrito', async () => {
    bookings.saveCompanionsFailure = new DiversoError('ACOMPANANTE_INVALIDO');
    await openCheckout();
    await addPerson();
    await fillCompanionForm(0, ADULT_INPUT);
    await acceptDeclaration();
    await pay();

    expect(screen.getByRole('alert')).toHaveTextContent(
      /Revisa los datos de tus acompañantes: alguno no cumple las reglas \(nombre completo, fecha, documento o celulares\)\./,
    );
    expect(gateway.startedCheckouts).toEqual([]);
    expect(form(0).getByLabelText('Nombre completo').props.value).toBe('Camila Restrepo Gómez');
    // La reserva ya existe: las personas quedan fijas.
    expect(screen.getByRole('button', { name: 'Agregar una persona' })).toBeDisabled();

    bookings.saveCompanionsFailure = null;
    await pay();
    expect(bookings.createdBookings).toHaveLength(1);
    expect(gateway.startedCheckouts.map((c) => c.bookingId)).toEqual(['nueva-1']);
  });
});

describe('calendario de la fecha de nacimiento', () => {
  const calendarOf = (index: number) => form(index).getByRole('button', { name: 'Elegir fecha en el calendario' });
  const pick = (name: string) => fireEvent.press(within(screen.getByTestId('birth-date-sheet')).getByRole('button', { name }));

  test('cada acompañante tiene su ícono de calendario junto a la fecha', async () => {
    await openCheckout();
    await addPerson();
    await addPerson();
    expect(calendarOf(0)).toBeOnTheScreen();
    expect(calendarOf(1)).toBeOnTheScreen();
    expect(screen.queryByTestId('birth-date-sheet')).toBeNull();
  });

  test('elegir la fecha en el calendario llena solo la de ese acompañante y pasa la validación al pagar', async () => {
    await openCheckout();
    await addPerson();
    await addPerson();
    await fillCompanionForm(0, ADULT_INPUT);
    await fillCompanionForm(1, { ...MINOR_INPUT, birthDate: '' });
    await acceptDeclaration();

    await fireEvent.press(calendarOf(1));
    await pick('2015');
    await pick('marzo de 2015');
    await pick('5 de marzo de 2015');

    expect(form(1).getByLabelText('Fecha de nacimiento').props.value).toBe('05/03/2015');
    expect(form(0).getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
    await pay();
    expect(bookings.savedCompanions).toEqual([
      { bookingId: 'nueva-1', companions: [ADULT_COMPANION, MINOR_COMPANION], authorization: true },
    ]);
  });

  test('con la fecha en blanco al pagar avisa; al elegirla en el calendario el aviso se va', async () => {
    await openCheckout();
    await addPerson();
    await fillCompanionForm(0, { ...ADULT_INPUT, birthDate: '' });
    await acceptDeclaration();
    await pay();
    expect(form(0).getByText('Escribe la fecha de nacimiento.')).toBeOnTheScreen();

    await fireEvent.press(calendarOf(0));
    await pick('1998');
    await pick('abril de 1998');
    await pick('17 de abril de 1998');
    expect(form(0).queryByText('Escribe la fecha de nacimiento.')).toBeNull();
    expect(form(0).getByLabelText('Fecha de nacimiento').props.value).toBe('17/04/1998');
  });
});

describe('«Completar pago» de una reserva pendiente con más de una persona', () => {
  test('muestra los formularios de los acompañantes y no abre el pago hasta tenerlos', async () => {
    bookings.pending = testPendingBooking({ pax: 2 });
    await openCheckout();
    await screen.findByText('Completar pago');
    expect(screen.getByTestId('companion-0')).toBeOnTheScreen();
    expect(screen.queryByTestId('companion-1')).toBeNull();

    await fireEvent.press(screen.getByText('Completar pago'));
    expect(gateway.startedCheckouts).toEqual([]);
    expect(screen.getByText('Escribe el nombre completo.')).toBeOnTheScreen();

    await fillCompanionForm(0, ADULT_INPUT);
    await acceptDeclaration();
    await act(async () => {
      await fireEvent.press(screen.getByText('Completar pago'));
    });
    expect(bookings.savedCompanions).toEqual([{ bookingId: 'pend-1', companions: [ADULT_COMPANION], authorization: true }]);
    expect(gateway.startedCheckouts.map((c) => c.bookingId)).toEqual(['pend-1']);
    expect(bookings.createdBookings).toEqual([]);
  });
});
