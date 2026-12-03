-- =====================================================================
-- Diverso App — 0025: editar una reseña sin moverla ni dejar el promedio viejo
-- =====================================================================
-- Dos fallas de 0001 que aparecen en cuanto alguien edita una reseña (la política reviews_update_own lo permite
-- desde 0001, aunque hoy ninguna app lo ofrece). Las dos se reprodujeron en local antes de esta migración, como un
-- viajero autenticado (santiago@demo.com) sobre su propia reseña del seed:
--
--   1. reviews_refresh_rating solo corría `after insert or delete`: cambiar `calificacion` dejaba
--      `plans.rating_promedio` viejo. Evidencia: tras editar la calificación (5 → 1), el plan seguía en 4.40 con 5
--      reseñas cuando el promedio real era 4.25. Ahora el disparador también corre `after update of calificacion`
--      (misma función refresh_plan_rating, que recalcula promedio y conteo del plan de la fila). Solo esa columna: el
--      comentario, o el viajero_id que 0022 pone en null al eliminar una cuenta, no tocan el promedio.
--   2. reviews_update_own (`using (viajero_id = auth.uid())`, sin WITH CHECK propio: hereda el mismo) y los permisos
--      de tabla que Supabase concede por defecto dejaban a authenticated actualizar CUALQUIER columna de su reseña.
--      Evidencia: `update reviews set plan_id = <otro plan>` y `set booking_id = <reserva completada de
--      viajero@demo.com>` afectaron 1 fila cada uno: la reseña se mudó a un plan que el autor nunca viajó (inflando
--      o hundiendo su promedio, que además quedaba sin recalcular) y ocupó la reserva de otra viajera, que ya no podía
--      reseñar su propio viaje (booking_id es único). Se corrige con permisos de columna: por la API, authenticated
--      solo actualiza `calificacion` y `comentario`; plan_id, booking_id, viajero_id, id y created_at no se tocan
--      («permission denied», antes del RLS). anon pierde el UPDATE (ya no tenía política, ahora tampoco permiso).
--      La política no cambia: otro viajero sigue sin poder editar una reseña ajena (RLS: 0 filas).
--
-- Revisado y sin cambios: fill_review_from_booking (0001, before insert, security definer) ya PISA plan_id y
-- viajero_id con los de la reserva (`new.plan_id := v_plan; new.viajero_id := v_viajero`), así que un cliente que
-- inserta un plan_id o un viajero_id ajenos no logra nada; y reviews_insert_verified exige que la reserva sea suya,
-- confirmada o completada y ya viajada. El insert sigue con permiso de tabla (la app manda booking_id, calificacion y
-- comentario).
--
-- postgres y service_role (seed, dashboard, soporte) conservan todos los permisos sobre reviews.
-- Nadie en apps/ actualiza reseñas hoy (solo insertan, leen y borran): restringir el UPDATE no rompe ningún cliente.
--
-- Segura sobre una BD con 0001–0024: recrea un disparador y cambia permisos; no toca datos. Los promedios que
-- hubieran quedado viejos por ediciones anteriores no se recalculan aquí (en la nube ninguna app edita reseñas).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. El promedio del plan también se recalcula al editar la calificación
-- ---------------------------------------------------------------------
drop trigger if exists reviews_refresh_rating on public.reviews;
create trigger reviews_refresh_rating
  after insert or delete or update of calificacion on public.reviews
  for each row execute function public.refresh_plan_rating();

-- ---------------------------------------------------------------------
-- 2. Por la API solo se edita la calificación y el comentario
-- ---------------------------------------------------------------------
revoke update on public.reviews from anon, authenticated;
grant update (calificacion, comentario) on public.reviews to authenticated;
