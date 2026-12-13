import { beforeEach, describe, expect, it, vi } from 'vitest';
import { agency, plan, planBuyer, planDate } from '@tests/fixtures';
import { recorded, reset } from '@tests/fake-supabase';

/** Lo que el panel le pide a `plans`: el registro de la consulta encadenada y lo que responde. */
const query = vi.hoisted(() => ({
  calls: [] as [string, ...unknown[]][],
  result: { data: null as unknown, error: null as unknown },
}));

vi.mock('@/shared/api/supabase', async () => {
  const fake = await import('@tests/fake-supabase');
  const builder: Record<string, unknown> = {};
  builder.select = (columns: string) => (query.calls.push(['select', columns]), builder);
  builder.eq = (column: string, value: unknown) => (query.calls.push(['eq', column, value]), builder);
  builder.maybeSingle = () => Promise.resolve(query.result);
  return { supabase: { ...fake.supabase, from: (table: string) => (query.calls.push(['from', table]), builder) } };
});
vi.mock('@/features/agencies/api/agencies.api', () => ({ myAgency: vi.fn() }));
vi.mock('@/features/plan-insights/api/plan-insights.api', () => ({ planBuyers: vi.fn() }));

import { myAgency } from '@/features/agencies/api/agencies.api';
import { planBuyers } from '@/features/plan-insights/api/plan-insights.api';
import { departureSheet, departureTravelers, recordAllArrived, recordAttendance } from '@/features/departures/api/departures.api';

beforeEach(() => {
  reset();
  query.calls = [];
  query.result = { data: null, error: null };
  vi.mocked(myAgency).mockResolvedValue(agency());
  vi.mocked(planBuyers).mockResolvedValue([]);
});

/** Una fila de `lista_viajeros_salida` (0031 y 0033): quien compra de la reserva de Laura. */
const row = (partial: Record<string, unknown> = {}) => ({
  booking_id: 'b-1',
  codigo: 'DIV-C13A27',
  estado: 'confirmada',
  pax: 2,
  llegaron: null,
  checkin_at: null,
  datos_disponibles: true,
  orden: 0,
  rol: 'comprador',
  nombre: 'Laura Vélez Restrepo',
  tipo_documento: 'cc',
  numero_documento: '1037654321',
  fecha_nacimiento: '1996-03-14',
  celular: '300 482 1177',
  celular_emergencia: '3115550101',
  correo: 'laura.velez@gmail.com',
  llego: null,
  llego_at: null,
  registrado: true,
  ...partial,
});

const companionRow = (partial: Record<string, unknown> = {}) =>
  row({ orden: 1, rol: 'acompanante', nombre: 'Sebastián Vélez Ríos', numero_documento: '1020304050', correo: null, ...partial });

/** Un cupo pagado sin acompañante registrado (0033): sin nombre ni ningún dato personal. */
const unregisteredRow = (partial: Record<string, unknown> = {}) =>
  companionRow({
    registrado: false,
    nombre: null,
    tipo_documento: null,
    numero_documento: null,
    fecha_nacimiento: null,
    celular: null,
    celular_emergencia: null,
    ...partial,
  });

