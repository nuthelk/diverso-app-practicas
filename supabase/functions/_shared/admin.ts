// Storage y Auth con la service_role, para cuenta-eliminar (D-g). Solo `fetch`: corre en Deno y con `node --test`.
//  * Las fotos del perfil viven en `profile-photos/<uid>/`: el avatar único de 0020 y las fotos viejas de 0019 cuyo
//    borrado falló. Borrar el usuario NO las borra (storage.objects no tiene FK a auth.users), un DELETE SQL no sirve
//    (`storage.protect_delete()`) y borrar la fila no borra el archivo: se listan y se borran por la API de Storage.
//  * El usuario se borra por la API admin de Auth (borrado definitivo). En la misma transacción de GoTrue caen el
//    perfil y los consentimientos, y las reservas y reseñas quedan anónimas (0022).
import { ApiError } from "./http.ts";
import type { EntornoSupabase } from "./db.ts";

export const PROFILE_PHOTOS_BUCKET = "profile-photos";

const LIST_PAGE_SIZE = 100;
// 50 páginas = 5.000 objetos por carpeta, muy por encima de lo posible (un avatar y alguna foto vieja). Más que eso
// es una API que ignora `offset`: mejor un 500 reintentable que un bucle sin fin.
const LIST_MAX_PAGES = 50;
const REMOVE_BATCH_SIZE = 100; // la API de Storage acepta hasta 1.000 rutas por pedido
const TIMEOUT_MS = 15_000;

function serviceHeaders(env: EntornoSupabase): Record<string, string> {
  return { apikey: env.serviceKey, Authorization: `Bearer ${env.serviceKey}`, "Content-Type": "application/json" };
}

interface StorageEntry {
  name: string;
  id: string | null; // Storage lista las subcarpetas como entradas sin id
}

async function listPage(env: EntornoSupabase, folder: string, offset: number): Promise<StorageEntry[]> {
  const r = await fetch(`${env.url}/storage/v1/object/list/${PROFILE_PHOTOS_BUCKET}`, {
    method: "POST",
    headers: serviceHeaders(env),
    body: JSON.stringify({ prefix: folder, limit: LIST_PAGE_SIZE, offset, sortBy: { column: "name", order: "asc" } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const page = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(page)) {
    console.error(`storage list falló: HTTP ${r.status}`);
    throw new ApiError(500, "ERROR_INTERNO");
  }
  return page;
}

async function listFolder(env: EntornoSupabase, folder: string): Promise<string[]> {
  const paths: string[] = [];
  for (let page = 0; page < LIST_MAX_PAGES; page++) {
    const entries = await listPage(env, folder, page * LIST_PAGE_SIZE);
    for (const entry of entries) {
      const path = `${folder}/${entry.name}`;
      if (entry.id == null) paths.push(...await listFolder(env, path));
      else paths.push(path);
    }
    if (entries.length < LIST_PAGE_SIZE) return paths;
  }
  console.error(`storage list: más de ${LIST_MAX_PAGES} páginas en una carpeta`);
  throw new ApiError(500, "ERROR_INTERNO");
}

/** Todas las rutas de `profile-photos/<userId>/`, paginando y con las subcarpetas. Si Storage falla, 500. */
export function listUserPhotos(env: EntornoSupabase, userId: string): Promise<string[]> {
  return listFolder(env, userId);
}

/** Borra esas rutas de `profile-photos` (en lotes). Si Storage falla, 500. Una ruta que ya no existe no es error. */
export async function removePhotos(env: EntornoSupabase, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
    const r = await fetch(`${env.url}/storage/v1/object/${PROFILE_PHOTOS_BUCKET}`, {
      method: "DELETE",
      headers: serviceHeaders(env),
      body: JSON.stringify({ prefixes: paths.slice(i, i + REMOVE_BATCH_SIZE) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await r.text();
    if (!r.ok) {
      console.error(`storage remove falló: HTTP ${r.status}`);
      throw new ApiError(500, "ERROR_INTERNO");
    }
  }
}

/** `deleted`; `not_found` si GoTrue ya no lo conoce (otra llamada lo borró); `failed` ante cualquier otra respuesta. */
export type AuthUserDeletion = "deleted" | "not_found" | "failed";

/**
 * Borrado DEFINITIVO del usuario de Auth (DELETE /auth/v1/admin/users/<id>, sin `should_soft_delete`: el suave deja
 * auth.users y el perfil). Si la guardia de profiles (0022) lo impide, GoTrue revierte todo y responde 500; su cuerpo
 * cambia entre versiones, así que no se interpreta: quien llama vuelve a revisar los bloqueos.
 */
export async function deleteAuthUser(env: EntornoSupabase, userId: string): Promise<AuthUserDeletion> {
  const r = await fetch(`${env.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    headers: serviceHeaders(env),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await r.json().catch(() => ({}));
  if (r.ok) return "deleted";
  // Solo el 404 de GoTrue cuenta como «ya no existe»; un 404 del gateway (ruta mal configurada) es un fallo.
  if (r.status === 404 && body?.error_code === "user_not_found") return "not_found";
  const detail = String(body?.msg ?? body?.message ?? "").slice(0, 120);
  console.error(`auth admin delete falló: HTTP ${r.status} ${detail}`);
  return "failed";
}
