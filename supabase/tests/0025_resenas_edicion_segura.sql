-- Pruebas de la migración 0025 (editar una reseña sin moverla ni dejar el promedio viejo):
--   * reviews_refresh_rating también corre after update of calificacion: editar la calificación recalcula
--     plans.rating_promedio y reviews_count (antes solo insert y delete; el promedio quedaba viejo).
--   * Por la API, authenticated solo actualiza calificacion y comentario de reviews (permisos de columna). Antes podía
--     mover su reseña a otro plan (plan_id) o a la reserva de otra persona (booking_id). anon: ningún UPDATE.
--   * reviews_update_own sigue igual: nadie edita la reseña de otro (RLS: 0 filas).
--   * fill_review_from_booking (0001) no cambia: al insertar ya pisa plan_id y viajero_id con los de la reserva.
-- Fixtures propios (planes, fechas viajadas, reservas y reseñas creados aquí). Uso (sobre la BD local ya migrada;
-- NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0025_resenas_edicion_segura.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

-- Sesión de la API como el usuario de ese correo ('' = un JWT sin sub).
create or replace function pg_temp.act_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
select set_config('test.uid_' || md5(e), (select id::text from auth.users where email = e), false)
  from unnest(array['ecoandes@demo.com', 'santiago@demo.com', 'camila@demo.com']) e;
create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$
  select current_setting('test.uid_' || md5(p_email))::uuid $$;
create or replace function pg_temp.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FALLA: %', p_msg; end if;
  raise notice 'OK  %', p_msg;
end $$;
create or replace function pg_temp.fails_with(p_sql text, p_err text, p_msg text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm like '%' || p_err || '%' then raise notice 'OK  % (%)', p_msg, sqlerrm; return; end if;
    raise exception 'FALLA: % — error inesperado: %', p_msg, sqlerrm;
  end;
  raise exception 'FALLA: % — no lanzó %', p_msg, p_err;
end $$;
-- Filas que afectó una sentencia (RLS oculta las ajenas: 0 filas, sin error).
create or replace function pg_temp.affected(p_sql text) returns int language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

create or replace function pg_temp.v(p_key text) returns uuid language sql as $$
  select current_setting('test.' || p_key)::uuid $$;

-- Plan publicado de ecoandes (agencia habilitada: los viajeros leen su promedio) con una fecha ya viajada. Guarda el
-- plan en test.<p_key> y la fecha en test.pd_<p_key>.
create or replace function pg_temp.mk_plan(p_key text) returns uuid language plpgsql as $$
declare v_plan uuid; v_pd uuid;
begin
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado)
  values ((select id from agencies where owner_user_id = pg_temp.uid('ecoandes@demo.com')), 'TEST Edición ' || p_key,
          'Jardín', 'naturaleza', 100000, 'publicado')
  returning id into v_plan;
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (v_plan, current_date - 5, 20, 20) returning id into v_pd;
  perform set_config('test.' || p_key, v_plan::text, false);
  perform set_config('test.pd_' || p_key, v_pd::text, false);
  return v_plan;
end $$;

-- Reserva completada de p_traveler en la fecha del plan p_plan. Guarda la reserva en test.<p_key>.
create or replace function pg_temp.mk_booking(p_key text, p_plan text, p_traveler text) returns uuid
language plpgsql as $$
declare v_b uuid;
begin
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado)
  values ('T25-' || upper(substr(md5(random()::text), 1, 8)), pg_temp.v('pd_' || p_plan), pg_temp.uid(p_traveler), 1,
          100000, 'completada')
  returning id into v_b;
  perform set_config('test.' || p_key, v_b::text, false);
  return v_b;
end $$;

-- Reseña de la reserva p_booking. Guarda la reseña en test.<p_key>.
create or replace function pg_temp.mk_review(p_key text, p_booking text, p_rating int, p_comment text) returns uuid
language plpgsql as $$
declare v_r uuid;
begin
  insert into reviews (booking_id, calificacion, comentario) values (pg_temp.v(p_booking), p_rating, p_comment)
  returning id into v_r;
  perform set_config('test.' || p_key, v_r::text, false);
  return v_r;
end $$;

