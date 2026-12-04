import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  functionHttpError,
  functionNetworkError,
  functionOk,
  recorded,
  reset,
  supabase as fakeSupabase,
} from '@tests/fake-supabase';
import { cancellationPreview, cancellationResult } from '@tests/fixtures';
import { emptyDraft } from '@/features/plans/model/plan';
import {
  updatePlan,
  createPlan,
  cancelDeparture,
  departureCancellationPreview,
  addPlanDates,
} from '@/features/plans/api/plans.api';
import { errorMessage } from '@/shared/api/errors';

vi.mock('@/shared/api/supabase', () => import('@tests/fake-supabase'));

beforeEach(reset);

const oldText = 'Cancelación gratis hasta 12 horas antes.';
const draft = {
  ...emptyDraft(),
  title: 'Guatapé',
  cancellationPolicy: oldText,
  freeCancellationHours: 48,
  partialRefundHours: 24,
  partialRefundPercent: 50,
  departureTime: '07:30',
};
const EXPECTED_TEXT =
  'Cancelación gratuita hasta 48 horas antes. Entre 48 y 24 horas: reembolso del 50 %. Menos de 24 horas: sin reembolso.';

describe('guardar un plan: texto y números van juntos', () => {
  it('crearPlan escribe el texto generado y las columnas numéricas en la misma fila', async () => {
    await createPlan('ag-1', draft);
    expect(recorded.table).toBe('plans');
    expect(recorded.insert).toMatchObject({
      agency_id: 'ag-1',
      politica_cancelacion: EXPECTED_TEXT,
      horas_cancelacion_gratuita: 48,
      horas_reembolso_parcial: 24,
      porcentaje_reembolso_parcial: 50,
      hora_salida: '07:30',
    });
  });

  it('actualizarPlan también: nunca guarda el texto viejo con números nuevos', async () => {
    await updatePlan({ ...draft, id: 'plan-9' });
    expect(recorded.update).toMatchObject({ politica_cancelacion: EXPECTED_TEXT, horas_cancelacion_gratuita: 48 });
    expect(recorded.update).not.toMatchObject({ politica_cancelacion: oldText });
    expect(recorded.eq).toEqual([['id', 'plan-9']]);
  });
});

/** La fila que devuelve `vista_previa_cancelar_salida` para la vista previa del fixture. */
const previewRow = {
  plan_date_id: 'f-1',
  fecha: '2099-01-10',
  hora_salida: '06:00:00',
  ya_partio: false,
  cancelada: false,
  cancelada_at: null,
  motivo: null,
  viajeros: [
    { codigo: 'DV-AAAA1111', nombre_corto: 'Ana M.', pax: 2, estado: 'confirmada', monto_pagado: 400000, reembolso_estado: null },
    { codigo: 'DV-BBBB2222', nombre_corto: 'Luis P.', pax: 1, estado: 'pendiente_pago', monto_pagado: 0, reembolso_estado: null },
  ],
  personas: 3,
  total_reembolso: 400000,
  anticipo_entregado: 0,
};

/** El cuerpo 200 de `salidas-cancelar` para el resultado del fixture. */
const resultBody = {
  plan_date_id: 'f-1',
  ya_cancelada: false,
  motivo: 'El río está crecido y no es seguro.',
  reservas: 2,
  personas: 3,
  total_reembolso: 400000,
  reembolsos: { aprobados: 1, pendientes: 0, rechazados: 0 },
  detalle_reembolsos: [{ refund_id: 'rf-1', booking_codigo: 'DV-AAAA1111', monto: 400000, estado: 'aprobado' }],
};

