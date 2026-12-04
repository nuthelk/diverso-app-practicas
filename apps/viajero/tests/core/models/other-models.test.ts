import { CreatedBooking } from '@/core/models/created-booking';
import { ExperienceCategory, PlanStatus, UserRole, VerificationStatus } from '@/core/models/enums';
import { StartedCheckout, VerifiedPaymentStatus, VerifiedPayment } from '@/core/models/payment-checkout';
import { Plan, PlanDate } from '@/core/models/plan';
import { Agency, Profile } from '@/core/models/profile';
import { RefundStatus, CancellationResult } from '@/core/models/refund';
import { todayInBogota } from '@/core/utils/bogota-time';
import { localDate, utcDate } from '@/core/utils/dates';

/** Modelos sin test en el núcleo Dart: mapeo de columnas y valores por defecto. */
describe('Profile y Agency', () => {
  test('Profile: rol por defecto viajero y nombre vacío', () => {
    const p = Profile.fromMap({ id: 'u' });
    expect(p).toMatchObject({ id: 'u', role: UserRole.traveler, name: '', phone: null });
    expect(Profile.fromMap({ id: 'u', rol: 'admin', nombre: 'Ana', telefono: '300' }).role).toBe(UserRole.admin);
  });

  test('Agency: columnas, defaults y RNT como fecha local', () => {
    const a = Agency.fromMap({ id: 'a', nombre: 'Rutas', numero_rnt: '123', rnt_vigente_hasta: '2027-01-15' });
    expect(a).toMatchObject({
      id: 'a',
      ownerUserId: null,
      name: 'Rutas',
      description: '',
      rntNumber: '123',
      commercialRegistration: '',
      city: 'Medellín',
      verificationStatus: VerificationStatus.pending,
      commissionPct: 12,
      logoUrl: null,
    });
    expect(a.rntValidUntil).toEqual(localDate(2027, 1, 15));
    expect(Agency.fromMap({ id: 'a', nombre: 'R', numero_rnt: '1', rnt_vigente_hasta: 'xx' }).rntValidUntil).toBeNull();
  });

  test('verificada: estado verificado y RNT vigente hasta hoy inclusive (fecha de Bogotá)', () => {
    const today = todayInBogota();
    const day = (delta: number) => localDate(today.getFullYear(), today.getMonth() + 1, today.getDate() + delta);
    const agency = (status: VerificationStatus, until: Date | null) =>
      new Agency({
        id: 'a',
        name: 'R',
        rntNumber: '1',
        commercialRegistration: '',
        verificationStatus: status,
        rntValidUntil: until,
      });
    expect(agency(VerificationStatus.verified, day(0)).isVerified).toBe(true);
    expect(agency(VerificationStatus.verified, day(-1)).isVerified).toBe(false);
    expect(agency(VerificationStatus.verified, null).isVerified).toBe(false);
    expect(agency(VerificationStatus.pending, day(30)).isVerified).toBe(false);
  });

  test('«hoy» es el de Bogotá, no el del teléfono: a las 22:00 del 25 en Bogotá un RNT vigente hasta el 25 sigue vigente', () => {
    jest.useFakeTimers({ now: new Date('2026-11-26T03:00:00Z') }); // En Tokio, donde corre la suite, ya es el 26.
    try {
      const agency = (until: Date) =>
        new Agency({ id: 'a', name: 'R', rntNumber: '1', commercialRegistration: '', verificationStatus: VerificationStatus.verified, rntValidUntil: until });
      expect(agency(localDate(2026, 11, 25)).isVerified).toBe(true);
      expect(agency(localDate(2026, 11, 24)).isVerified).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Plan', () => {
  test('fromMap: defaults de la columna y embebidos', () => {
    const p = Plan.fromMap({
      id: 'p',
      agency_id: 'a',
      titulo: 'T',
      destino: 'D',
      precio_cop: 120000,
      fotos: ['https://f/1.jpg', 'https://f/2.jpg'],
      itinerario: [{ hora: '06:00', actividad: 'Salida' }, {}],
      agencies: { id: 'a', nombre: 'Rutas', numero_rnt: '1' },
    });
    expect(p).toMatchObject({
      category: 'aventura',
      status: 'borrador',
      durationText: '1 día',
      durationHours: 12,
      departureMinutes: 360,
      includes: [],
      averageRating: 0,
      reviewsCount: 0,
      mainPhoto: 'https://f/1.jpg',
      isNew: true,
    });
    expect(p.agency?.name).toBe('Rutas');
    expect(p.itinerary.map((i) => ({ time: i.time, activity: i.activity }))).toEqual([
      { time: '06:00', activity: 'Salida' },
      { time: '', activity: '' },
    ]);
    expect(Plan.fromMap({ id: 'p', agency_id: 'a', titulo: 'T', destino: 'D', precio_cop: 1 }).mainPhoto).toBeNull();
  });

  describe('coordenadas del punto de encuentro (punto_encuentro_lat / _lng)', () => {
    const base = { id: 'p', agency_id: 'a', titulo: 'T', destino: 'D', precio_cop: 1, punto_encuentro: 'Parque El Poblado' };

    test('con las dos columnas: latitud y longitud', () => {
      const p = Plan.fromMap({ ...base, punto_encuentro_lat: 6.2087, punto_encuentro_lng: -75.5676 });
      expect(p.meetingPoint).toBe('Parque El Poblado');
      expect(p.meetingPointCoordinates).toEqual({ latitude: 6.2087, longitude: -75.5676 });
    });

    test('un `numeric` que llega como texto también sirve', () => {
      const p = Plan.fromMap({ ...base, punto_encuentro_lat: '6.2087', punto_encuentro_lng: '-75.5676' });
      expect(p.meetingPointCoordinates).toEqual({ latitude: 6.2087, longitude: -75.5676 });
    });

    test('sin columnas (o en null): sin coordenadas', () => {
      expect(Plan.fromMap(base).meetingPointCoordinates).toBeNull();
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: null, punto_encuentro_lng: null }).meetingPointCoordinates).toBeNull();
    });

    test('solo una de las dos: sin coordenadas (van juntas o no van)', () => {
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: 6.2 }).meetingPointCoordinates).toBeNull();
      expect(Plan.fromMap({ ...base, punto_encuentro_lng: -75.5 }).meetingPointCoordinates).toBeNull();
    });

    test('fuera de rango o que no son números: sin coordenadas', () => {
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: 91, punto_encuentro_lng: -75.5 }).meetingPointCoordinates).toBeNull();
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: 6.2, punto_encuentro_lng: -181 }).meetingPointCoordinates).toBeNull();
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: 'x', punto_encuentro_lng: -75.5 }).meetingPointCoordinates).toBeNull();
      expect(Plan.fromMap({ ...base, punto_encuentro_lat: '', punto_encuentro_lng: '' }).meetingPointCoordinates).toBeNull();
    });

    test('el constructor sin coordenadas las deja en null', () => {
      expect(new Plan({ id: 'p', agencyId: 'a', title: 'T', destination: 'D', category: ExperienceCategory.adventure, priceCop: 1, status: PlanStatus.draft }).meetingPointCoordinates).toBeNull();
    });
  });

  test('PlanDate: sin cupos disponibles no tiene cupos', () => {
    const d = new PlanDate({ id: 'd', planId: 'p', date: localDate(2026, 3, 7), totalSpots: 10, availableSpots: 0 });
    expect(d.hasSpots).toBe(false);
  });
});

