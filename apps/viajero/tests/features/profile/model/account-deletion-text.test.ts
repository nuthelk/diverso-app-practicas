import { AccountDeletionBlockers, Booking, Refund, RefundStatus, UserRole } from '@/core';
import { joinCodes } from '@/features/bookings/model/booking-format';
import {
  ACCOUNT_DELETED_NOTICE,
  blockedReasons,
  DELETED_ITEMS,
  isConfirmationTyped,
  KEPT_TEXT,
  rejectedRefundCodes,
  rejectedRefundWarning,
} from '@/features/profile/model/account-deletion-text';

import { testBooking } from '../../../support/fake-booking-repository';

/**
 * Textos de «Eliminar cuenta» (T8, OK-5 A y reseñas i): qué se borra y qué se conserva, por qué no se
 * puede todavía (con los códigos de las reservas), el aviso del reembolso rechazado y la palabra que
 * confirma. Puros: la hoja solo los dibuja.
 */

const blockers = (activeBookings: string[], refundsInProgress: string[]) =>
  new AccountDeletionBlockers({ deletable: false, role: UserRole.traveler, activeBookings, refundsInProgress });

describe('joinCodes (booking-format)', () => {
  test('uno, dos y tres o más, con «y» antes del último', () => {
    expect(joinCodes(['DIV-A'])).toBe('DIV-A');
    expect(joinCodes(['DIV-A', 'DIV-B'])).toBe('DIV-A y DIV-B');
    expect(joinCodes(['DIV-A', 'DIV-B', 'DIV-C'])).toBe('DIV-A, DIV-B y DIV-C');
  });
});

describe('qué se borra y qué se conserva', () => {
  test('se borra: la cuenta, los datos del perfil, la foto y las autorizaciones', () => {
    expect(DELETED_ITEMS).toEqual([
      'Tu cuenta: tu correo y tu contraseña',
      'Tu nombre, teléfono, fecha de nacimiento y documento',
      'Tu foto de perfil',
      'Tus autorizaciones de tratamiento de datos',
    ]);
  });

  test('se conserva: el texto del plan (OK-5), con el motivo contable y las reseñas como «Viajero»', () => {
    expect(KEPT_TEXT).toBe(
      'Tus reservas y pagos, sin tu nombre ni tus datos de contacto, porque la ley nos obliga a guardar los ' +
        'registros contables. Tus reseñas siguen publicadas como “Viajero”.',
    );
  });

  test('el aviso del login al terminar', () => {
    expect(ACCOUNT_DELETED_NOTICE).toBe('Eliminamos tu cuenta y tus datos personales.');
  });
});

describe('blockedReasons: por qué no se puede todavía', () => {
  test('una reserva activa: cancélala o espera a que pase', () => {
    expect(blockedReasons(blockers(['DIV-FUT01'], []))).toEqual([
      'Tu reserva DIV-FUT01 sigue activa (no ha salido o está pendiente de pago). Cancélala o espera a que pase (Mis reservas).',
    ]);
  });

  test('varias reservas activas: cancélalas o espera a que pasen', () => {
    expect(blockedReasons(blockers(['DIV-FUT01', 'DIV-FUT02'], []))).toEqual([
      'Tus reservas DIV-FUT01 y DIV-FUT02 siguen activas (no han salido o están pendientes de pago). Cancélalas o espera a que pasen (Mis reservas).',
    ]);
  });

  test('reembolsos en curso: espera a que termine(n)', () => {
    expect(blockedReasons(blockers([], ['DIV-CAN01']))).toEqual([
      'El reembolso de tu reserva DIV-CAN01 está en curso. Espera a que termine.',
    ]);
    expect(blockedReasons(blockers([], ['DIV-CAN01', 'DIV-CAN02', 'DIV-CAN03']))).toEqual([
      'Los reembolsos de tus reservas DIV-CAN01, DIV-CAN02 y DIV-CAN03 están en curso. Espera a que terminen.',
    ]);
  });

  test('las dos cosas: primero las reservas, después los reembolsos', () => {
    expect(blockedReasons(blockers(['DIV-FUT01'], ['DIV-CAN01']))).toHaveLength(2);
    expect(blockedReasons(blockers(['DIV-FUT01'], ['DIV-CAN01']))[0]).toMatch(/^Tu reserva DIV-FUT01/);
  });

  test('listas vacías (una regla nueva del servidor, L8): un texto genérico', () => {
    expect(blockedReasons(blockers([], []))).toEqual([
      'Tu cuenta tiene algo pendiente que no deja eliminarla todavía. Inténtalo más tarde.',
    ]);
  });
});