describe('vista previa de cancelar una salida', () => {
  it('llama a vista_previa_cancelar_salida con la fecha y traduce la fila al modelo', async () => {
    recorded.rpcResponse = { data: previewRow, error: null };
    const preview = await departureCancellationPreview('f-1');
    expect(recorded.rpc).toEqual([['vista_previa_cancelar_salida', { p_plan_date_id: 'f-1' }]]);
    expect(preview).toEqual(cancellationPreview());
  });

  it('una fecha cancelada trae cuándo, el motivo y el estado de cada reembolso', async () => {
    recorded.rpcResponse = {
      data: {
        ...previewRow,
        ya_partio: true,
        cancelada: true,
        cancelada_at: '2026-11-30T15:00:00+00:00',
        motivo: 'El río está crecido y no es seguro.',
        viajeros: [{ ...previewRow.viajeros[0], estado: 'cancelada', reembolso_estado: 'pendiente' }],
        anticipo_entregado: 52800,
      },
      error: null,
    };
    expect(await departureCancellationPreview('f-1')).toMatchObject({
      departed: true,
      cancelled: true,
      cancelledAt: '2026-11-30T15:00:00+00:00',
      reason: 'El río está crecido y no es seguro.',
      travelers: [{ code: 'DV-AAAA1111', status: 'cancelada', refundStatus: 'pendiente' }],
      advanceDelivered: 52800,
    });
  });

  it('si el servidor la rechaza, lanza su error (NO_AUTORIZADO, FECHA_NO_EXISTE)', async () => {
    recorded.rpcResponse = { data: null, error: { message: 'NO_AUTORIZADO' } };
    await expect(departureCancellationPreview('f-1')).rejects.toMatchObject({ message: 'NO_AUTORIZADO' });
  });
});

