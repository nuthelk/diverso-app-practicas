import {
  Agency,
  Booking,
  BookingStatus,
  ExperienceCategory,
  RefundStatus,
  Plan,
  PlanDate,
  PlanStatus,
  CancellationResult,
  CancellationPreview,
  CancellationSource,
  Payment,
  PaymentMethodOption,
  PaymentStatus,
  Refund,
  VerificationStatus,
  bogotaInstant,
  localDate,
} from '@/core';
import {
  agencyCancellationNotice,
  bookingAccessibilityLabel,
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
  departureDayText,
  departureText,
} from '@/features/bookings/model/booking-format';

/**
 * Formatos de «Mis reservas» y del detalle (`FinalReservas`, `FinalReservaDetalle`) y el texto de la
 * política de la hoja de cancelar. Las salidas (instantes) se leen en hora de BOGOTÁ, no en la del
 * teléfono (decisión del 2026-11-28): la suite corre en Asia/Tokio, así que se arman con
 * `bogotaInstant` o en UTC. Las fechas del plan son `date` de calendario (`localDate`): no se corren.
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

describe('departureText (en hora de Bogotá)', () => {
  test('con hora congelada: «mié 2 dic, 09:00» (la coma de `FinalReservas`)', () => {
    expect(departureText(booking({ departureAt: bogotaInstant(2026, 12, 2, 9, 0) }))).toBe('mié 2 dic, 09:00');
    expect(departureText(booking({ departureAt: bogotaInstant(2025, 10, 27, 6, 0) }))).toBe('lun 27 oct, 06:00');
  });

  test('una salida a las 11:00 UTC se lee «06:00» aunque el proceso corra en otra zona', () => {
    expect(departureText(booking({ departureAt: new Date('2026-12-02T11:00:00Z') }))).toBe('mié 2 dic, 06:00');
  });

  test('cerca de la medianoche UTC también el día es el de Bogotá', () => {
    // 3 de diciembre 03:30 UTC = miércoles 2 a las 22:30 en Bogotá (en Tokio ya es el jueves 3, 12:30).
    expect(departureText(booking({ departureAt: new Date('2026-12-03T03:30:00Z') }))).toBe('mié 2 dic, 22:30');
  });

  test('solo con la fecha del plan: sin hora (una `date` de calendario, no se corre de día)', () => {
    expect(departureText(booking({ planDate: localDate(2026, 9, 5) }))).toBe('sáb 5 sept');
  });

  test('sin salida conocida: null', () => {
    expect(departureText(booking({}))).toBeNull();
  });
});

describe('departureDayText (el día de la salida sin la hora, para el mensaje de ayuda)', () => {
  test('el día de Bogotá de la salida congelada, aunque en UTC ya sea el siguiente', () => {
    expect(departureDayText(booking({ departureAt: bogotaInstant(2026, 12, 2, 9, 0) }))).toBe('mié 2 dic');
    expect(departureDayText(booking({ departureAt: new Date('2026-12-03T03:30:00Z') }))).toBe('mié 2 dic');
  });

  test('solo con la fecha del plan, esa fecha; sin salida conocida, null', () => {
    expect(departureDayText(booking({ planDate: localDate(2026, 9, 5) }))).toBe('sáb 5 sept');
    expect(departureDayText(booking({}))).toBeNull();
  });
});

describe('countdown (días de calendario de Bogotá, no bloques de 24 h)', () => {
  const now = bogotaInstant(2026, 10, 25, 23, 0);

  test('«hoy», «mañana» y «en 6 días», en minúscula: siguen a la salida en la misma línea', () => {
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 25, 23, 30) }), now)).toBe('hoy');
    // Faltan 2 horas, pero es mañana.
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 26, 1, 0) }), now)).toBe('mañana');
    // Faltan 49 horas: tres días de calendario.
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 28, 0, 0) }), now)).toBe('en 3 días');
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 31, 9, 0) }), now)).toBe('en 6 días');
  });

  test('cruza el cambio de mes', () => {
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 11, 2, 6) }), now)).toBe('en 8 días');
  });

  test('manda el día de Bogotá: a las 20:00 del 25 (01:00 UTC del 26) una salida del 26 a las 06:00 es «mañana»', () => {
    const evening = bogotaInstant(2026, 10, 25, 20, 0);
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 26, 6, 0) }), evening)).toBe('mañana');
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 25, 22, 0) }), evening)).toBe('hoy');
  });

  test('solo con la fecha del plan: se cuenta desde el día de Bogotá', () => {
    expect(countdown(booking({ planDate: localDate(2026, 10, 27) }), bogotaInstant(2026, 10, 25, 20, 0))).toBe('en 2 días');
  });

  test('null si ya salió, no tiene salida o está cancelada', () => {
    expect(countdown(booking({ departureAt: bogotaInstant(2026, 10, 25, 22, 0) }), now)).toBeNull();
    expect(countdown(booking({}), now)).toBeNull();
    expect(
      countdown(booking({ departureAt: bogotaInstant(2026, 10, 27, 6), status: BookingStatus.cancelled }), now),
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
    expect(dateBox(booking({ departureAt: bogotaInstant(2026, 12, 2, 9) }))).toEqual({ day: '2', month: 'DIC' });
    expect(dateBox(booking({ planDate: localDate(2026, 9, 25) }))).toEqual({ day: '25', month: 'SEPT' });
  });

  test('con solo la salida congelada, el día de Bogotá (cerca de la medianoche UTC no se corre)', () => {
    // 1 de enero 03:30 UTC = 31 de diciembre 22:30 en Bogotá.
    expect(dateBox(booking({ departureAt: new Date('2027-01-01T03:30:00Z') }))).toEqual({ day: '31', month: 'DIC' });
  });

  test('la fecha del plan manda sobre la salida congelada (como la cabecera de antes); sin ninguna, null', () => {
    expect(dateBox(booking({ planDate: localDate(2026, 11, 20), departureAt: bogotaInstant(2026, 11, 21, 1) }))).toEqual({ day: '20', month: 'NOV' });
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

/**
 * El lector de pantalla lee la parte de arriba de la tarjeta como UN botón y su nombre tapa los textos
 * de adentro (T21): el nombre resume la tarjeta, con la salida y la cuenta regresiva en hora de Bogotá.
 */