describe('viajeros de la salida', () => {
  it('pide lista_viajeros_salida con el id de la fecha', async () => {
    recorded.rpcResponse = { data: [], error: null };
    await departureTravelers('f-1');
    expect(recorded.rpc).toEqual([['lista_viajeros_salida', { p_plan_date_id: 'f-1' }]]);
  });

  it('agrupa las filas por reserva: un cupo por persona con su llegada, en el modelo en inglés', async () => {
    recorded.rpcResponse = {
      data: [
        row({ llegaron: 1, checkin_at: '2026-10-25T14:05:00Z', llego: false, llego_at: '2026-10-25T14:05:00Z' }),
        companionRow({ llegaron: 1, checkin_at: '2026-10-25T14:05:00Z', llego: true, llego_at: '2026-10-25T14:00:00Z' }),
      ],
      error: null,
    };
    const laura = {
      fullName: 'Laura Vélez Restrepo',
      documentType: 'cc',
      documentNumber: '1037654321',
      birthDate: '1996-03-14',
      phone: '300 482 1177',
      emergencyPhone: '3115550101',
      email: 'laura.velez@gmail.com',
    };
    expect(await departureTravelers('f-1')).toEqual([
      {
        bookingId: 'b-1',
        code: 'DIV-C13A27',
        status: 'confirmada',
        pax: 2,
        arrived: 1,
        dataAvailable: true,
        buyer: laura,
        seats: [
          { order: 0, traveler: laura, attendance: false, attendanceAt: '2026-10-25T14:05:00Z' },
          {
            order: 1,
            traveler: {
              fullName: 'Sebastián Vélez Ríos',
              documentType: 'cc',
              documentNumber: '1020304050',
              birthDate: '1996-03-14',
              phone: '300 482 1177',
              emergencyPhone: '3115550101',
              email: null,
            },
            attendance: true,
            attendanceAt: '2026-10-25T14:00:00Z',
          },
        ],
      },
    ]);
  });

  it('conserva el orden de las reservas y de los cupos aunque lleguen mezclados', async () => {
    recorded.rpcResponse = {
      data: [
        row({ booking_id: 'b-1', codigo: 'A', pax: 3 }),
        companionRow({ booking_id: 'b-1', pax: 3, orden: 2, nombre: 'Segundo' }),
        companionRow({ booking_id: 'b-1', pax: 3, orden: 1, nombre: 'Primero' }),
        row({ booking_id: 'b-2', codigo: 'B', pax: 1, nombre: 'Camilo A.' }),
      ],
      error: null,
    };
    const bookings = await departureTravelers('f-1');
    expect(bookings.map((b) => b.bookingId)).toEqual(['b-1', 'b-2']);
    expect(bookings[0].seats.map((seat) => [seat.order, seat.traveler?.fullName])).toEqual([
      [0, 'Laura Vélez Restrepo'],
      [1, 'Primero'],
      [2, 'Segundo'],
    ]);
    expect(bookings[1].seats.map((seat) => seat.order)).toEqual([0]);
  });

  it('un cupo pagado sin acompañante registrado es un cupo sin persona, con su orden y su llegada', async () => {
    recorded.rpcResponse = {
      data: [
        row({ pax: 3, llegaron: 1 }),
        companionRow({ pax: 3, llegaron: 1 }),
        unregisteredRow({ pax: 3, llegaron: 1, orden: 2, llego: true, llego_at: '2026-10-25T14:00:00Z' }),
      ],
      error: null,
    };
    const [booking] = await departureTravelers('f-1');
    expect(booking.seats).toHaveLength(3);
    expect(booking.seats[2]).toEqual({ order: 2, traveler: null, attendance: true, attendanceAt: '2026-10-25T14:00:00Z' });
    expect(booking.seats[1].traveler?.fullName).toBe('Sebastián Vélez Ríos');
  });

  it('una reserva sin pagar trae una sola fila con el nombre corto y sin datos', async () => {
    recorded.rpcResponse = {
      data: [
        row({
          estado: 'pendiente_pago',
          datos_disponibles: false,
          nombre: 'Valentina R.',
          tipo_documento: null,
          numero_documento: null,
          fecha_nacimiento: null,
          celular: null,
          celular_emergencia: null,
          correo: null,
        }),
      ],
      error: null,
    };
    const [booking] = await departureTravelers('f-1');
    expect(booking).toMatchObject({ status: 'pendiente_pago', dataAvailable: false, seats: [] });
    expect(booking.buyer).toEqual({
      fullName: 'Valentina R.',
      documentType: null,
      documentNumber: null,
      birthDate: null,
      phone: null,
      emergencyPhone: null,
      email: null,
    });
  });

  it('sin filas es una lista vacía', async () => {
    recorded.rpcResponse = { data: null, error: null };
    expect(await departureTravelers('f-1')).toEqual([]);
  });

  it('el error de la base se lanza tal cual', async () => {
    recorded.rpcResponse = { data: null, error: new Error('DATOS_NO_DISPONIBLES') };
    await expect(departureTravelers('f-1')).rejects.toThrow('DATOS_NO_DISPONIBLES');
  });
});

describe('registrar la llegada de una persona', () => {
  it('llama a registrar_asistencia_persona con la reserva, el cupo y si llegó', async () => {
    await recordAttendance('b-1', 2, true);
    expect(recorded.rpc).toEqual([['registrar_asistencia_persona', { p_booking_id: 'b-1', p_orden: 2, p_llego: true }]]);
  });

  it('«no se presentó» manda false y, con null, borra el registro de ese cupo (vuelve a «sin registrar»)', async () => {
    await recordAttendance('b-1', 0, false);
    await recordAttendance('b-1', 0, null);
    expect(recorded.rpc).toEqual([
      ['registrar_asistencia_persona', { p_booking_id: 'b-1', p_orden: 0, p_llego: false }],
      ['registrar_asistencia_persona', { p_booking_id: 'b-1', p_orden: 0, p_llego: null }],
    ]);
  });

  it('el error de la base se lanza para que la pantalla lo traduzca', async () => {
    recorded.rpcResponse = { data: null, error: new Error('CHECKIN_FUERA_DE_FECHA') };
    await expect(recordAttendance('b-1', 1, true)).rejects.toThrow('CHECKIN_FUERA_DE_FECHA');
  });
});

