import {
  Booking,
  BookingStatus,
  RefundStatus,
  PlanDate,
  CancellationResult,
  CancellationPreview,
  Payment,
  PaymentMethodOption,
  PaymentStatus,
  Refund,
} from '@/core';
import {
  bookingStatus,
  bookingTabOptions,
  countdown,
  cancellationMessage,
  dateBox,
  previewRefunds,
  refundText,
  refundTone,
  travelersText,
  cancellationPolicyText,
  departureText,
} from '@/features/bookings/booking-format';

/**
 * Formatos de «Mis reservas» y del detalle (`FinalReservas`, `FinalReservaDetalle`) y el texto de la
 * política de la hoja de cancelar. Las fechas son locales, como el `toLocal()` de Flutter.
 */

const payment = new Payment({
  id: 'pay',
  bookingId: 'b',
  method: PaymentMethodOption.nequi,
  status: PaymentStatus.approved,
  amount: 330000,
  reference: 'SIM-DIV-FUT01',
  provider: 'wompi',
  simulated: true,
});

function refund(status: RefundStatus, percentage = 100, amount = 330000, createdAt = new Date(2026, 10, 20)) {
  return new Refund({ id: `r-${status}-${createdAt.getTime()}`, bookingId: 'b', amount, percentage, status, reason: '', createdAt });
}

function booking({
  departureAt = null,
  planDate = null,
  status = BookingStatus.confirmed,
  payments = [],
  refunds = [],
}: {
  departureAt?: Date | null;
  planDate?: Date | null;
  status?: BookingStatus;
  payments?: Payment[];
  refunds?: Refund[];
}) {
  return new Booking({
    id: 'b',
    code: 'DIV-1',
    planDateId: 'pd',
    travelerId: 'v',
    pax: 2,
    totalAmount: 1,
    status,
    createdAt: new Date(2026, 9, 1),
    departureAt,
    planDate: planDate ? new PlanDate({ id: 'pd', planId: 'p', date: planDate, totalSpots: 1, availableSpots: 1 }) : null,
    payments,
    refunds,
  });
}

describe('departureText', () => {
  test('con hora congelada: «mié 2 dic, 09:00» (la coma de `FinalReservas`)', () => {
    expect(departureText(booking({ departureAt: new Date(2026, 11, 2, 9, 0) }))).toBe('mié 2 dic, 09:00');
    expect(departureText(booking({ departureAt: new Date(2025, 9, 27, 6, 0) }))).toBe('lun 27 oct, 06:00');
  });

  test('solo con la fecha del plan: sin hora', () => {
    expect(departureText(booking({ planDate: new Date(2026, 8, 5) }))).toBe('sáb 5 sept');
  });

  test('sin salida conocida: null', () => {
    expect(departureText(booking({}))).toBeNull();
  });
});

describe('countdown (días de calendario, no bloques de 24 h)', () => {
  const now = new Date(2026, 9, 25, 23, 0);

  test('«hoy», «mañana» y «en 6 días», en minúscula: siguen a la salida en la misma línea', () => {
    expect(countdown(booking({ departureAt: new Date(2026, 9, 25, 23, 30) }), now)).toBe('hoy');
    // Faltan 2 horas, pero es mañana.
    expect(countdown(booking({ departureAt: new Date(2026, 9, 26, 1, 0) }), now)).toBe('mañana');
    // Faltan 49 horas: tres días de calendario.
    expect(countdown(booking({ departureAt: new Date(2026, 9, 28, 0, 0) }), now)).toBe('en 3 días');
    expect(countdown(booking({ departureAt: new Date(2026, 9, 31, 9, 0) }), now)).toBe('en 6 días');
  });

  test('cruza el cambio de mes', () => {
    expect(countdown(booking({ departureAt: new Date(2026, 10, 2, 6) }), now)).toBe('en 8 días');
  });

  test('null si ya salió, no tiene salida o está cancelada', () => {
    expect(countdown(booking({ departureAt: new Date(2026, 9, 25, 22, 0) }), now)).toBeNull();
    expect(countdown(booking({}), now)).toBeNull();
    expect(
      countdown(booking({ departureAt: new Date(2026, 9, 27, 6), status: BookingStatus.cancelled }), now),
    ).toBeNull();
  });
});

