import { act, renderHook } from '@testing-library/react-native';

import { AuthRepository, Booking, Refund, RefundStatus } from '@/core';
import { forgetLoginNotice, loginNotice } from '@/features/auth/model/login-notice';
import { useDeleteAccountViewModel } from '@/features/profile/view-models/useDeleteAccountViewModel';

import { httpError, networkError } from '../../../support/errors';
import { FakeBookingRepository, testBooking } from '../../../support/fake-booking-repository';
import { FakeEdgeFunctions } from '../../../support/fake-edge-functions';
import { createFakeSupabase, fakeSession, postgrestErrorBody, type HttpResponse } from '../../../support/fake-supabase';
import { createGate } from '../../../support/gate';

/**
 * `useDeleteAccountViewModel` (T8) con el `AuthRepository` DE VERDAD sobre el Supabase falso (la RPC
 * `bloqueos_eliminacion_cuenta`, la sesión de GoTrue) y la Edge Function `cuenta-eliminar` falsa: así
 * cada respuesta HTTP de L8 se prueba hasta la sesión (cerrada o no). Las reservas (para el aviso del
 * reembolso rechazado) salen de `FakeBookingRepository`; olvidar lo guardado en el teléfono es un doble.
 */

const BLOCKERS_PATH = '/rest/v1/rpc/bloqueos_eliminacion_cuenta';
const DELETABLE = { eliminable: true, rol: 'viajero', reservas_activas: [], reembolsos_en_curso: [] };

type Blockers = HttpResponse | (() => HttpResponse | Promise<HttpResponse>);

async function setup({
  blockers = { body: DELETABLE },
  respond = () => ({ eliminada: true }),
  bookings = [],
  logout = { status: 204 },
}: {
  blockers?: Blockers;
  respond?: () => unknown;
  bookings?: Booking[];
  logout?: HttpResponse;
} = {}) {
  const { client, requests } = createFakeSupabase(async (p) => {
    if (p.path === '/auth/v1/token') return { body: fakeSession('viajero-1', 'ana@diverso.test') };
    if (p.path === BLOCKERS_PATH) return typeof blockers === 'function' ? blockers() : blockers;
    if (p.path === '/auth/v1/logout') return logout;
    return { status: 204 };
  });
  const edgeFunctions = new FakeEdgeFunctions(respond);
  const auth = new AuthRepository({ client, edgeFunctions });
  await auth.signIn({ email: 'ana@diverso.test', password: 'clave123' });
  const bookingRepo = new FakeBookingRepository(bookings);
  const forgetLocalData = jest.fn(async () => {});
  const hook = await renderHook(() => useDeleteAccountViewModel({ auth, bookings: bookingRepo }, { forgetLocalData }));
  return { ...hook, auth, edgeFunctions, requests, bookingRepo, forgetLocalData };
}

type Harness = Awaited<ReturnType<typeof setup>>;

const openSheet = (r: Harness) => act(() => r.result.current.openSheet());
const type = (r: Harness, text: string) => act(async () => r.result.current.setConfirmation(text));
const confirm = (r: Harness) => act(() => r.result.current.confirm());

/** Abierta, lista y con «ELIMINAR» escrito. */
async function readyToDelete(options: Parameters<typeof setup>[0] = {}) {
  const r = await setup(options);
  await openSheet(r);
  await type(r, 'ELIMINAR');
  return r;
}

const blockerCalls = (r: Harness) => r.requests.filter((p) => p.path === BLOCKERS_PATH);
const signedIn = async (r: Harness) => (await r.auth.currentUserId()) !== null;

const rejected = (code: string) =>
  new Booking({
    ...testBooking({ code }),
    refunds: [
      new Refund({ id: `r-${code}`, bookingId: 'b', amount: 1, percentage: 100, status: RefundStatus.rejected, reason: '', createdAt: new Date() }),
    ],
  });

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
afterEach(() => {
  forgetLoginNotice();
  jest.restoreAllMocks();
});