describe('pagos, cancelación y reseñas', () => {
  test('StartedCheckout: monto en pesos y vencimiento como instante', () => {
    const c = StartedCheckout.fromMap({
      checkout_url: 'u',
      referencia: 'DIV-1-1',
      amount_in_cents: 30000000,
      expira_at: '2026-10-25T10:30:00-05:00',
    });
    expect(c.expiresAt).toEqual(utcDate(2026, 10, 25, 15, 30));
  });

  test('VerifiedPayment: estado desconocido → error; método desconocido → otro; mensajes', () => {
    const p = VerifiedPayment.fromMap({
      estado_pago: 'raro',
      metodo: 'BITCOIN',
      referencia: 'r',
      booking: { id: 'b', codigo: 'C', estado: 'confirmada' },
    });
    expect(p.status).toBe(VerifiedPaymentStatus.error);
    expect(p.method).toBe('otro');
    expect(p.userMessage).toBe(
      'Wompi no pudo procesar el pago de prueba. Puedes intentar de nuevo mientras tu reserva siga vigente (30 minutos).',
    );
    const messageFor = (status: string) =>
      VerifiedPayment.fromMap({ estado_pago: status, booking: { id: 'b', codigo: 'C' } }).userMessage;
    expect(messageFor('aprobado')).toBe('¡Pago de prueba aprobado! Tu reserva está confirmada.');
    expect(messageFor('rechazado')).toBe(
      'Wompi rechazó el pago de prueba (fondos, datos o el resultado del banco). ' +
        'Puedes intentar de nuevo mientras tu reserva siga vigente (30 minutos).',
    );
    expect(messageFor('pendiente')).toBe(
      'Tu pago de prueba sigue pendiente. Te avisaremos en Mis reservas cuando Wompi lo confirme.',
    );
  });

  test('CancellationResult lee el objeto reembolso', () => {
    const r = CancellationResult.fromMap({
      estado: 'cancelada',
      reembolso: { aplica: true, porcentaje: 100, monto: 300000, estado: 'pendiente', motivo: 'm' },
    });
    expect(r).toMatchObject({ applies: true, percentage: 100, amount: 300000, status: RefundStatus.pending, reason: 'm' });
  });

  test('CreatedBooking guarda lo que devuelve create_booking', () => {
    const c = new CreatedBooking({ bookingId: 'b', code: 'C', totalAmount: 1, planTitle: '' });
    expect(c.date).toBeNull();
  });
});
