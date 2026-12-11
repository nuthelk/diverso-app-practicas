import { act, renderHook } from '@testing-library/react-native';

import { DiversoError, DocumentType } from '@/core';
import { PaymentOutcome } from '@/features/checkout/model/payment-outcome';
import { PENDING_BOOKING, useCheckoutViewModel } from '@/features/checkout/view-models/useCheckoutViewModel';

import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';
import {
  ADULT_COMPANION,
  ADULT_INPUT,
  MINOR_COMPANION,
  MINOR_INPUT,
  fillCompanion,
  fillCompanions,
} from '../support/companions';
import { testPendingBooking, FakeBookings } from '../support/fake-bookings';
import { testPlanDate } from '../support/fake-catalog';

/**
 * «Tus acompañantes» en el view model del checkout (S1–S5): con más de una persona hay `pax − 1`
 * formularios; para pagar hacen falta todos válidos y la declaración; el orden es crear la reserva →
 * `guardar_acompanantes` → abrir el pago; con una sola persona el flujo no cambia.
 */

const planDate = testPlanDate();

let bookings: FakeBookings;
let profiles: FakeProfileRepository;
let detours: number;

beforeEach(() => {
  bookings = new FakeBookings();
  profiles = new FakeProfileRepository();
  detours = 0;
});

/** Abre el pago anotando su orden entre las llamadas de la base. */
const openPayment = (outcome: PaymentOutcome = PaymentOutcome.completed) => async (id: string) => {
  bookings.calls.push(`open:${id}`);
  return outcome;
};

async function setup() {
  return renderHook(() =>
    useCheckoutViewModel(
      { bookings, profiles },
      { vibrate: () => {}, onMissingTravelerDetails: () => detours++, departure: planDate.date },
    ),
  );
}

describe('cuántos formularios', () => {
  test('con una persona no hay formularios ni declaración', async () => {
    const { result } = await setup();
    expect(result.current.companions.count).toBe(0);
    expect(result.current.companions.forms).toEqual([]);
  });

  test('los formularios siguen a las personas: pax − 1', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(4));
    expect(result.current.companions.count).toBe(3);
    expect(result.current.companions.forms).toHaveLength(3);
    await act(() => result.current.setPax(2));
    expect(result.current.companions.forms).toHaveLength(1);
  });

  test('lo escrito se conserva al cambiar las personas, también al volver a subir', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(3));
    await fillCompanion(result, 0, ADULT_INPUT);
    await fillCompanion(result, 1, MINOR_INPUT);

    await act(() => result.current.setPax(2));
    expect(result.current.companions.forms[0]).toMatchObject({ name: 'Camila Restrepo Gómez', birthDate: '17/04/1998' });

    await act(() => result.current.setPax(3));
    expect(result.current.companions.forms[1]).toMatchObject({
      name: 'Mateo Restrepo',
      documentType: DocumentType.civilRegistry,
      emergencyPhone: '3101234567',
    });
  });

  test('la fecha lleva su máscara y el celular se deja como se escribe (puede ser internacional)', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanion(result, 0, ADULT_INPUT);
    expect(result.current.companions.forms[0]).toMatchObject({
      birthDate: '17/04/1998',
      phone: '300 123 4567',
      emergencyPhone: '+34 600 111 222',
    });
  });

  test('con una reserva pendiente de 3 personas pide los 2 acompañantes aunque el selector siga en 1', async () => {
    bookings.pending = testPendingBooking({ pax: 3 });
    const { result } = await setup();
    await act(() => result.current.loadPending(planDate));
    expect(result.current.pax).toBe(1);
    expect(result.current.companions.count).toBe(2);
    await act(() => result.current.cancelPending());
    expect(result.current.companions.count).toBe(0);
  });
});

describe('el menú del tipo de documento', () => {
  test('se abre uno solo a la vez, elegir un tipo lo cierra y cerrar lo deja todo cerrado', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(3));
    await act(() => result.current.companions.toggleMenu(0));
    expect(result.current.companions.forms.map((f) => f.menuOpen)).toEqual([true, false]);
    await act(() => result.current.companions.toggleMenu(1));
    expect(result.current.companions.forms.map((f) => f.menuOpen)).toEqual([false, true]);
    await act(() => result.current.companions.setDocumentType(1, DocumentType.passport));
    expect(result.current.companions.forms[1]).toMatchObject({ menuOpen: false, documentType: DocumentType.passport });
    await act(() => result.current.companions.toggleMenu(0));
    await act(() => result.current.companions.closeMenu());
    expect(result.current.companions.forms.map((f) => f.menuOpen)).toEqual([false, false]);
  });

  test('todos los tipos, con el registro civil, están disponibles', async () => {
    const { result } = await setup();
    expect(result.current.companions.documentTypes).toEqual([
      DocumentType.citizenId,
      DocumentType.foreignerId,
      DocumentType.identityCard,
      DocumentType.passport,
      DocumentType.temporaryProtectionPermit,
      DocumentType.civilRegistry,
    ]);
  });
});

