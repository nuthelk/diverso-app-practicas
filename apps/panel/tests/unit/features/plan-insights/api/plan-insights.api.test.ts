import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recorded, reset } from '@tests/fake-supabase';
import { buyerDetails, latestPlanReview, planBuyers } from '@/features/plan-insights/api/plan-insights.api';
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

describe('datos completos de un comprador', () => {
  const detailsRow = {
    booking_id: 'b-1',
    nombre: 'Laura Vélez Restrepo',
    tipo_documento: 'cc',
    numero_documento: '1037654321',
    fecha_nacimiento: '1996-03-14',
    telefono: '300 482 1177',
    correo: 'laura.velez@gmail.com',
  };
  const details = {
    bookingId: 'b-1',
    fullName: 'Laura Vélez Restrepo',
    documentType: 'cc',
    documentNumber: '1037654321',
    birthDate: '1996-03-14',
    phone: '300 482 1177',
    email: 'laura.velez@gmail.com',
  };

  it('pide datos_comprador con el id de esa reserva (una sola llamada) y traduce la fila', async () => {
    recorded.rpcResponse = { data: [detailsRow], error: null };
    expect(await buyerDetails('b-1')).toEqual(details);
    expect(recorded.rpc).toEqual([['datos_comprador', { p_booking_id: 'b-1' }]]);
  });

  it('acepta la fila suelta y deja en null lo que el viajero no ha llenado', async () => {
    recorded.rpcResponse = {
      data: { ...detailsRow, tipo_documento: null, numero_documento: null, fecha_nacimiento: null, telefono: null, correo: null },
      error: null,
    };
    expect(await buyerDetails('b-1')).toEqual({
      bookingId: 'b-1',
      fullName: 'Laura Vélez Restrepo',
      documentType: null,
      documentNumber: null,
      birthDate: null,
      phone: null,
      email: null,
    });
  });

  it('sin filas es DATOS_NO_DISPONIBLES, con su mensaje para la agencia', async () => {
    recorded.rpcResponse = { data: [], error: null };
    const failure = await buyerDetails('b-1').catch((e: unknown) => e);
    expect(errorMessage(failure)).toBe(
      'Los datos de este viajero no están disponibles: solo se comparten los de reservas pagadas de tus salidas.',
    );
  });

  it('el error de la base se propaga tal cual', async () => {
    const error = { message: 'DATOS_NO_DISPONIBLES' };
    recorded.rpcResponse = { data: null, error };
    await expect(buyerDetails('b-1')).rejects.toBe(error);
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