describe('marcar a toda la reserva', () => {
  it('llama a registrar_asistencia con todas las personas de la reserva: la base marca cada cupo', async () => {
    await recordAllArrived('b-1', 3);
    expect(recorded.rpc).toEqual([['registrar_asistencia', { p_booking_id: 'b-1', p_llegaron: 3 }]]);
  });

  it('el error de la base se lanza para que la pantalla lo traduzca', async () => {
    recorded.rpcResponse = { data: null, error: new Error('CHECKIN_NO_PERMITIDO') };
    await expect(recordAllArrived('b-1', 3)).rejects.toThrow('CHECKIN_NO_PERMITIDO');
  });
});

describe('la salida con su plan y su gente', () => {
  const date = planDate({ id: 'f-1', plan_id: 'p-1', fecha: '2026-10-25' });
  const owned = { ...plan('Comuna 13', [date]), id: 'p-1', agencies: agency() };

  it('busca la fecha dentro de un plan de la agencia de la sesión, con la agencia embebida', async () => {
    query.result = { data: owned, error: null };
    recorded.rpcResponse = { data: [row()], error: null };
    const sheet = await departureSheet('f-1');
    expect(query.calls).toEqual([
      ['from', 'plans'],
      ['select', '*, agencies(*), plan_dates!inner(*)'],
      ['eq', 'agency_id', 'ag-1'],
      ['eq', 'plan_dates.id', 'f-1'],
    ]);
    expect(sheet?.plan.titulo).toBe('Comuna 13');
    expect(sheet?.date).toEqual(date);
    expect(sheet?.bookings.map((b) => b.bookingId)).toEqual(['b-1']);
  });

  it('suma lo recaudado de las reservas pagadas de esa fecha, leídas del plan', async () => {
    query.result = { data: owned, error: null };
    recorded.rpcResponse = { data: [row()], error: null };
    vi.mocked(planBuyers).mockResolvedValue([
      planBuyer({ bookingId: 'b-1', planDateId: 'f-1', amount: 258000 }),
      planBuyer({ bookingId: 'b-2', planDateId: 'f-1', amount: 129000, status: 'pendiente_pago' }),
      planBuyer({ bookingId: 'b-3', planDateId: 'f-2', amount: 500000 }),
    ]);
    const sheet = await departureSheet('f-1');
    expect(planBuyers).toHaveBeenCalledWith('p-1');
    expect(sheet?.collected).toBe(258000);
  });

  it('si no se pueden leer las reservas del plan la salida se ve igual, sin la cifra recaudada', async () => {
    query.result = { data: owned, error: null };
    recorded.rpcResponse = { data: [row()], error: null };
    vi.mocked(planBuyers).mockRejectedValue(new Error('Failed to fetch'));
    const sheet = await departureSheet('f-1');
    expect(sheet?.bookings.map((b) => b.bookingId)).toEqual(['b-1']);
    expect(sheet?.collected).toBeUndefined();
  });

  it('una fecha que no es de la agencia (o no existe) es null y no pide a los viajeros ni las reservas del plan', async () => {
    query.result = { data: null, error: null };
    expect(await departureSheet('f-ajena')).toBeNull();
    expect(recorded.rpc).toEqual([]);
    expect(planBuyers).not.toHaveBeenCalled();
  });

  it('un id que no es uuid (una dirección escrita a mano) tampoco es una salida', async () => {
    query.result = { data: null, error: { code: '22P02', message: 'invalid input syntax for type uuid' } };
    expect(await departureSheet('no-es-uuid')).toBeNull();
  });

  it('sin agencia en la sesión no hay salida', async () => {
    vi.mocked(myAgency).mockResolvedValue(null);
    expect(await departureSheet('f-1')).toBeNull();
    expect(query.calls).toEqual([]);
  });

  it('otro error de la consulta se lanza', async () => {
    query.result = { data: null, error: new Error('Failed to fetch') };
    await expect(departureSheet('f-1')).rejects.toThrow('Failed to fetch');
  });
});