describe('refundText (la línea de reembolso de la tarjeta y del detalle)', () => {
  test('con reembolso: «Reembolso de prueba aprobado, 100 %, $ 330.000» (comas de `FinalReservaDetalle`)', () => {
    const b = booking({ status: BookingStatus.cancelled, payments: [payment], refunds: [refund(RefundStatus.approved)] });
    expect(refundText(b)).toBe('Reembolso de prueba aprobado, 100 %, $ 330.000');
  });

  test('pendiente, rechazado y parcial', () => {
    const of = (r: Refund) => refundText(booking({ status: BookingStatus.cancelled, payments: [payment], refunds: [r] }));
    expect(of(refund(RefundStatus.pending, 50, 165000))).toBe('Reembolso de prueba pendiente, 50 %, $ 165.000');
    expect(of(refund(RefundStatus.rejected))).toBe('Reembolso de prueba rechazado, 100 %, $ 330.000');
  });

  test('vale el reembolso más reciente', () => {
    const b = booking({
      status: BookingStatus.cancelled,
      payments: [payment],
      refunds: [refund(RefundStatus.rejected, 100, 330000, new Date(2026, 10, 1)), refund(RefundStatus.approved, 100, 330000, new Date(2026, 10, 2))],
    });
    expect(refundText(b)).toMatch(/^Reembolso de prueba aprobado/);
  });

  test('cancelada y pagada sin reembolso: «Sin reembolso»; nunca pagada o sin cancelar: nada', () => {
    expect(refundText(booking({ status: BookingStatus.cancelled, payments: [payment] }))).toBe('Sin reembolso');
    expect(refundText(booking({ status: BookingStatus.cancelled, payments: [payment], refunds: [refund(RefundStatus.notApplicable, 0, 0)] }))).toBe(
      'Sin reembolso',
    );
    expect(refundText(booking({ status: BookingStatus.cancelled }))).toBeNull();
    expect(refundText(booking({ payments: [payment] }))).toBeNull();
  });

  test('tono: aprobado o pendiente es bueno; rechazado o sin reembolso, malo; sin línea, ninguno', () => {
    const tone = (refunds: Refund[], payments: Payment[] = [payment]) =>
      refundTone(booking({ status: BookingStatus.cancelled, payments, refunds }));
    expect(tone([refund(RefundStatus.approved)])).toBe('positive');
    expect(tone([refund(RefundStatus.pending)])).toBe('positive');
    expect(tone([refund(RefundStatus.rejected)])).toBe('negative');
    expect(tone([])).toBe('negative');
    expect(tone([], [])).toBeNull();
  });
});

describe('bookingStatus (la píldora de estado)', () => {
  const now = new Date(2026, 10, 27, 12);
  const at = (days: number) => new Date(2026, 10, 27 + days, 7);

  test.each([
    ['confirmada que aún no sale', BookingStatus.confirmed, 5, 'confirmed', 'Confirmada'],
    ['confirmada que ya salió', BookingStatus.confirmed, -5, 'completed', 'Realizada'],
    ['pendiente', BookingStatus.pendingPayment, 5, 'pending', 'Pendiente'],
    ['pendiente que ya salió', BookingStatus.pendingPayment, -5, 'pending', 'Pendiente'],
    ['cancelada', BookingStatus.cancelled, -5, 'cancelled', 'Cancelada'],
    ['completada', BookingStatus.completed, -5, 'completed', 'Completada'],
  ] as const)('%s', (_name, status, days, tone, label) => {
    expect(bookingStatus(booking({ status, departureAt: at(days) }), now)).toEqual({ tone, label });
  });

  test('confirmada sin salida conocida sigue «Confirmada»', () => {
    expect(bookingStatus(booking({}), now)).toEqual({ tone: 'confirmed', label: 'Confirmada' });
  });
});

