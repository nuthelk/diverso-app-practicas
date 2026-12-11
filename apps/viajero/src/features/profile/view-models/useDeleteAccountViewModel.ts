import { useCallback, useRef, useState } from 'react';

import {
  DiversoError,
  type AccountDeletionBlockers,
  type AccountDeletionResult,
  type AuthRepository,
  type BookingRepository,
  type Public,
} from '@/core';
import { leaveLoginNotice } from '@/features/auth/model/login-notice';
import { errorMessageFor, loggableError } from '@/features/shared/model/error-message';

import {
  ACCOUNT_DELETED_NOTICE,
  DELETE_FAILED_PREFIX,
  isConfirmationTyped,
  LOAD_FAILED_TEXT,
  rejectedRefundCodes,
} from '../model/account-deletion-text';
import { forgetLocalUserData } from '../device/forget-local-data';

/**
 * - `loading`: revisando los bloqueos y las reservas.
 * - `loadFailed`: no se pudieron revisar; se reintenta.
 * - `notAllowed`: agencia o admin (no se elimina desde la app).
 * - `blocked`: reservas activas o reembolsos en curso (o una regla nueva del servidor).
 * - `ready`: se puede; falta escribir la palabra y confirmar (y, tras un 500 o sin red, el aviso).
 * - `deleting`: esperando a `cuenta-eliminar`; la hoja no se cierra.
 * - `deleted`: la cuenta ya no existe; se está cerrando la sesión (el guard lleva al login).
 */
export type DeleteAccountPhase = 'loading' | 'loadFailed' | 'notAllowed' | 'blocked' | 'ready' | 'deleting' | 'deleted';

interface DeleteAccountState {
  open: boolean;
  phase: DeleteAccountPhase;
  /** Lo último que dijo el servidor (la RPC o el 409); null mientras carga o si no se pudo leer. */
  blockers: AccountDeletionBlockers | null;
  /** Códigos de reservas con el reembolso rechazado: no bloquean, pero la hoja avisa. */
  rejectedRefunds: readonly string[];
  /** Lo que se escribió en el campo de confirmación. */
  confirmation: string;
  /** Aviso de la hoja: no se pudo revisar, o no se pudo eliminar (500, sin red). */
  message: string | null;
}

const closedState: DeleteAccountState = {
  open: false,
  phase: 'loading',
  blockers: null,
  rejectedRefunds: [],
  confirmation: '',
  message: null,
};

/**
 * ViewModel de «Eliminar cuenta» (T8, D-g, OK-5 A). Al abrir la hoja pide los bloqueos al servidor
 * (`bloqueos_eliminacion_cuenta`, la misma regla que `cuenta-eliminar`; L7) y las reservas que la app
 * ya lee (`myBookings`) para avisar de un reembolso rechazado (que no bloquea, pero con la cuenta se
 * pierde el contacto para devolver ese dinero). Sin poder leer las dos cosas no ofrece eliminar.
 *
 * Confirmar exige escribir «ELIMINAR» (plan) y llama a `cuenta-eliminar` una sola vez (un segundo
 * toque no hace nada). Según la respuesta (L8):
 * - eliminada (200, y 401/404 de una cuenta que ya no existe) → olvida lo guardado en el teléfono, deja
 *   el aviso del login y RECIÉN ENTONCES cierra la sesión de este dispositivo: el guard lleva al login
 *   en cuanto se cierra. Si olvidar o cerrar fallan, se registra y queda eliminada igual (auth-js borra
 *   la sesión local antes de avisar al servidor).
 * - 409 → `blocked` con lo que mandó el servidor; 403 → `notAllowed`. La sesión sigue.
 * - 500 o sin red → el aviso y el botón de nuevo (se reintenta). La sesión sigue.
 *
 * Revisar con la sesión de una cuenta que ya se eliminó (en otro dispositivo) da `CUENTA_NO_EXISTE`:
 * también termina como eliminada. Los errores se registran sin datos (`loggableError`).
 */
