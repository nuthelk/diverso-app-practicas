import { act, renderHook } from '@testing-library/react-native';

import { DiversoError } from '@/core';
import { PaymentOutcome } from '@/features/checkout/payment-outcome';
import { PENDING_BOOKING, useCheckoutViewModel } from '@/features/checkout/view-models/useCheckoutViewModel';

import { createGate, flushMicrotasks } from '../../../support/gate';
import { FakeProfileRepository, testProfile } from '../../../support/fake-profile-repository';
import { ADULT_INPUT, MINOR_INPUT, fillCompanions } from '../support/companions';
import { testPlanDate, testPlan } from '../support/fake-catalog';
import { testPendingBooking, FakeBookings } from '../support/fake-bookings';

/**
 * Estado, comandos y guarda de desmontaje de `useCheckoutViewModel`. Las reglas de la reserva
 * pendiente están en `checkout-pendiente.test.tsx`. Sin red ni Supabase. Port 1:1 de
 * `checkout_view_model_test.dart` (+ la vibración al pagar y los datos del viajero, OK-8).
 */

const planDate = testPlanDate();
const plan = testPlan({ dates: [planDate] });

let bookings: FakeBookings;
let profiles: FakeProfileRepository;
let opened: string[];
let vibrations: number;
/** Cuántas veces el VM pidió ir a «Completa tus datos». */
let detours: number;

beforeEach(() => {
  bookings = new FakeBookings();
  // Por defecto la viajera ya tiene sus datos: los casos de siempre no cambian.
  profiles = new FakeProfileRepository();
  opened = [];
  vibrations = 0;
  detours = 0;
});

const fakeOpenPayment = (completed: boolean) => async (id: string) => {
  opened.push(id);
  return completed ? PaymentOutcome.completed : PaymentOutcome.closed;
};

async function setup() {
  const processingStates: boolean[] = [];
  const r = await renderHook(() => {
    const vm = useCheckoutViewModel(
      { bookings, profiles },
      { vibrate: () => vibrations++, onMissingTravelerDetails: () => detours++, departure: planDate.date },
    );
    if (processingStates[processingStates.length - 1] !== vm.processing) processingStates.push(vm.processing);
    return vm;
  });
  return { ...r, processingStates };
}

test('estado inicial: una persona, sin reserva, sin error ni proceso en curso', async () => {
  const { result } = await setup();
  expect(result.current.pax).toBe(1);
  expect(result.current.bookingId).toBeNull();
  expect(result.current.pending).toBeNull();
  expect(result.current.error).toBeNull();
  expect(result.current.processing).toBe(false);
  expect(result.current.total(plan)).toBe(150000);
});

test('las personas van de 1 a 20 y el total las multiplica', async () => {
  const { result } = await setup();
  await act(() => result.current.setPax(0));
  expect(result.current.pax).toBe(1);
  await act(() => result.current.setPax(99));
  expect(result.current.pax).toBe(20);
  await act(() => result.current.setPax(3));
  expect(result.current.total(plan)).toBe(450000);
});

test('pagar avisa dos veces: empieza a procesar y termina (y vibra)', async () => {
  const { result, processingStates } = await setup();
  const gate = createGate();
  let paying!: Promise<void>;
  await act(async () => {
    paying = result.current.pay(planDate, async (id) => {
      await gate.promise;
      return fakeOpenPayment(true)(id);
    });
    await flushMicrotasks();
  });
  expect(result.current.processing).toBe(true);
  gate.resolve();
  await act(() => paying);

  expect(processingStates).toEqual([false, true, false]);
  expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 1 }]);
  expect(opened).toEqual(['nueva-1']);
  expect(result.current.bookingId).toBe('nueva-1');
  expect(result.current.error).toBeNull();
  expect(vibrations).toBe(1);
});

test('cerrar el pago sin terminar deja el aviso y conserva la reserva para reintentar', async () => {
  const { result } = await setup();
  await act(() => result.current.pay(planDate, fakeOpenPayment(false)));
  expect(result.current.error).toContain('Cerraste el pago antes de terminar');
  expect(result.current.error).toContain('Ya pagué, verificar');
  expect(result.current.bookingId).toBe('nueva-1');
  expect(result.current.processing).toBe(false);
});

