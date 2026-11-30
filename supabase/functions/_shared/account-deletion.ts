// Eliminación de la cuenta del viajero (cuenta-eliminar, D-g, OK-5 A y reseñas i). El orden importa:
//   1. Revisar los bloqueos (bloqueos_eliminacion_cuenta, 0022): si no se puede, 403 o 409 sin tocar nada.
//   2. Borrar TODAS las fotos de `profile-photos/<uid>/`. Van antes que el usuario: con el usuario borrado su JWT deja
//      de servir y nadie podría reintentar, y las fotos quedarían huérfanas. Si Storage falla, 500 y no se sigue.
//   3. Borrar el usuario de Auth (definitivo). Si falla, ya no hay fotos y reintentar termina el trabajo. Si falló
//      porque entre 1 y 3 apareció un bloqueo (carrera), la guardia de profiles revirtió el borrado: se vuelve a revisar
//      y se responde 409 como en el paso 1.
// Sin Deno ni red: los pasos se inyectan, así la prueba de Node provoca los fallos y la carrera
// (`node --test supabase/functions/_tests/account_deletion.test.ts`).
import { ApiError } from "./http.ts";
import type { AuthUserDeletion } from "./admin.ts";

/** Lo que devuelve bloqueos_eliminacion_cuenta (0022), con sus claves (contrato con la base). */
export interface AccountBlockers {
  eliminable: boolean;
  rol: string;
  reservas_activas: string[];
  reembolsos_en_curso: string[];
}

export interface AccountDeletionSteps {
  blockers(): Promise<AccountBlockers>;
  listPhotos(): Promise<string[]>;
  removePhotos(paths: string[]): Promise<void>;
  deleteUser(): Promise<AuthUserDeletion>;
}

/** 403 si no es una cuenta de viajero; 409 con los códigos si tiene algo en curso. `eliminable` decide. */
function assertDeletable(blockers: AccountBlockers): void {
  if (blockers.rol !== "viajero") throw new ApiError(403, "CUENTA_NO_ELIMINABLE");
  if (!blockers.eliminable) {
    throw new ApiError(409, "CUENTA_CON_PENDIENTES", {
      reservas_activas: blockers.reservas_activas ?? [],
      reembolsos_en_curso: blockers.reembolsos_en_curso ?? [],
    });
  }
}

// Nunca se registra el error completo: podría arrastrar cabeceras con llaves.
const errorName = (e: unknown) => (e instanceof ApiError ? e.code : e instanceof Error ? e.name : typeof e);

/** Elimina la cuenta o lanza ApiError. Volver a llamar tras un 500 es seguro y termina lo que faltó. */
export async function deleteAccount(steps: AccountDeletionSteps): Promise<void> {
  assertDeletable(await steps.blockers());

  try {
    const photos = await steps.listPhotos();
    if (photos.length > 0) await steps.removePhotos(photos);
  } catch (e) {
    console.error(`cuenta-eliminar: no se pudieron borrar las fotos (${errorName(e)}); el usuario no se tocó`);
    throw new ApiError(500, "ERROR_INTERNO");
  }

  let deletion: AuthUserDeletion;
  try {
    deletion = await steps.deleteUser();
  } catch (e) {
    console.error(`cuenta-eliminar: la API de Auth no respondió (${errorName(e)})`);
    deletion = "failed";
  }
  // not_found: otra llamada simultánea (doble toque) ya la borró. El objetivo está cumplido.
  if (deletion !== "failed") return;

  // Si el fallo fue la guardia (un bloqueo nuevo), la revisión lo explica: 409. Si no, 500 reintentable.
  assertDeletable(await steps.blockers());
  throw new ApiError(500, "ERROR_INTERNO");
}