export function useDeleteAccountViewModel(
  {
    auth,
    bookings,
  }: {
    auth: Pick<Public<AuthRepository>, 'deletionBlockers' | 'deleteAccount' | 'signOut'>;
    bookings: Pick<Public<BookingRepository>, 'myBookings'>;
  },
  { forgetLocalData = forgetLocalUserData }: { forgetLocalData?: () => Promise<void> } = {},
) {
  const [state, setState] = useState<DeleteAccountState>(closedState);
  /** Espejo síncrono del estado: un segundo toque antes del re-render ya lo ve. */
  const latest = useRef<DeleteAccountState>(closedState);
  /** Sube con cada carga y al cerrar: la respuesta de una carga anterior se descarta. */
  const loadId = useRef(0);

  const update = useCallback((changes: Partial<DeleteAccountState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  /** La cuenta ya no existe: olvidar, avisar y cerrar la sesión, en ese orden. */
  const finish = useCallback(async (): Promise<void> => {
    update({ phase: 'deleted', message: null });
    try {
      await forgetLocalData();
    } catch (e) {
      console.warn('DeleteAccountViewModel.forgetLocalData:', loggableError(e));
    }
    leaveLoginNotice(ACCOUNT_DELETED_NOTICE);
    try {
      await auth.signOut();
    } catch (e) {
      console.warn('DeleteAccountViewModel.signOut:', loggableError(e));
    }
  }, [auth, forgetLocalData, update]);

  const load = useCallback(async (): Promise<void> => {
    const id = ++loadId.current;
    update({ phase: 'loading', message: null });
    const [blockers, list] = await Promise.allSettled([auth.deletionBlockers(), bookings.myBookings()]);
    if (id !== loadId.current) return;
    if (blockers.status === 'rejected' && blockers.reason instanceof DiversoError && blockers.reason.code === 'CUENTA_NO_EXISTE') {
      await finish();
      return;
    }
    if (blockers.status === 'rejected' || list.status === 'rejected') {
      const reason: unknown = blockers.status === 'rejected' ? blockers.reason : (list as PromiseRejectedResult).reason;
      console.warn('DeleteAccountViewModel.load:', loggableError(reason));
      update({ phase: 'loadFailed', message: LOAD_FAILED_TEXT });
      return;
    }
    const b = blockers.value;
    update({
      phase: !b.isTraveler ? 'notAllowed' : b.deletable ? 'ready' : 'blocked',
      blockers: b,
      rejectedRefunds: rejectedRefundCodes(list.value),
    });
  }, [auth, bookings, finish, update]);

  /** «Eliminar cuenta» del Perfil: la hoja abre revisando, siempre desde cero. */
  const openSheet = useCallback(async (): Promise<void> => {
    if (latest.current.open) return;
    update({ ...closedState, open: true });
    await load();
  }, [load, update]);

  /** «Cancelar», «Entendido», el velo, el atrás de Android o el arrastre (no mientras elimina). */
  const close = useCallback(() => {
    if (latest.current.phase === 'deleting') return;
    loadId.current++;
    update({ open: false });
  }, [update]);

  const setConfirmation = useCallback(
    (text: string) => {
      if (latest.current.phase !== 'ready') return;
      update({ confirmation: text });
    },
    [update],
  );

  /** «Eliminar mi cuenta». */
  const confirm = useCallback(async (): Promise<void> => {
    const s = latest.current;
    if (!s.open || s.phase !== 'ready' || !isConfirmationTyped(s.confirmation)) return;
    update({ phase: 'deleting', message: null });
    let result: AccountDeletionResult;
    try {
      result = await auth.deleteAccount();
    } catch (e) {
      console.warn('DeleteAccountViewModel.confirm:', loggableError(e));
      update({ phase: 'ready', message: `${DELETE_FAILED_PREFIX} ${errorMessageFor(e)}` });
      return;
    }
    switch (result.outcome) {
      case 'deleted':
        await finish();
        return;
      case 'blocked':
        update({ phase: 'blocked', blockers: result.blockers });
        return;
      case 'notAllowed':
        update({ phase: 'notAllowed' });
    }
  }, [auth, finish, update]);

  const { open, phase, blockers, rejectedRefunds, confirmation, message } = state;
  return {
    sheet: {
      open,
      phase,
      blockers,
      rejectedRefunds,
      confirmation,
      message,
      /** La palabra está escrita y se puede confirmar. */
      canConfirm: phase === 'ready' && isConfirmationTyped(confirmation),
      /** Eliminando (o cerrando la sesión después): el botón con progreso, nada más se toca. */
      busy: phase === 'deleting' || phase === 'deleted',
    },
    openSheet,
    close,
    retry: load,
    setConfirmation,
    confirm,
  };
}

export type DeleteAccountViewModel = ReturnType<typeof useDeleteAccountViewModel>;