test('bug F: en web el pago queda redirigido y «Procesando…» termina, sin error', async () => {
  const { result } = await setup();
  await act(() =>
    result.current.pay(planDate, async (id) => {
      opened.push(id);
      return PaymentOutcome.redirected;
    }),
  );
  expect(result.current.processing).toBe(false);
  expect(result.current.error).toBeNull();
  // La reserva sigue lista para «Ya pagué, verificar».
  expect(result.current.bookingId).toBe('nueva-1');
  expect(opened).toEqual(['nueva-1']);
});

test('web: tras redirigir a Wompi el botón de pagar sigue bloqueado hasta que la página se descarga', async () => {
  const { result } = await setup();
  expect(result.current.canPay).toBe(true);
  await act(() => result.current.pay(planDate, async () => PaymentOutcome.redirected));
  expect(result.current.canPay).toBe(false);
  expect(result.current.processing).toBe(false);
});

test('web: un segundo toque tras redirigir no abre otro pago ni crea otra reserva', async () => {
  const { result } = await setup();
  await act(() =>
    result.current.pay(planDate, async (id) => {
      opened.push(id);
      return PaymentOutcome.redirected;
    }),
  );
  await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
  expect(opened).toEqual(['nueva-1']);
  expect(bookings.createdBookings).toHaveLength(1);
});

test('web: completar la reserva pendiente y ser redirigido también bloquea pagar', async () => {
  bookings.pending = testPendingBooking({ pax: 2 });
  const { result } = await setup();
  await act(() => result.current.loadPending(planDate));
  await act(() => result.current.pay(PENDING_BOOKING, async () => PaymentOutcome.redirected));
  expect(result.current.canPay).toBe(false);
  expect(result.current.processing).toBe(false);
});

test('cerrar el pago (móvil) deja pagar de nuevo: solo la redirección bloquea', async () => {
  const { result } = await setup();
  await act(() => result.current.pay(planDate, fakeOpenPayment(false)));
  expect(result.current.canPay).toBe(true);
});

test('un error del servidor se muestra con su mensaje en español', async () => {
  bookings.createFailure = new DiversoError('SIN_CUPO');
  const { result } = await setup();
  await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
  expect(result.current.error).toBe(new DiversoError('SIN_CUPO').userMessage);
  expect(result.current.bookingId).toBeNull();
  expect(result.current.processing).toBe(false);
});

describe('la agencia canceló la salida mientras el viajero estaba en el checkout (T5)', () => {
  test('create_booking → FECHA_CANCELADA: el mensaje claro, la marca para volver a las fechas y ya no se paga', async () => {
    bookings.createFailure = new DiversoError('FECHA_CANCELADA');
    const { result } = await setup();
    expect(result.current.dateCancelled).toBe(false);

    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));

    expect(result.current.error).toBe('La agencia canceló esta salida. Elige otra fecha.');
    expect(result.current.dateCancelled).toBe(true);
    expect(result.current.canPay).toBe(false);
    expect(result.current.bookingId).toBeNull();
    expect(result.current.processing).toBe(false);
    expect(opened).toEqual([]);
  });

  test('con la salida cancelada, otro toque de pagar no vuelve a reservar', async () => {
    bookings.createFailure = new DiversoError('FECHA_CANCELADA');
    const { result } = await setup();
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    const lookups = bookings.pendingLookups;

    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));

    expect(bookings.pendingLookups).toBe(lookups);
    expect(result.current.error).toBe('La agencia canceló esta salida. Elige otra fecha.');
  });

  test('otro error del servidor no marca la salida como cancelada', async () => {
    bookings.createFailure = new DiversoError('FECHA_YA_SALIO');
    const { result } = await setup();
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    expect(result.current.dateCancelled).toBe(false);
  });
});

test('un error del servidor al abrir el pago se muestra y no pierde la reserva', async () => {
  const { result } = await setup();
  await act(() =>
    result.current.pay(planDate, async () => {
      throw new DiversoError('RESERVA_VENCIDA');
    }),
  );
  expect(result.current.error).toBe(new DiversoError('RESERVA_VENCIDA').userMessage);
  expect(result.current.bookingId).toBe('nueva-1');
});

test('un error inesperado no se traga: mensaje genérico y el checkout sigue usable', async () => {
  bookings.pendingLookupFailure = new Error('boom');
  const { result } = await setup();
  await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
  expect(result.current.error).toBe('No pudimos iniciar el pago. Intenta de nuevo.');
  expect(result.current.processing).toBe(false);
  expect(opened).toEqual([]);
});

test('un nuevo intento limpia el error anterior', async () => {
  bookings.pendingLookupFailure = new Error('boom');
  const { result } = await setup();
  await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
  bookings.pendingLookupFailure = null;
  await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
  expect(result.current.error).toBeNull();
});