-- Promedio y conteo guardados en el plan, como 'promedio/conteo'.
create or replace function pg_temp.rating(p_plan text) returns text language sql as $$
  select rating_promedio || '/' || reviews_count from plans where id = pg_temp.v(p_plan) $$;
-- La reseña como texto (para comprobar que un rechazo no la cambió).
create or replace function pg_temp.review(p_key text) returns text language sql as $$
  select r::text from reviews r where id = pg_temp.v(p_key) $$;

-- 0. Disparador y permisos -----------------------------------------------------------------------------------------
select pg_temp.ok((select count(*) = 1 from pg_trigger t
                    where t.tgrelid = 'public.reviews'::regclass and not t.tgisinternal
                      and t.tgfoid = 'public.refresh_plan_rating()'::regprocedure)
                  and exists (select 1 from pg_trigger t
                               where t.tgrelid = 'public.reviews'::regclass and t.tgname = 'reviews_refresh_rating'
                                 and t.tgfoid = 'public.refresh_plan_rating()'::regprocedure
                                 and t.tgtype & 1 = 1    -- por fila
                                 and t.tgtype & 2 = 0    -- after
                                 and t.tgtype & 4 = 4    -- insert
                                 and t.tgtype & 8 = 8    -- delete
                                 and t.tgtype & 16 = 16  -- update
                                 -- update OF calificacion y de ninguna otra columna (int2vector: se compara como texto)
                                 and array_to_string(t.tgattr::int2[], ',')
                                     = (select attnum::text from pg_attribute
                                         where attrelid = 'public.reviews'::regclass and attname = 'calificacion')),
                  'reviews_refresh_rating: after insert or delete or update of calificacion, por fila (uno solo)');
select pg_temp.ok(has_column_privilege('authenticated', 'public.reviews', 'calificacion', 'UPDATE')
                  and has_column_privilege('authenticated', 'public.reviews', 'comentario', 'UPDATE'),
                  'authenticated actualiza calificacion y comentario');