describe('reembolsos rechazados (no bloquean, pero se avisa antes de confirmar)', () => {
  const refund = (status: RefundStatus, createdAt: string, id = createdAt) =>
    new Refund({ id, bookingId: 'b', amount: 100, percentage: 100, status, reason: '', createdAt: new Date(createdAt) });
  const withRefunds = (code: string, refunds: Refund[]) => new Booking({ ...testBooking({ code }), refunds });

  test('los códigos de las reservas cuyo reembolso más reciente está rechazado, como lo muestra T5', () => {
    const bookings = [
      withRefunds('DIV-RECH1', [refund(RefundStatus.rejected, '2026-11-20T10:00:00Z')]),
      withRefunds('DIV-OK', [refund(RefundStatus.approved, '2026-11-20T10:00:00Z')]),
      withRefunds('DIV-PEND', [refund(RefundStatus.pending, '2026-11-20T10:00:00Z')]),
      // Rechazado y después resuelto con otro reembolso: ya no se avisa.
      withRefunds('DIV-RESUELTO', [
        refund(RefundStatus.rejected, '2026-11-18T10:00:00Z', 'r1'),
        refund(RefundStatus.approved, '2026-11-19T10:00:00Z', 'r2'),
      ]),
      testBooking({ code: 'DIV-SIN' }),
      withRefunds('DIV-RECH2', [refund(RefundStatus.rejected, '2026-11-21T10:00:00Z')]),
    ];
    expect(rejectedRefundCodes(bookings)).toEqual(['DIV-RECH1', 'DIV-RECH2']);
    expect(rejectedRefundCodes([])).toEqual([]);
  });

  test('con WhatsApp: «escríbenos antes por WhatsApp»', () => {
    expect(rejectedRefundWarning(['DIV-RECH1'], { hasHelp: true })).toBe(
      'Tienes un reembolso que Wompi rechazó (DIV-RECH1). Si eliminas tu cuenta, perderemos tu contacto para ' +
        'devolverte ese dinero: escríbenos antes por WhatsApp.',
    );
    expect(rejectedRefundWarning(['DIV-RECH1', 'DIV-RECH2'], { hasHelp: true })).toBe(
      'Tienes reembolsos que Wompi rechazó (DIV-RECH1 y DIV-RECH2). Si eliminas tu cuenta, perderemos tu contacto ' +
        'para devolverte ese dinero: escríbenos antes por WhatsApp.',
    );
  });

  test('sin número (OK-2 pendiente) no nombra un WhatsApp que no aparece', () => {
    expect(rejectedRefundWarning(['DIV-RECH1'], { hasHelp: false })).toBe(
      'Tienes un reembolso que Wompi rechazó (DIV-RECH1). Si eliminas tu cuenta, perderemos tu contacto para ' +
        'devolverte ese dinero: contacta a soporte antes de eliminarla.',
    );
  });
});

describe('la palabra que confirma', () => {
  test.each(['ELIMINAR', 'eliminar', '  Eliminar ', 'ELIMINAR\n'])('«%s» confirma', (text) => {
    expect(isConfirmationTyped(text)).toBe(true);
  });

  test.each(['', 'ELIMINA', 'ELIMINAR CUENTA', 'BORRAR', 'ELIMÍNAR'])('«%s» no confirma', (text) => {
    expect(isConfirmationTyped(text)).toBe(false);
  });
});
