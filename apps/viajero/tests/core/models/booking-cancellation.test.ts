import { Booking, CancellationSource } from '@/core/models/booking';
import { BookingStatus } from '@/core/models/enums';
import { utcDate } from '@/core/utils/dates';

/**
 * Quién canceló una reserva (T5, D-a): `bookings.cancelacion_origen` y `bookings.motivo_cancelacion`
 * (0021). Solo `cancelar_salida` escribe hoy (`salida_cancelada`); sin las columnas (filas de antes de
 * 0021) la reserva se lee igual que siempre. El mapeo fila ↔ modelo vive solo en `Booking.fromMap`.
 */

const row = (extra: Record<string, unknown> = {}) => ({
  id: 'b-1',
  codigo: 'DIV-FUT02',
  plan_date_id: 'pd-1',
  viajero_id: 'v-1',
  pax: 2,
  monto_total: 660000,
  estado: 'cancelada',
  created_at: '2026-11-01T10:00:00+00:00',
  salida_at: '2026-12-02T14:00:00+00:00',
  ...extra,
});

describe('CancellationSource', () => {
  test('las claves son del código y los valores, los del check de la base (contrato)', () => {
    expect(CancellationSource).toEqual({
      traveler: 'viajero',
      expired: 'vencimiento',
      departureCancelled: 'salida_cancelada',
    });
  });
});

describe('Booking.fromMap: cancelacion_origen y motivo_cancelacion', () => {
  test('cancelada por la agencia: origen, motivo y cancelledByAgency', () => {
    const b = Booking.fromMap(
      row({ cancelacion_origen: 'salida_cancelada', motivo_cancelacion: 'Cierre de la vía por derrumbe' }),
    );
    expect(b.cancellationSource).toBe(CancellationSource.departureCancelled);
    expect(b.cancellationReason).toBe('Cierre de la vía por derrumbe');
    expect(b.cancelledByAgency).toBe(true);
  });

  test.each([
    ['el viajero', 'viajero', CancellationSource.traveler],
    ['el vencimiento', 'vencimiento', CancellationSource.expired],
  ])('cancelada por %s: no es de la agencia', (_name, value, source) => {
    const b = Booking.fromMap(row({ cancelacion_origen: value }));
    expect(b.cancellationSource).toBe(source);
    expect(b.cancelledByAgency).toBe(false);
  });

  test('sin las columnas (fila de antes de 0021): sin origen ni motivo, y no es de la agencia', () => {
    const b = Booking.fromMap(row());
    expect(b.cancellationSource).toBeNull();
    expect(b.cancellationReason).toBeNull();
    expect(b.cancelledByAgency).toBe(false);
  });

  test('columnas en null o con un origen desconocido: sin origen', () => {
    expect(Booking.fromMap(row({ cancelacion_origen: null, motivo_cancelacion: null })).cancellationSource).toBeNull();
    expect(Booking.fromMap(row({ cancelacion_origen: 'otro' })).cancellationSource).toBeNull();
  });

  test('el motivo se recorta; en blanco es null', () => {
    expect(Booking.fromMap(row({ motivo_cancelacion: '  Lluvias fuertes en la vía  ' })).cancellationReason).toBe(
      'Lluvias fuertes en la vía',
    );
    expect(Booking.fromMap(row({ motivo_cancelacion: '   ' })).cancellationReason).toBeNull();
  });

  test('la fecha embebida de una salida cancelada llega marcada', () => {
    const b = Booking.fromMap(
      row({
        cancelacion_origen: 'salida_cancelada',
        plan_date: {
          id: 'pd-1',
          plan_id: 'p-1',
          fecha: '2026-12-02',
          cupo_total: 10,
          cupo_disponible: 10,
          cancelada_at: '2026-11-30T15:00:00+00:00',
          motivo_cancelacion: 'Cierre de la vía por derrumbe',
        },
      }),
    );
    expect(b.planDate?.isCancelled).toBe(true);
    expect(b.planDate?.cancelledAt).toEqual(utcDate(2026, 11, 30, 15));
  });
});

describe('cancelledByAgency', () => {
  const booking = (status: BookingStatus, cancellationSource: CancellationSource | null) =>
    new Booking({
      id: 'b',
      code: 'DIV-1',
      planDateId: 'pd',
      travelerId: 'v',
      pax: 1,
      totalAmount: 1,
      status,
      createdAt: new Date(2026, 10, 1),
      cancellationSource,
      cancellationReason: cancellationSource === null ? null : 'Motivo de prueba',
    });

  test('solo una reserva cancelada con origen «salida_cancelada»', () => {
    expect(booking(BookingStatus.cancelled, CancellationSource.departureCancelled).cancelledByAgency).toBe(true);
    expect(booking(BookingStatus.cancelled, CancellationSource.traveler).cancelledByAgency).toBe(false);
    expect(booking(BookingStatus.cancelled, null).cancelledByAgency).toBe(false);
    // Un origen sin la reserva cancelada no la marca (defensa: el servidor nunca lo deja así).
    expect(booking(BookingStatus.confirmed, CancellationSource.departureCancelled).cancelledByAgency).toBe(false);
  });

  test('sin los campos nuevos el constructor los deja en null', () => {
    const b = new Booking({
      id: 'b',
      code: 'DIV-1',
      planDateId: 'pd',
      travelerId: 'v',
      pax: 1,
      totalAmount: 1,
      status: BookingStatus.cancelled,
      createdAt: new Date(2026, 10, 1),
    });
    expect(b.cancellationSource).toBeNull();
    expect(b.cancellationReason).toBeNull();
  });

  test('withReview conserva el origen y el motivo', () => {
    const b = booking(BookingStatus.cancelled, CancellationSource.departureCancelled).withReview();
    expect(b.cancellationSource).toBe(CancellationSource.departureCancelled);
    expect(b.cancellationReason).toBe('Motivo de prueba');
    expect(b.cancelledByAgency).toBe(true);
  });
});