describe('bookingAccessibilityLabel (nombre accesible de la tarjeta de Mis reservas)', () => {
  const now = bogotaInstant(2026, 11, 27, 12, 0);
  const guatape = new Plan({
    id: 'p',
    agencyId: 'a',
    title: 'Fin de semana en Guatapé — 2 días',
    destination: 'Guatapé',
    category: ExperienceCategory.relax,
    priceCop: 330000,
    status: PlanStatus.published,
    agency: new Agency({ id: 'a', name: 'Café y Montaña Tours', rntNumber: '1', commercialRegistration: '1', verificationStatus: VerificationStatus.verified }),
  });
  const card = (overrides: Partial<ConstructorParameters<typeof Booking>[0]> = {}) =>
    new Booking({
      id: 'b',
      code: 'DIV-FUT02',
      planDateId: 'pd',
      travelerId: 'v',
      pax: 2,
      totalAmount: 660000,
      status: BookingStatus.confirmed,
      createdAt: new Date(2026, 9, 1),
      departureAt: bogotaInstant(2026, 12, 2, 9, 0),
      plan: guatape,
      ...overrides,
    });

  test('plan, agencia, código, estado, salida con su cuenta regresiva, personas y total', () => {
    expect(bookingAccessibilityLabel(card(), now)).toBe(
      'Fin de semana en Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, confirmada, salida mié 2 dic, 09:00 en 5 días, 2 personas, total $ 660.000',
    );
  });

  test('la salida en hora de Bogotá aunque el proceso corra en otra zona (11:00 UTC = 06:00)', () => {
    expect(bookingAccessibilityLabel(card({ departureAt: new Date('2026-12-02T11:00:00Z') }), now)).toContain(
      'salida mié 2 dic, 06:00 en 5 días',
    );
  });

  test('cancelada: sin cuenta regresiva y con la línea de reembolso, como la tarjeta', () => {
    const cancelled = card({ status: BookingStatus.cancelled, payments: [payment], refunds: [refund(RefundStatus.approved, 100, 660000)] });
    expect(bookingAccessibilityLabel(cancelled, now)).toBe(
      `Fin de semana en Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, cancelada, salida mié 2 dic, 09:00, ${refundText(cancelled)}, 2 personas, total $ 660.000`,
    );
  });

  test('sin plan ni salida conocida: «Plan» (lo que dice la tarjeta) y nada de agencia ni salida; 1 persona', () => {
    expect(bookingAccessibilityLabel(card({ plan: null, departureAt: null, pax: 1, totalAmount: 95000 }), now)).toBe(
      'Plan, reserva DIV-FUT02, confirmada, 1 persona, total $ 95.000',
    );
  });
});

