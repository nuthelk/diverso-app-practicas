// cuenta-eliminar — el viajero elimina su cuenta desde la app (Perfil › Eliminar cuenta; Ley 1581 y tiendas; D-g,
// OK-5 A y reseñas i). La cuenta es SIEMPRE la del JWT: el cuerpo no se lee (un id ajeno se ignora).
//   1. bloqueos_eliminacion_cuenta (0022, service_role): agencia o admin → 403; una confirmada que no ha salido, una
//      pendiente de pago vigente o un reembolso en curso → 409 con los códigos. Nada se toca.
//   2. Borra TODO profile-photos/<uid>/ por la API de Storage (el avatar y las fotos viejas). Si falla, 500 y nada más.
//   3. Borra el usuario por la API admin de Auth (definitivo): en esa transacción caen el perfil y los consentimientos,
//      y las reservas, pagos, reembolsos y reseñas quedan anónimos (la reseña firma «Viajero»). Si la guardia de
//      profiles lo impide (un bloqueo que apareció entre 1 y 3), 409; cualquier otro fallo, 500 reintentable.
// No pasa por la guardia de solo modo prueba: no toca pagos ni llama a Wompi (D-g).
//
// POST {} → 200 { eliminada: true }
// Errores: 401 NO_AUTENTICADO, 403 CUENTA_NO_ELIMINABLE, 404 CUENTA_NO_EXISTE,
//   409 CUENTA_CON_PENDIENTES { reservas_activas: [codigo], reembolsos_en_curso: [codigo] }, 405 METODO_NO_PERMITIDO,
//   500 ERROR_INTERNO (reintentable: lo que ya se borró no se vuelve a pedir).
import { exigirPost, json, manejar } from "../_shared/http.ts";
import { supabaseContext } from "../_shared/runtime.ts";
import { rpc, usuarioDesdeJwt } from "../_shared/db.ts";
import { deleteAuthUser, listUserPhotos, removePhotos } from "../_shared/admin.ts";
import { deleteAccount } from "../_shared/account-deletion.ts";

Deno.serve(manejar(async (req) => {
  exigirPost(req);
  const { env } = supabaseContext();
  const caller = await usuarioDesdeJwt(env, req);

  await deleteAccount({
    blockers: () => rpc(env, "bloqueos_eliminacion_cuenta", { p_user_id: caller.id }),
    listPhotos: () => listUserPhotos(env, caller.id),
    removePhotos: (paths) => removePhotos(env, paths),
    deleteUser: () => deleteAuthUser(env, caller.id),
  });

  return json(200, { eliminada: true });
}));