select pg_temp.ok(not has_table_privilege('authenticated', 'public.reviews', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.reviews', 'id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.reviews', 'booking_id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.reviews', 'plan_id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.reviews', 'viajero_id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.reviews', 'created_at', 'UPDATE'),
                  'authenticated no actualiza id, booking_id, plan_id, viajero_id ni created_at');
select pg_temp.ok(not has_any_column_privilege('anon', 'public.reviews', 'UPDATE'),
                  'anon no actualiza ninguna columna de reviews');
select pg_temp.ok(has_table_privilege('authenticated', 'public.reviews', 'SELECT, INSERT, DELETE')
                  and has_table_privilege('service_role', 'public.reviews', 'SELECT, INSERT, UPDATE, DELETE'),
                  'PRESERVE: authenticated sigue leyendo, creando y borrando; service_role (soporte) conserva todo');
select pg_temp.ok((select string_agg(policyname || ':' || cmd, ' ' order by policyname)
                     from pg_policies where schemaname = 'public' and tablename = 'reviews')
                  = 'reviews_delete_own:DELETE reviews_insert_verified:INSERT reviews_select_all:SELECT '
                    'reviews_update_own:UPDATE',
                  'PRESERVE: las políticas de reviews no cambian');
select pg_temp.ok((select p.prosecdef from pg_proc p where p.oid = 'public.fill_review_from_booking()'::regprocedure)
                  and exists (select 1 from pg_trigger t
                               where t.tgrelid = 'public.reviews'::regclass and not t.tgisinternal
                                 and t.tgfoid = 'public.fill_review_from_booking()'::regprocedure
                                 and t.tgtype & 2 = 2 and t.tgtype & 4 = 4 and t.tgtype & 16 = 0),
                  'PRESERVE: fill_review_from_booking sigue siendo un disparador before insert (security definer)');

-- 1. Fixtures: P1 con reseñas de santiago (5) y camila (3); P2 con una de camila (4) -------------------------------
select pg_temp.mk_plan('p1');
select pg_temp.mk_plan('p2');
select pg_temp.mk_booking('b_s1', 'p1', 'santiago@demo.com');
select pg_temp.mk_booking('b_s_spare', 'p1', 'santiago@demo.com');   -- sin reseña: para el insert del punto 5
select pg_temp.mk_booking('b_c1', 'p1', 'camila@demo.com');
select pg_temp.mk_booking('b_c2', 'p2', 'camila@demo.com');
select pg_temp.mk_booking('b_c_spare', 'p2', 'camila@demo.com');     -- reserva ajena sin reseña (para santiago)
select pg_temp.mk_review('r_s', 'b_s1', 5, 'Bien');
select pg_temp.mk_review('r_c', 'b_c1', 3, 'Normal');
select pg_temp.mk_review('r_c2', 'b_c2', 4, 'Bonito');
select pg_temp.ok(pg_temp.rating('p1') = '4.00/2' and pg_temp.rating('p2') = '4.00/1',
                  'fixtures: P1 4.00 con 2 reseñas; P2 4.00 con 1');

-- 2. El autor edita la calificación: el promedio del plan se recalcula -----------------------------------------------
-- La sentencia va en su propia línea y se comprueba después: en un `a and b` Postgres no garantiza qué lado evalúa
-- primero, así que una lectura junto a la escritura podría ver la fila de antes.
do $$
declare n int;
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  n := pg_temp.affected(format('update reviews set calificacion = 1 where id = %L', pg_temp.v('r_s')));
  perform pg_temp.ok(n = 1, 'el autor cambia la calificación de su reseña');
  perform pg_temp.ok(pg_temp.rating('p1') = '2.00/2',
                     'el promedio del plan se recalcula al editar (antes quedaba en 4.00) y el conteo sigue en 2');
  n := pg_temp.affected(format($q$update reviews set comentario = 'Cambié de opinión' where id = %L$q$, pg_temp.v('r_s')));
  perform pg_temp.ok(n = 1 and (select comentario from reviews where id = pg_temp.v('r_s')) = 'Cambié de opinión'
                     and pg_temp.rating('p1') = '2.00/2',
                     'el autor cambia el comentario; el promedio no cambia');
  n := pg_temp.affected(format($q$update reviews set calificacion = 2, comentario = 'Regular' where id = %L$q$,
                               pg_temp.v('r_s')));
  perform pg_temp.ok(n = 1 and pg_temp.rating('p1') = '2.50/2',
                     'calificación y comentario juntos: el promedio pasa a 2.50');
  perform pg_temp.fails_with(format('update reviews set calificacion = 6 where id = %L', pg_temp.v('r_s')),
                             'reviews_calificacion_check', 'una calificación fuera de 1–5 la frena el check');
  reset role;
  perform pg_temp.ok(pg_temp.rating('p2') = '4.00/1', 'el otro plan no se toca');
  perform pg_temp.ok((select rating_promedio = round(avg(r.calificacion)::numeric, 2) and reviews_count = count(r.*)
                        from plans p join reviews r on r.plan_id = p.id
                       where p.id = pg_temp.v('p1') group by p.id, p.rating_promedio, p.reviews_count),
                     'lo guardado en el plan coincide con las reseñas reales');
end $$;

-- 3. El autor no mueve su reseña: plan_id, booking_id, viajero_id, id y created_at no se actualizan ----------------
do $$
declare v_before text := pg_temp.review('r_s');
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format('update reviews set plan_id = %L where id = %L', pg_temp.v('p2'), pg_temp.v('r_s')),
                             'permission denied', 'no mueve su reseña a otro plan (plan_id)');
  perform pg_temp.fails_with(format('update reviews set booking_id = %L where id = %L', pg_temp.v('b_s_spare'),
                                    pg_temp.v('r_s')),
                             'permission denied', 'no la pasa a otra reserva suya (booking_id)');
  perform pg_temp.fails_with(format('update reviews set booking_id = %L where id = %L', pg_temp.v('b_c_spare'),
                                    pg_temp.v('r_s')),
                             'permission denied', 'ni a la reserva de otra persona');
  perform pg_temp.fails_with(format('update reviews set viajero_id = %L where id = %L', pg_temp.uid('camila@demo.com'),
                                    pg_temp.v('r_s')),
                             'permission denied', 'no cambia el autor (viajero_id)');
  perform pg_temp.fails_with(format('update reviews set viajero_id = null where id = %L', pg_temp.v('r_s')),
                             'permission denied', 'ni la deja anónima');
  perform pg_temp.fails_with(format('update reviews set id = gen_random_uuid() where id = %L', pg_temp.v('r_s')),
                             'permission denied', 'no cambia el id');
  perform pg_temp.fails_with(format($q$update reviews set created_at = now() - interval '1 year' where id = %L$q$,
                                    pg_temp.v('r_s')),
                             'permission denied', 'no cambia created_at');
  perform pg_temp.fails_with(format('update reviews set calificacion = 5, plan_id = %L where id = %L', pg_temp.v('p2'),
                                    pg_temp.v('r_s')),
                             'permission denied', 'una columna prohibida rechaza toda la sentencia, también la calificación');
  reset role;
  perform pg_temp.ok(pg_temp.review('r_s') = v_before, 'los rechazos no cambian la reseña');
  perform pg_temp.ok(pg_temp.rating('p1') = '2.50/2' and pg_temp.rating('p2') = '4.00/1', 'ni los promedios');
