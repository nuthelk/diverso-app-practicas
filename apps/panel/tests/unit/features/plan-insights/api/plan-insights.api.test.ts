import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import { bookingTravelers, latestPlanReview, planBuyers } from '@/features/plan-insights/api/plan-insights.api';
import { errorMessage } from '@/shared/api/errors';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

/** La fila que devuelve `compradores_plan` (0028) para Laura V. */
const buyerRow = {
  booking_id: 'b-1',
  codigo: 'DIV-C13A27',
  plan_date_id: 'f-1',
  fecha: '2026-12-11',
  nombre_corto: 'Laura V.',
  pax: 2,
  monto_total: 258000,
  comision: 30960,
  saldo_agencia: 227040,
  estado: 'confirmada',
  metodo: 'nequi',
  created_at: '2026-11-20T15:00:00Z',
  datos_disponibles: true,
};

describe('compradores del plan', () => {
  it('pide compradores_plan con el id del plan y traduce cada fila al modelo en inglés', async () => {
    recorded.rpcResponse = { data: [buyerRow], error: null };
    expect(await planBuyers('p-1')).toEqual([
      {
        bookingId: 'b-1',
        code: 'DIV-C13A27',
        planDateId: 'f-1',
        date: '2026-12-11',
        shortName: 'Laura V.',
        pax: 2,
        amount: 258000,
        commission: 30960,
        agencyBalance: 227040,
        status: 'confirmada',
        method: 'nequi',
        createdAt: '2026-11-20T15:00:00Z',
        detailsAvailable: true,
      },
    ]);
    expect(recorded.rpc).toEqual([['compradores_plan', { p_plan_id: 'p-1' }]]);
  });

  it('una reserva sin pago conserva el método en null y no ofrece datos', async () => {
    recorded.rpcResponse = {
      data: [{ ...buyerRow, estado: 'pendiente_pago', metodo: null, datos_disponibles: false }],
      error: null,
    };
    const [buyer] = await planBuyers('p-1');
    expect(buyer).toMatchObject({ status: 'pendiente_pago', method: null, detailsAvailable: false });
  });

  it('si la vista repite una reserva (un pago por fila) se queda con la primera', async () => {
    recorded.rpcResponse = { data: [buyerRow, { ...buyerRow, metodo: 'tarjeta' }], error: null };
    const buyers = await planBuyers('p-1');
    expect(buyers).toHaveLength(1);
    expect(buyers[0].method).toBe('nequi');
  });

  it('una respuesta vacía es una lista vacía y un error se propaga', async () => {
    expect(await planBuyers('p-1')).toEqual([]);
    const error = { message: 'permission denied for function compradores_plan' };
    recorded.rpcResponse = { data: null, error };
    await expect(planBuyers('p-1')).rejects.toBe(error);
  });
});