/**
 * La agencia canceló la salida (T5, D-f): la reserva dice «Salida cancelada» y lleva un aviso con el
 * motivo y la garantía del 100 %, distinto del de una reserva que canceló el viajero o que venció.
 * «$» y «%» van pegados a su número (U+00A0) para que la línea no los separe al partirse.
 */
describe('salida cancelada por la agencia (T5)', () => {
  const NBSP = ' ';
  const REASON = 'Cierre de la vía por derrumbe';
  const paid = new Payment({
    id: 'pay',
    bookingId: 'b',
    method: PaymentMethodOption.nequi,
    status: PaymentStatus.approved,
    amount: 660000,
    reference: 'DIV-FUT02',
    provider: 'wompi',
    simulated: false,
  });
  const cancellationRefund = (status: RefundStatus) =>
    new Refund({
      id: `r-${status}`,
      bookingId: 'b',
      amount: 660000,
      percentage: 100,
      status,
      reason: 'La agencia canceló la salida: reembolso del 100 %',
      createdAt: new Date(2026, 10, 30),
    });
  const cancelled = ({
    source = CancellationSource.departureCancelled,
    reason = REASON,
    payments = [paid],
    refunds = [cancellationRefund(RefundStatus.pending)],
  }: { source?: CancellationSource | null; reason?: string | null; payments?: Payment[]; refunds?: Refund[] } = {}) =>
    new Booking({
      id: 'b',
      code: 'DIV-FUT02',
      planDateId: 'pd',
      travelerId: 'v',
      pax: 2,
      totalAmount: 660000,
      status: BookingStatus.cancelled,
      createdAt: new Date(2026, 9, 1),
      departureAt: bogotaInstant(2026, 12, 2, 9, 0),
      payments,
      refunds,
      cancellationSource: source,
      cancellationReason: reason,
    });

  test('la píldora dice «Salida cancelada» (tono de cancelada)', () => {
    expect(bookingStatus(cancelled())).toEqual({ tone: 'cancelled', label: 'Salida cancelada' });
  });

  test.each([
    ['el viajero', CancellationSource.traveler],
    ['el vencimiento', CancellationSource.expired],
    ['sin origen (antes de 0021)', null],
  ])('cancelada por %s: «Cancelada», sin aviso de la agencia y con su línea de siempre', (_name, source) => {
    const b = cancelled({ source, refunds: [refund(RefundStatus.approved, 50, 330000)] });
    expect(bookingStatus(b)).toEqual({ tone: 'cancelled', label: 'Cancelada' });
    expect(agencyCancellationNotice(b)).toBeNull();
    expect(refundText(b)).toBe(`Reembolso de prueba aprobado, 50${NBSP}%, $${NBSP}330.000`);
  });

  test('aviso con reembolso pendiente: título, motivo y la garantía del 100 %', () => {
    expect(agencyCancellationNotice(cancelled())).toEqual({
      title: 'La agencia canceló esta salida',
      reason: `Motivo: ${REASON}`,
      refund: `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba pendiente)`,
    });
  });

  test('reembolso aprobado y rechazado: el estado del reembolso de prueba', () => {
    expect(agencyCancellationNotice(cancelled({ refunds: [cancellationRefund(RefundStatus.approved)] }))!.refund).toBe(
      `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba aprobado)`,
    );
    expect(agencyCancellationNotice(cancelled({ refunds: [cancellationRefund(RefundStatus.rejected)] }))!.refund).toBe(
      `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba rechazado)`,
    );
  });

  test('pendiente de pago cuando la agencia canceló: no se hizo ningún cobro', () => {
    expect(agencyCancellationNotice(cancelled({ payments: [], refunds: [] }))!.refund).toBe(
      'No alcanzaste a pagar: no se hizo ningún cobro.',
    );
  });

  test('un pago que llegó tarde (reembolso `pago_tardio` del 100 %) también se devuelve entero', () => {
    const late = new Refund({
      id: 'late',
      bookingId: 'b',
      amount: 660000,
      percentage: 100,
      status: RefundStatus.approved,
      reason: 'Pago tardío',
      createdAt: new Date(2026, 10, 30),
    });
    expect(agencyCancellationNotice(cancelled({ payments: [], refunds: [late] }))!.refund).toBe(
      `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba aprobado)`,
    );
  });

  test('pagada y sin la fila del reembolso a la vista: el 100 % de lo pagado, en proceso', () => {
    expect(agencyCancellationNotice(cancelled({ refunds: [] }))!.refund).toBe(
      `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba en proceso)`,
    );
  });

  test('sin motivo guardado no hay línea de motivo', () => {
    expect(agencyCancellationNotice(cancelled({ reason: null }))!.reason).toBeNull();
  });

  test('refundText es la garantía (la línea que antes decía «Reembolso de prueba…») y refundTone no pinta otra línea', () => {
    const b = cancelled();
    expect(refundText(b)).toBe(agencyCancellationNotice(b)!.refund);
    expect(refundText(cancelled({ payments: [], refunds: [] }))).toBe('No alcanzaste a pagar: no se hizo ningún cobro.');
    expect(refundTone(b)).toBeNull();
  });

  test('sin cuenta regresiva: ya no sale', () => {
    expect(countdown(cancelled(), bogotaInstant(2026, 11, 30, 12, 0))).toBeNull();
  });

  describe('nombre accesible de la tarjeta', () => {
    const now = bogotaInstant(2026, 11, 30, 12, 0);
    const guatape = new Plan({
      id: 'p',
      agencyId: 'a',
      title: 'Fin de semana en Guatapé — 2 días',
      destination: 'Guatapé',
      category: ExperienceCategory.relax,
      priceCop: 330000,
      status: PlanStatus.published,
      agency: new Agency({ id: 'a', name: 'Café y Montaña Tours', rntNumber: '1', commercialRegistration: '1', verificationStatus: VerificationStatus.verified }),
    });
    const withPlan = (b: Booking) => new Booking({ ...b, plan: guatape });

    test('dice que la agencia canceló, el motivo y la garantía (sin el punto final dentro de la lista)', () => {
      expect(bookingAccessibilityLabel(withPlan(cancelled({ reason: `${REASON}.` })), now)).toBe(
        'Fin de semana en Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, salida cancelada, salida mié 2 dic, 09:00, ' +
          `La agencia canceló esta salida, Motivo: ${REASON}, ` +
          `Te devolvemos el 100${NBSP}%: $${NBSP}660.000 (reembolso de prueba pendiente), 2 personas, total $ 660.000`,
      );
    });

    test('sin cobro: «No alcanzaste a pagar…» y sin motivo si no hay', () => {
      expect(bookingAccessibilityLabel(withPlan(cancelled({ reason: null, payments: [], refunds: [] })), now)).toBe(
        'Fin de semana en Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, salida cancelada, salida mié 2 dic, 09:00, ' +
          'La agencia canceló esta salida, No alcanzaste a pagar: no se hizo ningún cobro, 2 personas, total $ 660.000',
      );
    });
  });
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