end $$;

-- 4. Otro viajero no edita la reseña ajena; sí la suya ----------------------------------------------------------------
do $$
declare v_before text := pg_temp.review('r_s');
begin
  perform pg_temp.act_as('camila@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format('update reviews set calificacion = 5 where id = %L', pg_temp.v('r_s'))) = 0,
                     'otro viajero no cambia la calificación ajena (RLS: 0 filas)');
  perform pg_temp.ok(pg_temp.affected(format($q$update reviews set comentario = 'Ajeno' where id = %L$q$,
                                             pg_temp.v('r_s'))) = 0,
                     'ni el comentario');
  perform pg_temp.fails_with(format('update reviews set plan_id = %L where id = %L', pg_temp.v('p2'), pg_temp.v('r_s')),
                             'permission denied', 'ni puede intentar mover la reseña ajena');
  perform pg_temp.ok(pg_temp.affected(format('update reviews set calificacion = 5 where id = %L', pg_temp.v('r_c'))) = 1,
                     'pero sí edita la suya');
  reset role;
  perform pg_temp.ok(pg_temp.review('r_s') = v_before, 'la reseña ajena sigue igual');
  perform pg_temp.ok(pg_temp.rating('p1') = '3.50/2', 'y su edición recalcula el promedio: (2 + 5) / 2 = 3.50');
end $$;

-- 5. Al insertar, plan y autor salen de la reserva (fill_review_from_booking), no del cliente -----------------------
do $$
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format(
                       'insert into reviews (booking_id, plan_id, viajero_id, calificacion) values (%L, %L, %L, 1)',
                       pg_temp.v('b_s_spare'), pg_temp.v('p2'), pg_temp.uid('camila@demo.com'))) = 1,
                     'el autor reseña su otra reserva mandando un plan_id y un viajero_id ajenos');
  reset role;
  perform pg_temp.ok((select plan_id = pg_temp.v('p1') and viajero_id = pg_temp.uid('santiago@demo.com')
                        from reviews where booking_id = pg_temp.v('b_s_spare')),
                     'la reseña queda en el plan de la reserva y a nombre de quien reservó (lo enviado se ignora)');
  perform pg_temp.ok(pg_temp.rating('p1') = '2.67/3' and pg_temp.rating('p2') = '4.00/1',
                     'el insert suma en P1 (2 + 5 + 1) / 3 y no toca P2');
end $$;

-- 6. PRESERVE: borrar la reseña sigue recalculando --------------------------------------------------------------------
do $$
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format('delete from reviews where booking_id = %L', pg_temp.v('b_s_spare'))) = 1,
                     'el autor borra su reseña');
  reset role;
  perform pg_temp.ok(pg_temp.rating('p1') = '3.50/2', 'y el promedio vuelve a 3.50 con 2 reseñas');
end $$;

-- 7. Anon no actualiza reseñas ----------------------------------------------------------------------------------------
set local role anon;
select pg_temp.fails_with(format($q$update reviews set comentario = 'Anónimo' where id = %L$q$, pg_temp.v('r_s')),
                          'permission denied', 'anon no actualiza reseñas');
reset role;

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0025_resenas_edicion_segura'