describe('viajeros de una reserva', () => {
  /** Las filas de `viajeros_reserva` (0030): orden 0 es quien compra, 1..n los acompañantes (sin correo). */
  const buyerTravelerRow = {
    orden: 0,
    rol: 'comprador',
    nombre: 'Laura Vélez Restrepo',
    tipo_documento: 'cc',
    numero_documento: '1037654321',
    fecha_nacimiento: '1996-03-14',
    celular: '300 482 1177',
    celular_emergencia: '3115550101',
    correo: 'laura.velez@gmail.com',
  };
  const companionRow = {
    orden: 1,
    rol: 'acompanante',
    nombre: 'Mateo Vélez Ríos',
    tipo_documento: 'rc',
    numero_documento: '1020304050',
    fecha_nacimiento: '2015-05-20',
    celular: null,
    celular_emergencia: '3115550101',
    correo: null,
  };
  const buyer = {
    fullName: 'Laura Vélez Restrepo',
    documentType: 'cc',
    documentNumber: '1037654321',
    birthDate: '1996-03-14',
    phone: '300 482 1177',
    emergencyPhone: '3115550101',
    email: 'laura.velez@gmail.com',
  };
  const companion = {
    fullName: 'Mateo Vélez Ríos',
    documentType: 'rc',
    documentNumber: '1020304050',
    birthDate: '2015-05-20',
    phone: null,
    emergencyPhone: '3115550101',
    email: null,
  };

  it('pide viajeros_reserva con el id de esa reserva (una sola llamada) y traduce las filas al modelo en inglés', async () => {
    recorded.rpcResponse = { data: [buyerTravelerRow, companionRow], error: null };
    expect(await bookingTravelers('b-1')).toEqual({ buyer, companions: [companion] });
    expect(recorded.rpc).toEqual([['viajeros_reserva', { p_booking_id: 'b-1' }]]);
  });

  it('los acompañantes quedan por orden aunque lleguen desordenados, y quien compra no depende de su posición', async () => {
    const second = { ...companionRow, orden: 2, nombre: 'Ana Vélez Ríos' };
    recorded.rpcResponse = { data: [second, companionRow, buyerTravelerRow], error: null };
    const travelers = await bookingTravelers('b-1');
    expect(travelers.buyer.fullName).toBe('Laura Vélez Restrepo');
    expect(travelers.companions.map((c) => c.fullName)).toEqual(['Mateo Vélez Ríos', 'Ana Vélez Ríos']);
  });

  it('una reserva de una sola persona no trae acompañantes', async () => {
    recorded.rpcResponse = { data: [buyerTravelerRow], error: null };
    expect(await bookingTravelers('b-1')).toEqual({ buyer, companions: [] });
  });

  it('deja en null lo que el viajero no ha llenado (incluido el contacto de emergencia)', async () => {
    recorded.rpcResponse = {
      data: [{ ...buyerTravelerRow, tipo_documento: null, numero_documento: null, fecha_nacimiento: null, celular: null, celular_emergencia: null, correo: null }],
      error: null,
    };
    expect((await bookingTravelers('b-1')).buyer).toEqual({
      fullName: 'Laura Vélez Restrepo',
      documentType: null,
      documentNumber: null,
      birthDate: null,
      phone: null,
      emergencyPhone: null,
      email: null,
    });
  });

  it('sin filas, o sin la fila de quien compra, es DATOS_NO_DISPONIBLES, con su mensaje para la agencia', async () => {
    const message =
      'Los datos de este viajero no están disponibles: solo se comparten los de reservas pagadas de tus salidas.';
    recorded.rpcResponse = { data: [], error: null };
    expect(errorMessage(await bookingTravelers('b-1').catch((e: unknown) => e))).toBe(message);
    recorded.rpcResponse = { data: null, error: null };
    expect(errorMessage(await bookingTravelers('b-1').catch((e: unknown) => e))).toBe(message);
    recorded.rpcResponse = { data: [companionRow], error: null };
    expect(errorMessage(await bookingTravelers('b-1').catch((e: unknown) => e))).toBe(message);
  });

  it('el error de la base se propaga tal cual', async () => {
    const error = { message: 'DATOS_NO_DISPONIBLES' };
    recorded.rpcResponse = { data: null, error };
    await expect(bookingTravelers('b-1')).rejects.toBe(error);
  });
});

describe('última reseña del plan', () => {
  const review = {
    id: 'r-1',
    plan_id: 'p-1',
    plan_titulo: 'Comuna 13',
    plan_foto: null,
    calificacion: 5,
    comentario: 'Súper recomendado.',
    nombre_corto: 'Andrés M.',
    created_at: '2026-11-02T10:00:00Z',
    respuesta_texto: null,
    respuesta_created_at: null,
    respuesta_editada_at: null,
  };

  it('pide una sola reseña de ese plan de esa agencia con resenas_publicas', async () => {
    recorded.rpcResponse = { data: [review], error: null };
    expect(await latestPlanReview('ag-1', 'p-1')).toMatchObject({
      id: 'r-1',
      calificacion: 5,
      comentario: 'Súper recomendado.',
      nombre_corto: 'Andrés M.',
      plan_titulo: 'Comuna 13',
      created_at: '2026-11-02T10:00:00Z',
    });
    expect(recorded.rpc).toEqual([['resenas_publicas', { p_agency_id: 'ag-1', p_plan_id: 'p-1', p_limite: 1, p_desde: 0 }]]);
  });

  it('sin reseñas devuelve null', async () => {
    expect(await latestPlanReview('ag-1', 'p-1')).toBeNull();
  });
});