describe('cancelar una salida (Edge Function salidas-cancelar)', () => {
  it('manda la fecha y el motivo recortado, y traduce la respuesta al modelo', async () => {
    recorded.invokeResponses = [functionOk(resultBody)];
    const result = await cancelDeparture('f-1', '  El río está crecido y no es seguro.  ');
    expect(recorded.invoke).toEqual([['salidas-cancelar', { plan_date_id: 'f-1', motivo: 'El río está crecido y no es seguro.' }]]);
    expect(result).toEqual(cancellationResult());
  });

  it('reintentar reembolsos llama a la misma función sin motivo y trae las cuentas nuevas', async () => {
    recorded.invokeResponses = [
      functionOk({
        ...resultBody,
        ya_cancelada: true,
        reembolsos: { aprobados: 2, pendientes: 1, rechazados: 1 },
        detalle_reembolsos: [],
      }),
    ];
    const result = await cancelDeparture('f-1', null);
    expect(recorded.invoke).toEqual([['salidas-cancelar', { plan_date_id: 'f-1' }]]);
    expect(result).toMatchObject({ alreadyCancelled: true, refunds: { approved: 2, pending: 1, rejected: 1 } });
  });

  it.each([
    [400, { error: 'SOLICITUD_INVALIDA', mensaje: 'Solicitud inválida.' }, 'No pudimos procesar la solicitud. Recarga la página e inténtalo de nuevo.'],
    [400, { error: 'MOTIVO_INVALIDO', mensaje: 'Motivo inválido.' }, 'El motivo debe tener entre 10 y 300 caracteres.'],
    [401, { msg: 'Invalid JWT' }, 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.'],
    [401, { error: 'NO_AUTENTICADO', mensaje: 'Inicia sesión para continuar.' }, 'Tu sesión expiró. Vuelve a iniciar sesión e inténtalo de nuevo.'],
    [403, { error: 'NO_AUTORIZADO', mensaje: 'No autorizado.' }, 'No tienes permiso para esta acción.'],
    [404, { error: 'FECHA_NO_EXISTE', mensaje: 'La fecha no existe.' }, 'Esa fecha ya no existe. Recarga la lista.'],
    [409, { error: 'FECHA_YA_SALIO', mensaje: 'La salida ya partió.' }, 'Esta salida ya partió: no se puede cancelar.'],
    [500, { error: 'ERROR_INTERNO', mensaje: 'Error interno.' }, 'Algo falló en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.'],
    [503, { error: 'SOLO_MODO_PRUEBA', mensaje: 'Solo modo prueba.' }, 'Los reembolsos no están disponibles: el servidor de pagos no está en modo de prueba. Avísale al equipo Diverso.'],
    [502, undefined, 'Algo falló en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.'],
  ])('un %i (%j) se traduce a un mensaje para la agencia', async (status, body, message) => {
    recorded.invokeResponses = [functionHttpError(status, body)];
    const error = await cancelDeparture('f-1', 'El río está crecido y no es seguro.').catch((e: unknown) => e);
    expect(errorMessage(error)).toBe(message);
  });

  it('sin conexión lo dice', async () => {
    recorded.invokeResponses = [functionNetworkError()];
    const error = await cancelDeparture('f-1', 'El río está crecido y no es seguro.').catch((e: unknown) => e);
    expect(errorMessage(error)).toBe('No hay conexión con el servidor. Verifica que el backend esté encendido.');
  });
});

describe('agregar varias fechas de una vez', () => {
  it('inserta todas las filas en una sola petición, cada una con su cupo completo disponible', async () => {
    await addPlanDates('p-1', ['2027-02-12', '2027-02-13'], 16);
    expect(recorded.table).toBe('plan_dates');
    expect(recorded.insert).toEqual([
      { plan_id: 'p-1', fecha: '2027-02-12', cupo_total: 16, cupo_disponible: 16 },
      { plan_id: 'p-1', fecha: '2027-02-13', cupo_total: 16, cupo_disponible: 16 },
    ]);
  });

  it('sin fechas no pide nada', async () => {
    await addPlanDates('p-1', [], 16);
    expect(recorded.table).toBe('');
    expect(recorded.insert).toBeNull();
  });

  it('si la base rechaza el lote (p. ej. un día repetido) lanza su error: no se agrega ninguna', async () => {
    vi.spyOn(fakeSupabase, 'from').mockReturnValueOnce({
      insert: () => Promise.resolve({ error: { message: 'duplicate key value violates unique constraint "plan_dates_plan_id_fecha_key"' } }),
    } as never);
    const error = await addPlanDates('p-1', ['2027-02-12'], 16).catch((e: unknown) => e);
    expect(errorMessage(error)).toBe('Este plan ya tiene una fecha ese día (aunque esté cancelada): elige otro día.');
  });
});

describe('guardar un plan con más fotos de las permitidas', () => {
  /** El error de PostgREST cuando un check rechaza la fila (SQLSTATE 23514). */
  const checkViolation = (constraint: string) => ({
    code: '23514',
    message: `new row for relation "plans" violates check constraint "${constraint}"`,
    details: 'Failing row contains (…, Toma fotos en el mirador, …).',
    hint: null,
  });

  /** La base rechaza el insert (crear) o el update (editar) con este error. */
  function rejectWrite(error: unknown) {
    vi.spyOn(fakeSupabase, 'from').mockReturnValueOnce({
      insert: () => ({ select: () => ({ single: () => Promise.resolve({ data: null, error }) }) }),
      update: () => ({ eq: () => Promise.resolve({ error }) }),
    } as never);
  }

  it.each([
    ['crear', () => createPlan('ag-1', draft)],
    ['editar', () => updatePlan({ ...draft, id: 'plan-9' })],
  ])('al %s, el check de fotos se explica con el tope', async (_case, save) => {
    rejectWrite(checkViolation('plans_fotos_max'));
    await expect(save()).rejects.toThrow('Un plan puede tener hasta 5 fotos.');
  });

  it('otro check del plan no se confunde con el de fotos (aunque la fila diga «fotos»)', async () => {
    rejectWrite(checkViolation('plans_politica_parcial_coherente'));
    const error = await updatePlan({ ...draft, id: 'plan-9' }).catch((e: unknown) => e);
    expect(errorMessage(error)).toBe('La ventana parcial debe ser menor que la de cancelación gratuita y llevar su porcentaje.');
  });

  it('otro error con «fotos» que no es un check se lanza tal cual', async () => {
    rejectWrite({ code: '42501', message: 'permission denied for column fotos' });
    await expect(updatePlan({ ...draft, id: 'plan-9' })).rejects.toMatchObject({ code: '42501' });
  });
});
