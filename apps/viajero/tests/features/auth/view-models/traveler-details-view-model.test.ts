import { act, renderHook } from '@testing-library/react-native';

import { DocumentType, localDate, utcDate } from '@/core';
import {
  DEFAULT_DETAILS_INTRO,
  PAYMENT_DETAILS_INTRO,
  useTravelerDetailsViewModel,
} from '@/features/auth/view-models/useTravelerDetailsViewModel';

import { createGate } from '../../../support/gate';
import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';

/**
 * `useTravelerDetailsViewModel` («Completa tus datos», `/registro/datos`, T17): máscaras, tipo de
 * documento con su teclado y placeholder, validación antes de enviar, guardar y volver a `desde`
 * (con la misma validación que el guard), «Completar después» y errores sin datos sensibles en el
 * registro. Navegar es de la vista: el VM avisa el destino con `onDone`.
 */

/** 27 de noviembre de 2026, 10:00 en Bogotá. */
const now = utcDate(2026, 11, 27, 15);

let profiles: FakeProfileRepository;
let destinations: string[];
let warn: jest.SpyInstance;

beforeEach(() => {
  profiles = new FakeProfileRepository({ profile: testProfile({ withDetails: false }) });
  destinations = [];
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

async function setup(from: string | null = null) {
  return renderHook(() =>
    useTravelerDetailsViewModel({ profiles, from, onDone: (d) => void destinations.push(d), clock: () => now }),
  );
}

type Vm = ReturnType<typeof useTravelerDetailsViewModel>;

async function fill(
  r: { current: Vm },
  { birth = '17041998', phone = '3104567890', emergency = '3109876543', number = '1.020.304.050' } = {},
) {
  await act(() => r.current.setBirthDate(birth));
  await act(() => r.current.setPhone(phone));
  await act(() => r.current.setEmergencyPhone(emergency));
  await act(() => r.current.setDocumentNumber(number));
}

describe('estado inicial', () => {
  test('cédula de ciudadanía elegida, campos vacíos y sin avisos', async () => {
    const { result } = await setup();
    expect(result.current).toMatchObject({
      birthDate: '',
      phone: '',
      emergencyPhone: '',
      documentType: DocumentType.citizenId,
      documentLabel: 'Cédula de ciudadanía',
      documentNumber: '',
      menuOpen: false,
      saving: false,
      error: null,
      errors: { birthDate: null, phone: null, emergencyPhone: null, documentNumber: null },
    });
  });

  test('sin `desde` es el paso 2 del registro: barra de progreso, «Completar después» y el texto del mockup', async () => {
    const { result } = await setup();
    expect(result.current.isSignUpStep).toBe(true);
    expect(result.current.destination).toBe('/');
    expect(result.current.intro).toBe(DEFAULT_DETAILS_INTRO);
    expect(DEFAULT_DETAILS_INTRO).toBe('Las agencias los necesitan para el seguro y la lista de viajeros de cada salida.');
  });

  test('con `desde` en un pago no es el registro: explica que hacen falta para pagar', async () => {
    const { result } = await setup('/checkout/p1/f1');
    expect(result.current.isSignUpStep).toBe(false);
    expect(result.current.destination).toBe('/checkout/p1/f1');
    expect(result.current.intro).toBe(PAYMENT_DETAILS_INTRO);
    expect(PAYMENT_DETAILS_INTRO).toBe(
      'Antes de pagar, completa tus datos: las agencias los necesitan para el seguro y la lista de viajeros.',
    );
  });

  test('con `desde` fuera de un pago (Perfil en T18) vuelve ahí, con el texto del mockup', async () => {
    const { result } = await setup('/perfil');
    expect(result.current.isSignUpStep).toBe(false);
    expect(result.current.intro).toBe(DEFAULT_DETAILS_INTRO);
  });

  test('un `desde` que el guard no aceptaría (o esta misma pantalla) se ignora: es el registro', async () => {
    for (const bad of ['//evil.com', 'https://x.com', '/login', '/registro', '/consentimiento', '/registro/datos?desde=%2F']) {
      const { result, unmount } = await setup(bad);
      expect([bad, result.current.isSignUpStep]).toEqual([bad, true]);
      await unmount();
    }
  });
});

describe('campos', () => {
  test('la fecha y el celular llevan su máscara', async () => {
    const { result } = await setup();
    await act(() => result.current.setBirthDate('17041998'));
    await act(() => result.current.setPhone('3104567890'));
    expect(result.current.birthDate).toBe('17/04/1998');
    expect(result.current.phone).toBe('310 456 7890');
  });

  test('el menú se abre y se cierra; elegir un tipo lo cierra y cambia placeholder y teclado', async () => {
    const { result } = await setup();
    expect(result.current.documentPlaceholder).toBe('1.000.000.000');
    expect(result.current.documentKeyboard).toBe('number-pad');

    await act(() => result.current.toggleMenu());
    expect(result.current.menuOpen).toBe(true);
    await act(() => result.current.setDocumentType(DocumentType.passport));
    expect(result.current.menuOpen).toBe(false);
    expect(result.current.documentLabel).toBe('Pasaporte');
    expect(result.current.documentPlaceholder).toBe('AB123456');
    expect(result.current.documentKeyboard).toBe('default');

    for (const [type, placeholder] of [
      [DocumentType.foreignerId, '1234567'],
      [DocumentType.identityCard, '1.000.000.000'],
      [DocumentType.temporaryProtectionPermit, '1234567'],
    ] as const) {
      await act(() => result.current.setDocumentType(type));
      expect([type, result.current.documentPlaceholder, result.current.documentKeyboard]).toEqual([type, placeholder, 'number-pad']);
    }

    await act(() => result.current.toggleMenu());
    await act(() => result.current.closeMenu());
    expect(result.current.menuOpen).toBe(false);
  });

  test('el celular de emergencia se guarda como se escribe (puede ser internacional): sin máscara', async () => {
    const { result } = await setup();
    await act(() => result.current.setEmergencyPhone('+34 600 111 222'));
    expect(result.current.emergencyPhone).toBe('+34 600 111 222');
  });

  test('el tipo de documento del comprador no ofrece «Registro civil» (es para menores acompañantes)', async () => {
    const { result } = await setup();
    expect(result.current.documentTypes).toEqual([
      DocumentType.citizenId,
      DocumentType.foreignerId,
      DocumentType.identityCard,
      DocumentType.passport,
      DocumentType.temporaryProtectionPermit,
    ]);
  });

  test('load rellena con lo que ya tiene el perfil (celular con máscara, fecha DD/MM/AAAA)', async () => {
    profiles.profile = testProfile({ withDetails: true, documentType: DocumentType.passport, documentNumber: 'AB123456' });
    const { result } = await setup();
    await act(() => result.current.load());
    expect(result.current).toMatchObject({
      birthDate: '17/04/1998',
      phone: '310 456 7890',
      emergencyPhone: '3109876543',
      documentType: DocumentType.passport,
      documentNumber: 'AB123456',
    });
  });

  test('load no pisa lo que ya se empezó a escribir', async () => {
    profiles.profile = testProfile({ withDetails: true });
    profiles.gate = createGate();
    const { result } = await setup();
    let loading!: Promise<void>;
    await act(async () => {
      loading = result.current.load();
    });
    await act(() => result.current.setPhone('3001112222'));
    profiles.gate.resolve();
    await act(() => loading);
    expect(result.current.phone).toBe('300 111 2222');
    expect(result.current.birthDate).toBe('');
  });

  test('si el perfil no se puede leer los campos quedan vacíos (y el registro no dice nada del viajero)', async () => {
    profiles.failure = new Error('sin red');
    const { result } = await setup();
    await act(() => result.current.load());
    expect(result.current.phone).toBe('');
    expect(result.current.error).toBeNull();
  });
});

describe('guardar', () => {
  test('si falta algo no envía, avisa en cada campo y no navega', async () => {
    const { result } = await setup();
    await act(() => result.current.save());
    expect(profiles.savedDetails).toEqual([]);
    expect(destinations).toEqual([]);
    expect(result.current.errors).toEqual({
      birthDate: 'Escribe tu fecha de nacimiento.',
      phone: 'Escribe tu celular.',
      emergencyPhone: 'Escribe un celular de contacto de emergencia.',
      documentNumber: 'Escribe el número de documento.',
    });
  });

  test('con valores inválidos tampoco envía y dice qué corregir', async () => {
    const { result } = await setup();
    await fill(result, { birth: '31021998', phone: '6044567890', emergency: '6044567890', number: 'AB123' });
    await act(() => result.current.save());
    expect(profiles.savedDetails).toEqual([]);
    expect(result.current.errors).toEqual({
      birthDate: 'Esa fecha no existe. Revisa el día y el mes.',
      phone: 'Escribe un celular de 10 dígitos que empiece por 3.',
      emergencyPhone: 'Escribe un celular de 10 dígitos que empiece por 3, o uno internacional que empiece por +.',
      documentNumber: 'Este documento solo lleva números.',
    });
  });

  test('tu celular sigue siendo solo colombiano; el de emergencia acepta uno internacional', async () => {
    const { result } = await setup();
    await fill(result, { phone: '6044567890', emergency: '+34 600 111 222' });
    await act(() => result.current.save());
    expect(result.current.errors.phone).toBe('Escribe un celular de 10 dígitos que empiece por 3.');
    expect(result.current.errors.emergencyPhone).toBeNull();
    expect(profiles.savedDetails).toEqual([]);
  });

  test.each([
    ['1704', 'Escribe la fecha como DD/MM/AAAA.'],
    ['28112026', 'La fecha de nacimiento no puede ser futura.'],
    ['31121899', 'Revisa el año: debe ser 1900 o posterior.'],
  ])('fecha %s → «%s»', async (birth, message) => {
    const { result } = await setup();
    await fill(result, { birth });
    await act(() => result.current.save());
    expect(result.current.errors.birthDate).toBe(message);
    expect(profiles.savedDetails).toEqual([]);
  });

  test('pasaporte con signos raros y un número muy corto', async () => {
    const { result } = await setup();
    await act(() => result.current.setDocumentType(DocumentType.passport));
    await fill(result, { number: 'AB#123' });
    await act(() => result.current.save());
    expect(result.current.errors.documentNumber).toBe('El pasaporte solo lleva letras y números.');
    await act(() => result.current.setDocumentNumber('A1'));
    expect(result.current.errors.documentNumber).toBe('Revisa el número: debe tener entre 4 y 20 caracteres.');
  });

  test('tras un intento, corregir un campo quita su aviso al escribir', async () => {
    const { result } = await setup();
    await act(() => result.current.save());
    await act(() => result.current.setPhone('3104567890'));
    expect(result.current.errors.phone).toBeNull();
    expect(result.current.errors.birthDate).not.toBeNull();
  });

  test('con todo bien guarda los valores normalizados y navega a Explorar (registro)', async () => {
    const { result } = await setup();
    await fill(result);
    await act(() => result.current.save());
    expect(profiles.savedDetails).toEqual([
      {
        birthDate: localDate(1998, 4, 17),
        phone: '3104567890',
        emergencyPhone: '3109876543',
        documentType: DocumentType.citizenId,
        documentNumber: '1020304050',
      },
    ]);
    expect(destinations).toEqual(['/']);
    expect(result.current.saving).toBe(false);
  });

  test('el celular de emergencia se normaliza al guardar: con 57 queda en 10 dígitos; internacional con +', async () => {
    const { result } = await setup();
    await fill(result, { emergency: '57 310 987 6543' });
    await act(() => result.current.save());
    await act(() => result.current.setEmergencyPhone('+34 600 111 222'));
    await act(() => result.current.save());
    expect(profiles.savedDetails.map((d) => d.emergencyPhone)).toEqual(['3109876543', '+34600111222']);
  });

  test('con `desde` vuelve ahí al guardar (el checkout, con su query si la tiene)', async () => {
    const { result } = await setup('/pago/resultado?id=tx-77');
    await fill(result);
    await act(() => result.current.save());
    expect(destinations).toEqual(['/pago/resultado?id=tx-77']);
  });

  test('mientras guarda se ve el progreso y un segundo toque no guarda otra vez', async () => {
    const { result } = await setup('/checkout/p1/f1');
    await fill(result);
    profiles.gate = createGate();
    let saving!: Promise<void>;
    await act(async () => {
      saving = result.current.save();
    });
    expect(result.current.saving).toBe(true);
    await act(() => result.current.save());
    profiles.gate.resolve();
    await act(() => saving);
    expect(profiles.savedDetails).toHaveLength(1);
    expect(destinations).toEqual(['/checkout/p1/f1']);
  });

  test('si falla, error amable, no navega y el registro NO lleva el número ni la fecha', async () => {
    // Un error de la BD puede traer la fila con los datos en su mensaje o en su detalle.
    profiles.saveFailure = Object.assign(new Error('violates check constraint: 1020304050, 1998-04-17'), {
      code: '23514',
      details: 'Failing row contains (viajero-1, 1998-04-17, cc, 1020304050).',
    });
    const { result } = await setup('/checkout/p1/f1');
    await fill(result);
    await act(() => result.current.save());

    expect(result.current.error).toBe('No pudimos guardar tus datos. Revisa tu conexión e intenta de nuevo.');
    expect(result.current.saving).toBe(false);
    expect(destinations).toEqual([]);
    expect(warn).toHaveBeenCalled();
    const logged = JSON.stringify(warn.mock.calls) + warn.mock.calls.flat().map(String).join(' ');
    for (const secret of ['1020304050', '1.020.304.050', '1998', '17/04', '3104567890']) expect(logged).not.toContain(secret);
    expect(logged).toContain('23514');
  });

  test('un nuevo intento limpia el error anterior', async () => {
    profiles.saveFailure = new Error('sin red');
    const { result } = await setup();
    await fill(result);
    await act(() => result.current.save());
    profiles.saveFailure = null;
    await act(() => result.current.save());
    expect(result.current.error).toBeNull();
    expect(destinations).toEqual(['/']);
  });
});

test('«Completar después» navega a Explorar sin guardar', async () => {
  const { result } = await setup();
  await fill(result);
  await act(() => result.current.skip());
  expect(profiles.savedDetails).toEqual([]);
  expect(destinations).toEqual(['/']);
});

test('desmontar mientras guarda: no navega ni lanza', async () => {
  const { result, unmount } = await setup();
  await fill(result);
  profiles.gate = createGate();
  let saving!: Promise<void>;
  await act(async () => {
    saving = result.current.save();
  });
  await unmount();
  profiles.gate.resolve();
  await expect(saving).resolves.toBeUndefined();
  expect(destinations).toEqual([]);
});