describe('pagar con acompañantes', () => {
  test('formularios vacíos: no reserva, no guarda, no abre el pago; avisa en cada campo y arriba', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await act(() => result.current.pay(planDate, openPayment()));

    expect(bookings.calls).toEqual([]);
    expect(result.current.bookingId).toBeNull();
    expect(result.current.processing).toBe(false);
    expect(result.current.error).toBe('Revisa los datos de tus acompañantes y marca la declaración antes de pagar.');
    expect(result.current.companions.attempts).toBe(1);
    expect(result.current.companions.forms[0]!.errors).toEqual({
      name: 'Escribe el nombre completo.',
      birthDate: 'Escribe la fecha de nacimiento.',
      documentType: null,
      documentNumber: 'Escribe el número de documento.',
      phone: 'Escribe el celular.',
      emergencyPhone: 'Escribe un celular de contacto de emergencia.',
    });
    expect(result.current.companions.authorizationError).toBe('Marca la declaración para continuar.');
  });

  test('antes de intentar pagar no hay avisos (no se regaña mientras se escribe)', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    expect(result.current.companions.forms[0]!.errors).toEqual({
      name: null,
      birthDate: null,
      documentType: null,
      documentNumber: null,
      phone: null,
      emergencyPhone: null,
    });
    expect(result.current.companions.authorizationError).toBeNull();
  });

  test('todo válido pero sin la declaración: no avanza y lo dice', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [ADULT_INPUT], { declare: false });
    await act(() => result.current.pay(planDate, openPayment()));
    expect(bookings.calls).toEqual([]);
    expect(result.current.companions.forms[0]!.errors.name).toBeNull();
    expect(result.current.companions.authorizationError).toBe('Marca la declaración para continuar.');
    expect(result.current.error).not.toBeNull();
  });

  test('con la declaración marcada y un acompañante mal, no avanza y marca solo ese campo; al corregirlo el aviso se va', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [{ ...ADULT_INPUT, name: 'Camila', emergencyPhone: '123' }]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(bookings.calls).toEqual([]);
    expect(result.current.companions.forms[0]!.errors).toMatchObject({
      name: 'Escribe nombre y apellido.',
      emergencyPhone: 'Escribe un celular de 10 dígitos que empiece por 3, o uno internacional que empiece por +.',
      phone: null,
    });
    await act(() => result.current.companions.setField(0, 'name', 'Camila Restrepo'));
    expect(result.current.companions.forms[0]!.errors.name).toBeNull();
    expect(result.current.companions.forms[0]!.errors.emergencyPhone).not.toBeNull();
  });

  test('cédula para un menor y registro civil para un adulto: el aviso va en el tipo de documento (a la fecha de la salida)', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(3));
    await fillCompanions(result, [
      { ...MINOR_INPUT, documentType: DocumentType.citizenId },
      { ...ADULT_INPUT, documentType: DocumentType.civilRegistry },
    ]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(result.current.companions.forms.map((f) => f.errors.documentType)).toEqual([
      'La cédula de ciudadanía es solo para mayores de edad. Para un menor usa tarjeta de identidad o registro civil.',
      'El registro civil es solo para menores de edad.',
    ]);
    expect(bookings.calls).toEqual([]);
  });

  test('el celular de un menor es opcional y el de emergencia no', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [{ ...MINOR_INPUT, emergencyPhone: '' }]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(result.current.companions.forms[0]!.errors).toMatchObject({
      phone: null,
      emergencyPhone: 'Escribe un celular de contacto de emergencia.',
    });
  });

  test('todo bien: reserva → guardar_acompanantes (una vez, normalizado, con la declaración) → abre el pago, en ese orden', async () => {
    const { result } = await setup();
    await act(() => result.current.setPax(3));
    await fillCompanions(result, [ADULT_INPUT, MINOR_INPUT]);
    await act(() => result.current.pay(planDate, openPayment()));

    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 3 }]);
    expect(bookings.savedCompanions).toEqual([
      { bookingId: 'nueva-1', companions: [ADULT_COMPANION, MINOR_COMPANION], authorization: true },
    ]);
    expect(bookings.calls).toEqual(['createBooking', 'saveCompanions', 'open:nueva-1']);
    expect(result.current.error).toBeNull();
    expect(result.current.processing).toBe(false);
  });

  test('con una sola persona nada cambia: ni formularios, ni guardar_acompanantes', async () => {
    const { result } = await setup();
    await act(() => result.current.pay(planDate, openPayment()));
    expect(bookings.calls).toEqual(['createBooking', 'open:nueva-1']);
    expect(bookings.savedCompanions).toEqual([]);
  });

  test('si faltan los datos del comprador va a «Completa tus datos» antes de reservar o guardar nada, y los acompañantes escritos se conservan', async () => {
    profiles.profile = testProfile({ withDetails: false });
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [ADULT_INPUT]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(detours).toBe(1);
    expect(bookings.calls).toEqual([]);
    expect(result.current.companions.forms[0]!.name).toBe('Camila Restrepo Gómez');
    expect(result.current.companions.authorization).toBe(true);

    profiles.profile = testProfile({ withDetails: true });
    await act(() => result.current.pay(planDate, openPayment()));
    expect(bookings.calls).toEqual(['createBooking', 'saveCompanions', 'open:nueva-1']);
  });
});