describe('al abrir: los bloqueos', () => {
  test('cerrada hasta abrir; abre cargando y, con la RPC (sin argumentos) y las reservas, queda lista', async () => {
    const gate = createGate();
    const r = await setup({
      blockers: async () => {
        await gate.promise;
        return { body: DELETABLE };
      },
    });
    expect(r.result.current.sheet.open).toBe(false);

    let opening: Promise<void> = Promise.resolve();
    await act(async () => {
      opening = r.result.current.openSheet();
    });
    expect(r.result.current.sheet).toMatchObject({ open: true, phase: 'loading', canConfirm: false });

    gate.resolve();
    await act(() => opening);

    expect(r.result.current.sheet).toMatchObject({ open: true, phase: 'ready', rejectedRefunds: [], confirmation: '', message: null });
    expect(blockerCalls(r)).toHaveLength(1);
    expect(blockerCalls(r)[0]!.body).toStrictEqual({});
    expect(r.bookingRepo.listQueries).toBe(1);
  });

  test('con reservas activas y reembolsos en curso: bloqueada con los códigos del servidor', async () => {
    const r = await setup({
      blockers: { body: { eliminable: false, rol: 'viajero', reservas_activas: ['DIV-FUT01'], reembolsos_en_curso: ['DIV-CAN01'] } },
    });
    await openSheet(r);
    expect(r.result.current.sheet.phase).toBe('blocked');
    expect(r.result.current.sheet.blockers).toMatchObject({ activeBookings: ['DIV-FUT01'], refundsInProgress: ['DIV-CAN01'] });
    expect(r.result.current.sheet.canConfirm).toBe(false);
  });

  test.each(['agencia', 'admin'])('rol %s: no permitida (no se elimina desde la app)', async (rol) => {
    const r = await setup({ blockers: { body: { eliminable: false, rol, reservas_activas: [], reembolsos_en_curso: [] } } });
    await openSheet(r);
    expect(r.result.current.sheet.phase).toBe('notAllowed');
  });

  test('reembolso rechazado (de las reservas que ya carga la app, T5): no bloquea, pero queda para el aviso', async () => {
    const r = await setup({ bookings: [rejected('DIV-RECH1'), testBooking({ code: 'DIV-OK' }), rejected('DIV-RECH2')] });
    await openSheet(r);
    expect(r.result.current.sheet.phase).toBe('ready');
    expect(r.result.current.sheet.rejectedRefunds).toEqual(['DIV-RECH1', 'DIV-RECH2']);
  });

  test('si la RPC falla: «no pudimos revisar» y reintentar vuelve a pedir; nada se elimina', async () => {
    let fail = true;
    const r = await setup({ blockers: () => (fail ? { status: 503, body: { message: 'caído' } } : { body: DELETABLE }) });
    await openSheet(r);
    expect(r.result.current.sheet).toMatchObject({
      phase: 'loadFailed',
      message: 'No pudimos revisar tu cuenta. Revisa tu conexión e intenta de nuevo.',
    });
    expect(r.edgeFunctions.calls).toEqual([]);

    fail = false;
    await act(() => r.result.current.retry());
    expect(r.result.current.sheet).toMatchObject({ phase: 'ready', message: null });
    expect(blockerCalls(r)).toHaveLength(2);
  });

  test('si las reservas no cargan, tampoco (sin ellas no sabríamos de un reembolso rechazado)', async () => {
    const r = await setup();
    r.bookingRepo.failure = new Error('sin red');
    await openSheet(r);
    expect(r.result.current.sheet.phase).toBe('loadFailed');
  });

  test('CUENTA_NO_EXISTE al revisar (se eliminó en otro dispositivo): termina como eliminada y cierra la sesión', async () => {
    const r = await setup({ blockers: { status: 400, body: postgrestErrorBody('CUENTA_NO_EXISTE') } });
    await openSheet(r);
    expect(r.result.current.sheet.phase).toBe('deleted');
    expect(await signedIn(r)).toBe(false);
    expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');
    expect(r.edgeFunctions.calls).toEqual([]);
  });

  test('cerrar mientras carga descarta la respuesta tardía; reabrir vuelve a revisar', async () => {
    const gate = createGate();
    let calls = 0;
    const r = await setup({
      blockers: async () => {
        calls++;
        if (calls === 1) {
          await gate.promise;
          return { body: { eliminable: false, rol: 'viajero', reservas_activas: ['DIV-VIEJA'], reembolsos_en_curso: [] } };
        }
        return { body: DELETABLE };
      },
    });
    let firstOpen: Promise<void> = Promise.resolve();
    await act(async () => {
      firstOpen = r.result.current.openSheet();
    });
    await act(async () => r.result.current.close());
    expect(r.result.current.sheet.open).toBe(false);

    await openSheet(r);
    gate.resolve();
    await act(() => firstOpen);

    expect(r.result.current.sheet).toMatchObject({ open: true, phase: 'ready' });
  });

  test('reabrir empieza de cero: sin la palabra escrita ni el aviso anterior', async () => {
    const r = await readyToDelete({ respond: () => networkError() });
    await confirm(r);
    expect(r.result.current.sheet.message).not.toBeNull();
    await act(async () => r.result.current.close());

    await openSheet(r);
    expect(r.result.current.sheet).toMatchObject({ phase: 'ready', confirmation: '', message: null, canConfirm: false });
  });
});

