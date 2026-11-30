import { enumFromDb, UserRole, valuesOf } from './enums';
import { asBoolOr, asStrings, isRow, type Row } from './row';

export interface AccountDeletionBlockersData {
  deletable: boolean;
  role: UserRole | null;
  activeBookings: readonly string[];
  refundsInProgress: readonly string[];
}

/**
 * Lo que impide eliminar la cuenta (T8, OK-5 A), con la misma regla del servidor: la RPC
 * `bloqueos_eliminacion_cuenta` (0022, L7) antes de confirmar, o el cuerpo del 409
 * `CUENTA_CON_PENDIENTES` de `cuenta-eliminar` (L8) si algo apareció mientras tanto. Decide el
 * servidor: la app solo lo explica.
 */
export class AccountDeletionBlockers {
  /** `eliminable`: viajero y sin pendientes. */
  readonly deletable: boolean;
  /** null si el servidor manda un rol que la app no conoce. */
  readonly role: UserRole | null;
  /**
   * Códigos `DIV-…` de las reservas confirmadas que no han salido y de las pendientes de pago
   * vigentes, ordenadas por salida.
   */
  readonly activeBookings: readonly string[];
  /** Códigos de las reservas con algún reembolso `pendiente`. Uno `rechazado` no bloquea. */
  readonly refundsInProgress: readonly string[];

  constructor(d: AccountDeletionBlockersData) {
    this.deletable = d.deletable;
    this.role = d.role;
    this.activeBookings = d.activeBookings;
    this.refundsInProgress = d.refundsInProgress;
  }

  /** Solo un viajero se elimina desde la app; agencias y admin, no (403 `CUENTA_NO_ELIMINABLE`). */
  get isTraveler(): boolean {
    return this.role === UserRole.traveler;
  }

  /** Respuesta de `bloqueos_eliminacion_cuenta`. Lo que falta no deja eliminar (nunca un «sí» inventado). */
  static fromMap(map: Row): AccountDeletionBlockers {
    return new AccountDeletionBlockers({
      deletable: asBoolOr(map['eliminable'], false),
      role: enumFromDb(valuesOf(UserRole), map['rol'] as string | null),
      activeBookings: asStrings(map['reservas_activas']),
      refundsInProgress: asStrings(map['reembolsos_en_curso']),
    });
  }

  /**
   * Cuerpo del 409 `CUENTA_CON_PENDIENTES`: un viajero (los otros roles reciben 403) que no se puede
   * eliminar. Las listas pueden llegar vacías si el servidor sumó una regla (L8).
   */
  static fromConflict(body: Row | null): AccountDeletionBlockers {
    const map = isRow(body) ? body : {};
    return new AccountDeletionBlockers({
      deletable: false,
      role: UserRole.traveler,
      activeBookings: asStrings(map['reservas_activas']),
      refundsInProgress: asStrings(map['reembolsos_en_curso']),
    });
  }
}

/**
 * Cómo terminó un pedido de eliminar la cuenta (`AuthRepository.deleteAccount`):
 * - `deleted`: la cuenta ya no existe (se eliminó ahora o en un pedido anterior cuya respuesta se perdió).
 * - `blocked`: el servidor no la dejó eliminar; nada se borró.
 * - `notAllowed`: no es una cuenta de viajero (agencia o admin).
 *
 * Un error del servidor o de la red se lanza (`DiversoError`): se puede reintentar.
 */
export type AccountDeletionResult =
  | { readonly outcome: 'deleted' }
  | { readonly outcome: 'blocked'; readonly blockers: AccountDeletionBlockers }
  | { readonly outcome: 'notAllowed' };