describe('errores de guardar_acompanantes', () => {
  test.each([
    ['RESERVA_NO_EXISTE', 'No encontramos esa reserva.'],
    ['RESERVA_NO_EDITABLE', 'Esta reserva ya no se puede modificar: venció o ya está pagada.'],
    ['ACOMPANANTES_CANTIDAD', 'El número de acompañantes no coincide con las personas de la reserva. Revisa los formularios.'],
    [
      'ACOMPANANTE_INVALIDO',
      'Revisa los datos de tus acompañantes: alguno no cumple las reglas (nombre completo, fecha, documento o celulares).',
    ],
    ['AUTORIZACION_REQUERIDA', 'Marca la declaración sobre la autorización de tus acompañantes para continuar.'],
    ['PERFIL_INCOMPLETO', 'Completa tus datos de viajero, incluido el celular de contacto de emergencia, antes de pagar.'],
    ['ACOMPANANTES_INCOMPLETOS', 'Faltan los datos de tus acompañantes o su declaración. Complétalos antes de pagar.'],
  ])('%s se muestra en español y no abre el pago', async (code, message) => {
    bookings.saveCompanionsFailure = new DiversoError(code);
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [ADULT_INPUT]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(result.current.error).toBe(message);
    expect(bookings.calls).toEqual(['createBooking']);
    expect(result.current.processing).toBe(false);
  });

  test('con la reserva ya creada, corregir y reintentar NO crea otra: guarda de nuevo y abre el pago', async () => {
    bookings.saveCompanionsFailure = new DiversoError('ACOMPANANTE_INVALIDO');
    const { result } = await setup();
    await act(() => result.current.setPax(2));
    await fillCompanions(result, [ADULT_INPUT]);
    await act(() => result.current.pay(planDate, openPayment()));
    expect(result.current.bookingId).toBe('nueva-1');
    // Lo escrito sigue ahí y la reserva fija las personas.
    expect(result.current.companions.forms[0]!.name).toBe('Camila Restrepo Gómez');
    await act(() => result.current.setPax(5));
    expect(result.current.pax).toBe(2);

    bookings.saveCompanionsFailure = null;
    await act(() => result.current.companions.setField(0, 'name', 'Camila Restrepo'));
    await act(() => result.current.pay(planDate, openPayment()));
    expect(bookings.createdBookings).toHaveLength(1);
    expect(bookings.savedCompanions.map((s) => [s.bookingId, s.companions[0]!.name])).toEqual([['nueva-1', 'Camila Restrepo']]);
    expect(bookings.calls).toEqual(['createBooking', 'saveCompanions', 'open:nueva-1']);
    expect(result.current.error).toBeNull();
  });

  test('un fallo inesperado deja el mensaje genérico y tampoco abre el pago', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      bookings.saveCompanionsFailure = new Error('sin red');
      const { result } = await setup();
      await act(() => result.current.setPax(2));
      await fillCompanions(result, [ADULT_INPUT]);
      await act(() => result.current.pay(planDate, openPayment()));
      expect(result.current.error).toBe('No pudimos iniciar el pago. Intenta de nuevo.');
      expect(bookings.calls).toEqual(['createBooking']);
    } finally {
      warn.mockRestore();
    }
  });
});

describe('«Completar pago» de una reserva pendiente', () => {
  test('con más de una persona también exige los acompañantes antes de abrir el pago, y los guarda en ESA reserva', async () => {
    bookings.pending = testPendingBooking({ pax: 2 });
    const { result } = await setup();
    await act(() => result.current.loadPending(planDate));

    await act(() => result.current.pay(PENDING_BOOKING, openPayment()));
    expect(bookings.calls).toEqual([]);
    expect(result.current.bookingId).toBeNull();
    expect(result.current.pending).not.toBeNull();
    expect(result.current.error).toBe('Revisa los datos de tus acompañantes y marca la declaración antes de pagar.');

    await fillCompanions(result, [ADULT_INPUT]);
    await act(() => result.current.pay(PENDING_BOOKING, openPayment()));
    expect(bookings.savedCompanions).toEqual([{ bookingId: 'pend-1', companions: [ADULT_COMPANION], authorization: true }]);
    expect(bookings.calls).toEqual(['saveCompanions', 'open:pend-1']);
    expect(bookings.createdBookings).toEqual([]);
    expect(result.current.pax).toBe(2);
  });

  test('una pendiente de una sola persona sigue igual: abre el pago sin guardar nada', async () => {
    bookings.pending = testPendingBooking({ pax: 1 });
    const { result } = await setup();
    await act(() => result.current.loadPending(planDate));
    await act(() => result.current.pay(PENDING_BOOKING, openPayment()));
    expect(bookings.calls).toEqual(['open:pend-1']);
  });
});