describe('dateBox (la caja día/MES sobre la foto)', () => {
  test('día y mes corto en mayúscula, como la caja de «Elige la fecha»', () => {
    expect(dateBox(booking({ departureAt: new Date(2026, 11, 2, 9) }))).toEqual({ day: '2', month: 'DIC' });
    expect(dateBox(booking({ planDate: new Date(2026, 8, 25) }))).toEqual({ day: '25', month: 'SEPT' });
  });

  test('la fecha del plan manda sobre la salida congelada (como la cabecera de antes); sin ninguna, null', () => {
    expect(dateBox(booking({ planDate: new Date(2026, 10, 20), departureAt: new Date(2026, 10, 21, 1) }))).toEqual({ day: '20', month: 'NOV' });
    expect(dateBox(booking({}))).toBeNull();
  });
});

test('bookingTabOptions: los contadores de las pestañas', () => {
  expect(bookingTabOptions(2, 16)).toEqual([
    { value: 'upcoming', label: 'Próximas (2)' },
    { value: 'history', label: 'Historial (16)' },
  ]);
  expect(bookingTabOptions(0, 0).map((o) => o.label)).toEqual(['Próximas (0)', 'Historial (0)']);
});

test('previewRefunds: la hoja pinta el reembolso solo si de verdad devuelve algo', () => {
  const previewOf = (applies: boolean, percentage: number) =>
    new CancellationPreview({ applies, percentage, amount: percentage * 1000, hoursBefore: 30, reason: '' });
  expect(previewRefunds(previewOf(true, 100))).toBe(true);
  expect(previewRefunds(previewOf(true, 50))).toBe(true);
  expect(previewRefunds(previewOf(true, 0))).toBe(false);
  expect(previewRefunds(previewOf(false, 0))).toBe(false);
});

test('travelersText: singular y plural', () => {
  expect(travelersText(1)).toBe('1 persona');
  expect(travelersText(3)).toBe('3 personas');
});

test('cancellationMessage: con y sin reembolso', () => {
  expect(
    cancellationMessage(
      new CancellationResult({ applies: true, percentage: 100, amount: 190000, status: RefundStatus.approved, reason: '' }),
    ),
  ).toBe('Reserva cancelada y cupos liberados. Reembolso de prueba aprobado: $ 190.000 (100 %).');
  expect(
    cancellationMessage(
      new CancellationResult({ applies: false, percentage: 0, amount: 0, status: RefundStatus.notApplicable, reason: '' }),
    ),
  ).toBe('Reserva cancelada y cupos liberados. Sin reembolso.');
});

test('cancellationPolicyText: 100 %, parcial y sin reembolso', () => {
  const previewOf = (applies: boolean, percentage: number, amount: number) =>
    new CancellationPreview({ applies, percentage, amount, hoursBefore: 30, reason: 'motivo del servidor' });
  expect(cancellationPolicyText(previewOf(true, 100, 300000))).toBe(
    'Si cancelas ahora te devolvemos el 100 % ($ 300.000). Es un reembolso de prueba: no se mueve dinero real.',
  );
  expect(cancellationPolicyText(previewOf(true, 50, 150000))).toBe(
    'Si cancelas ahora te devolvemos el 50 % ($ 150.000) según la política del plan. Es un reembolso de prueba: no se mueve dinero real.',
  );
  expect(cancellationPolicyText(previewOf(false, 0, 0))).toBe(
    'Si cancelas ahora no recibirás reembolso. motivo del servidor',
  );
  expect(cancellationPolicyText(previewOf(true, 0, 0))).toBe('Si cancelas ahora no recibirás reembolso. motivo del servidor');
});
