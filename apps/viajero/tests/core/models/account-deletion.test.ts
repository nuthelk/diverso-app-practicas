import { AccountDeletionBlockers, UserRole } from '@/core';

/**
 * Bloqueos para eliminar la cuenta (T8): la respuesta de `bloqueos_eliminacion_cuenta` (0022, L7) y el
 * cuerpo del 409 `CUENTA_CON_PENDIENTES` de `cuenta-eliminar` (L8). Aquí vive el mapeo fila ↔ modelo.
 */
describe('AccountDeletionBlockers.fromMap (la RPC)', () => {
  test('viajero sin pendientes: se puede eliminar', () => {
    const b = AccountDeletionBlockers.fromMap({ eliminable: true, rol: 'viajero', reservas_activas: [], reembolsos_en_curso: [] });
    expect(b).toMatchObject({ deletable: true, role: UserRole.traveler, activeBookings: [], refundsInProgress: [] });
    expect(b.isTraveler).toBe(true);
  });

  test('viajero con reservas activas y reembolsos en curso: los códigos en el orden del servidor', () => {
    const b = AccountDeletionBlockers.fromMap({
      eliminable: false,
      rol: 'viajero',
      reservas_activas: ['DIV-FUT02', 'DIV-FUT01'],
      reembolsos_en_curso: ['DIV-CAN01'],
    });
    expect(b.deletable).toBe(false);
    expect(b.activeBookings).toEqual(['DIV-FUT02', 'DIV-FUT01']);
    expect(b.refundsInProgress).toEqual(['DIV-CAN01']);
  });

  test.each([
    ['agencia', UserRole.agency],
    ['admin', UserRole.admin],
  ])('rol %s: no es viajero', (rol, role) => {
    const b = AccountDeletionBlockers.fromMap({ eliminable: false, rol, reservas_activas: [], reembolsos_en_curso: [] });
    expect(b.role).toBe(role);
    expect(b.isTraveler).toBe(false);
  });

  test('lo que falta: no se puede eliminar, rol desconocido y listas vacías', () => {
    const b = AccountDeletionBlockers.fromMap({ rol: 'operador' });
    expect(b).toMatchObject({ deletable: false, role: null, activeBookings: [], refundsInProgress: [] });
    expect(b.isTraveler).toBe(false);
  });
});

describe('AccountDeletionBlockers.fromConflict (el 409 de cuenta-eliminar)', () => {
  test('un viajero con pendientes: las dos listas del cuerpo', () => {
    const b = AccountDeletionBlockers.fromConflict({
      error: 'CUENTA_CON_PENDIENTES',
      mensaje: 'x',
      reservas_activas: ['DIV-FUT01'],
      reembolsos_en_curso: ['DIV-CAN01', 'DIV-CAN02'],
    });
    expect(b).toMatchObject({
      deletable: false,
      role: UserRole.traveler,
      activeBookings: ['DIV-FUT01'],
      refundsInProgress: ['DIV-CAN01', 'DIV-CAN02'],
    });
  });

  test('sin listas (el servidor sumó una regla, L8) o sin cuerpo: listas vacías', () => {
    expect(AccountDeletionBlockers.fromConflict({ error: 'CUENTA_CON_PENDIENTES' })).toMatchObject({
      deletable: false,
      activeBookings: [],
      refundsInProgress: [],
    });
    expect(AccountDeletionBlockers.fromConflict(null).activeBookings).toEqual([]);
  });
});