describe('datos del viajero antes de pagar (OK-8)', () => {
  test('sin datos: pide completarlos y NO crea la reserva ni abre Wompi', async () => {
    profiles.profile = testProfile({ withDetails: false });
    const { result } = await setup();
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));

    expect(detours).toBe(1);
    expect(bookings.createdBookings).toEqual([]);
    expect(bookings.pendingLookups).toBe(0);
    expect(opened).toEqual([]);
    expect(result.current.bookingId).toBeNull();
    expect(result.current.processing).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.canPay).toBe(true);
  });

  test('sin datos tampoco retoma la reserva pendiente («Completar pago»)', async () => {
    profiles.profile = testProfile({ withDetails: false });
    bookings.pending = testPendingBooking({ pax: 2 });
    const { result } = await setup();
    await act(() => result.current.loadPending(planDate));
    await act(() => result.current.pay(PENDING_BOOKING, fakeOpenPayment(true)));

    expect(detours).toBe(1);
    expect(opened).toEqual([]);
    expect(result.current.pending).not.toBeNull();
    expect(result.current.bookingId).toBeNull();
  });

  test('con datos sigue igual: reserva y abre el pago, sin desvío', async () => {
    const { result } = await setup();
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    expect(detours).toBe(0);
    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 1 }]);
    expect(opened).toEqual(['nueva-1']);
  });

  test('el perfil se vuelve a consultar en cada pago: tras completar los datos, el siguiente pago sigue', async () => {
    profiles.profile = testProfile({ withDetails: false });
    const { result } = await setup();
    await act(() => result.current.setPax(3));
    await fillCompanions(result, [ADULT_INPUT, MINOR_INPUT]);
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    expect(detours).toBe(1);

    profiles.profile = testProfile({ withDetails: true });
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    expect(profiles.reads).toBe(2);
    expect(detours).toBe(1);
    // El checkout siguió donde estaba: las mismas 3 personas.
    expect(bookings.createdBookings).toEqual([{ planDateId: 'fecha-1', pax: 3 }]);
    expect(opened).toEqual(['nueva-1']);
  });

  test('con el perfil ilegible NO bloquea (error de red ≠ faltan datos) y lo registra sin datos del viajero', async () => {
    profiles.failure = Object.assign(new Error('sin red 1020304050'), { code: 'PGRST000' });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { result } = await setup();
      await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
      expect(detours).toBe(0);
      expect(opened).toEqual(['nueva-1']);
      expect(result.current.error).toBeNull();
      expect(JSON.stringify(warn.mock.calls)).not.toContain('1020304050');

      // Al pagar otra vez se vuelve a preguntar (no se recuerda el fallo).
      profiles.failure = null;
      profiles.profile = testProfile({ withDetails: false });
      await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
      expect(profiles.reads).toBe(2);
      expect(detours).toBe(1);
    } finally {
      warn.mockRestore();
    }
  });

  test('mientras se consulta el perfil, otro toque no paga dos veces', async () => {
    profiles.gate = createGate();
    const { result } = await setup();
    let paying!: Promise<void>;
    await act(async () => {
      paying = result.current.pay(planDate, fakeOpenPayment(true));
      await flushMicrotasks();
    });
    expect(result.current.processing).toBe(true);
    await act(() => result.current.pay(planDate, fakeOpenPayment(true)));
    profiles.gate.resolve();
    await act(() => paying);
    expect(profiles.reads).toBe(1);
    expect(opened).toEqual(['nueva-1']);
  });
});

describe('guarda de desmontaje', () => {
  test('pagar que termina cuando la pantalla ya se cerró no avisa a nadie', async () => {
    const { result, unmount } = await setup();
    const gate = createGate<PaymentOutcome>();
    let paying!: Promise<void>;
    await act(async () => {
      paying = result.current.pay(planDate, () => gate.promise);
      await flushMicrotasks();
    });
    expect(result.current.processing).toBe(true);

    await unmount();
    gate.resolve(PaymentOutcome.completed);
    await paying;
  });

  test('pagar que falla cuando la pantalla ya se cerró tampoco avisa', async () => {
    const { result, unmount } = await setup();
    const gate = createGate<PaymentOutcome>();
    let paying!: Promise<void>;
    await act(async () => {
      paying = result.current.pay(planDate, () => gate.promise);
      await flushMicrotasks();
    });

    await unmount();
    gate.reject(new DiversoError('RESERVA_VENCIDA'));
    await paying;
  });
});