describe('confirmar', () => {
  test('sin escribir «ELIMINAR» no se puede: no llama a la función', async () => {
    const r = await setup();
    await openSheet(r);
    await type(r, 'ELIMINA');
    expect(r.result.current.sheet.canConfirm).toBe(false);

    await confirm(r);

    expect(r.edgeFunctions.calls).toEqual([]);
    expect(r.result.current.sheet.phase).toBe('ready');
    expect(await signedIn(r)).toBe(true);
  });

  test('200: llama a cuenta-eliminar; antes de cerrar la sesión olvida lo guardado y deja el aviso del login', async () => {
    const r = await readyToDelete();
    expect(r.result.current.sheet.canConfirm).toBe(true);
    const atSignOut: { forgotten: number; notice: string | null }[] = [];
    r.auth.onAuthStateChanged((userId) => {
      if (userId === null) atSignOut.push({ forgotten: r.forgetLocalData.mock.calls.length, notice: loginNotice() });
    });

    await confirm(r);

    expect(r.edgeFunctions.calls).toEqual([['cuenta-eliminar', {}]]);
    expect(r.result.current.sheet.phase).toBe('deleted');
    expect(await signedIn(r)).toBe(false);
    // `signOut` de este dispositivo (`scope: 'local'`).
    expect(r.requests.find((p) => p.path === '/auth/v1/logout')?.params['scope']).toEqual(['local']);
    expect(atSignOut).toEqual([{ forgotten: 1, notice: 'Eliminamos tu cuenta y tus datos personales.' }]);
  });

  test('mientras elimina: ocupada, no se cierra y un segundo toque no vuelve a llamar', async () => {
    const gate = createGate();
    const r = await readyToDelete({ respond: () => ({ eliminada: true }) });
    const invoke = r.edgeFunctions.invoke.bind(r.edgeFunctions);
    jest.spyOn(r.edgeFunctions, 'invoke').mockImplementation(async (fn, body) => {
      await gate.promise;
      return invoke(fn, body);
    });

    let deleting: Promise<void> = Promise.resolve();
    await act(async () => {
      deleting = r.result.current.confirm();
    });
    expect(r.result.current.sheet).toMatchObject({ phase: 'deleting', busy: true });
    await confirm(r);
    await act(async () => r.result.current.close());
    expect(r.result.current.sheet.open).toBe(true);

    gate.resolve();
    await act(() => deleting);
    expect(r.edgeFunctions.invoke).toHaveBeenCalledTimes(1);
    expect(r.result.current.sheet.phase).toBe('deleted');
  });

  test.each([
    ['401 NO_AUTENTICADO', httpError(401, { error: 'NO_AUTENTICADO', mensaje: 'x' })],
    ['401 del gateway', httpError(401, { code: 401, message: 'Invalid JWT' })],
    ['404 CUENTA_NO_EXISTE', httpError(404, { error: 'CUENTA_NO_EXISTE', mensaje: 'x' })],
  ])('%s (ya estaba eliminada: una respuesta perdida): cierra la sesión como eliminada', async (_name, failure) => {
    const r = await readyToDelete({ respond: () => failure });
    await confirm(r);
    expect(r.result.current.sheet.phase).toBe('deleted');
    expect(r.forgetLocalData).toHaveBeenCalledTimes(1);
    expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');
    expect(await signedIn(r)).toBe(false);
  });

  test('409 CUENTA_CON_PENDIENTES (algo apareció mientras tanto): bloqueada con los códigos del servidor; la sesión sigue', async () => {
    const r = await readyToDelete({
      respond: () => httpError(409, { error: 'CUENTA_CON_PENDIENTES', reservas_activas: ['DIV-NUEVA'], reembolsos_en_curso: [] }),
    });
    await confirm(r);
    expect(r.result.current.sheet.phase).toBe('blocked');
    expect(r.result.current.sheet.blockers).toMatchObject({ activeBookings: ['DIV-NUEVA'], refundsInProgress: [] });
    expect(await signedIn(r)).toBe(true);
    expect(r.forgetLocalData).not.toHaveBeenCalled();
    expect(loginNotice()).toBeNull();
  });

  test('409 con las listas vacías: bloqueada igual (la hoja usa el texto genérico)', async () => {
    const r = await readyToDelete({ respond: () => httpError(409, { error: 'CUENTA_CON_PENDIENTES' }) });
    await confirm(r);
    expect(r.result.current.sheet.phase).toBe('blocked');
    expect(r.result.current.sheet.blockers).toMatchObject({ activeBookings: [], refundsInProgress: [] });
  });

  test('403 CUENTA_NO_ELIMINABLE: no permitida; la sesión sigue', async () => {
    const r = await readyToDelete({ respond: () => httpError(403, { error: 'CUENTA_NO_ELIMINABLE', mensaje: 'x' }) });
    await confirm(r);
    expect(r.result.current.sheet.phase).toBe('notAllowed');
    expect(await signedIn(r)).toBe(true);
  });

  test.each([
    ['500 ERROR_INTERNO', httpError(500, { error: 'ERROR_INTERNO', mensaje: 'x' }), 'No pudimos eliminar tu cuenta. El servidor tuvo un problema. Intenta de nuevo en un momento.'],
    ['red caída', networkError(), 'No pudimos eliminar tu cuenta. Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.'],
  ])('%s: el aviso, el botón sigue y NO cierra la sesión; reintentar elimina', async (_name, failure, message) => {
    let fail = true;
    const r = await readyToDelete({ respond: () => (fail ? failure : { eliminada: true }) });

    await confirm(r);

    expect(r.result.current.sheet).toMatchObject({ phase: 'ready', message, canConfirm: true, busy: false });
    expect(await signedIn(r)).toBe(true);
    expect(r.forgetLocalData).not.toHaveBeenCalled();
    expect(loginNotice()).toBeNull();

    fail = false;
    await confirm(r);
    expect(r.result.current.sheet).toMatchObject({ phase: 'deleted', message: null });
    expect(r.edgeFunctions.calls).toHaveLength(2);
    expect(await signedIn(r)).toBe(false);
  });

  test('si olvidar lo guardado o avisar al servidor del cierre fallan: queda eliminada y sin sesión igual', async () => {
    const r = await readyToDelete({ logout: { status: 500, body: { message: 'caído' } } });
    r.forgetLocalData.mockRejectedValueOnce(new Error('disco'));

    await confirm(r);

    expect(r.result.current.sheet.phase).toBe('deleted');
    // auth-js borra la sesión local antes de llamar a /logout: la del teléfono ya no está.
    expect(await signedIn(r)).toBe(false);
    expect(loginNotice()).toBe('Eliminamos tu cuenta y tus datos personales.');
  });
});
