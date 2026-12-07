-- Pruebas de la migración 0022 (cuentas eliminables: Ley 1581 y tiendas; OK-5 A y reseñas i):
--   * bookings.viajero_id y reviews.viajero_id aceptan null con FK on delete set null. Borrar el usuario de Auth
--     (cascada auth.users → profiles) anonimiza reservas y reseñas en la misma transacción; pagos, intentos,
--     reembolsos e ítems de liquidación quedan iguales; consents cae en cascada; la reseña sigue publicada y la
--     agencia la ve firmada por «Viajero» (y el promedio del plan no cambia).
--   * bloqueos_eliminacion_cuenta(p_user_id) — service_role (cuenta-eliminar, T7) o la propia sesión (app, T8):
--     { eliminable, rol, reservas_activas, reembolsos_en_curso }. No es eliminable con rol distinto de viajero,
--     una confirmada que no ha salido, una pendiente de pago vigente (30 min) o un reembolso pendiente.
--   * La guardia profiles_proteger_eliminacion (before delete en profiles) impide borrar un perfil con esas
--     reservas o reembolsos aunque se borre directo (dashboard, service_role) o en cascada desde auth.users
--     (CUENTA_CON_RESERVAS_ACTIVAS, CUENTA_CON_REEMBOLSOS_EN_CURSO), sin dejar rastro.
--   * cancelar_reserva, crear_intento_pago y vista_previa_cancelacion: una reserva sin viajero, o un viajero nulo,
--     nunca pasa como dueño (NO_ES_DUENO).
--   * Agencias y admin: no se eliminan desde la app (eliminable = false); el borrado manual del admin no cambia.
--   * PRESERVE: el dueño sigue cancelando y pagando sus reservas; otro usuario sigue recibiendo NO_ES_DUENO.
-- Fixtures propios (usuarios desechables en auth.users, planes, fechas, reservas, pagos, reembolsos, reseñas y fotos
-- creados aquí). Uso (sobre la BD local ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0022_cuenta_eliminable.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.como(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
-- La sesión de un id (sirve también para el JWT viejo de un usuario ya borrado).
create or replace function pg_temp.como_id(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_id::text, ''), false); $$;
select set_config('test.uid_' || md5(e), (select id::text from auth.users where email = e), false)
  from unnest(array['ecoandes@demo.com', 'admin@demo.com', 'santiago@demo.com', 'camila@demo.com']) e;
create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$
  select current_setting('test.uid_' || md5(p_email))::uuid $$;
create or replace function pg_temp.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FALLA: %', p_msg; end if;
  raise notice 'OK  %', p_msg;
end $$;
create or replace function pg_temp.falla_con(p_sql text, p_err text, p_msg text) returns void language plpgsql as $$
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
create or replace function pg_temp.filas(p_sql text) returns int language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

-- Desde 0030 pagar exige el perfil completo de quien compra y todos sus acompañantes con la declaración: se completan
-- los datos de la reserva (las pruebas de esta migración no tratan de eso).
create or replace function pg_temp.completa_para_pagar(p_b uuid) returns void language plpgsql as $$
begin
  update profiles
     set telefono = coalesce(telefono, '3001234567'), tipo_documento = coalesce(tipo_documento, 'cc'),
         numero_documento = coalesce(numero_documento, '1036123456'),
         fecha_nacimiento = coalesce(fecha_nacimiento, date '1990-05-17'),
         celular_emergencia = coalesce(celular_emergencia, '3109876543')
   where id = (select viajero_id from bookings where id = p_b);
  insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento,
                                  celular, celular_emergencia)
  select b.id, g, 'Acompañante ' || g, date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877'
    from bookings b, generate_series(1, b.pax - 1) g
   where b.id = p_b
  on conflict do nothing;
  update bookings set autorizacion_acompanantes_at = now() where id = p_b and pax > 1;
end $$;

-- Usuario desechable registrado con la versión legal vigente (handle_new_user crea el perfil y 2 consentimientos).
create or replace function pg_temp.mk_usuario(p_email text, p_nombre text, p_rol text default 'viajero') returns uuid
language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  values (v, p_email, jsonb_build_object('nombre', p_nombre, 'rol', p_rol,
                                         'consentimiento_version', public.version_documentos_legales()), '{}');
  perform set_config('test.uid_' || md5(p_email), v::text, false);
  return v;
end $$;

-- Fecha de un plan publicado de la agencia de p_dueno cuya salida (fecha + hora_salida, Bogotá) es now() + p_desfase
-- (negativo = ya salió).
create or replace function pg_temp.mk_fecha(p_dueno text, p_desfase interval) returns uuid
language plpgsql as $$
declare v_plan uuid; v_local timestamp; v_pd uuid;
begin
  v_local := (now() + p_desfase) at time zone 'America/Bogota';
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado, hora_salida)
  values ((select id from agencies where owner_user_id = pg_temp.uid(p_dueno)), 'TEST cuenta eliminable', 'Jardín',
          'naturaleza', 100000, 'publicado', v_local::time)
  returning id into v_plan;
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (v_plan, v_local::date, 10, 10) returning id into v_pd;
  return v_pd;
end $$;

-- Reserva insertada directamente (como el seed y las demás pruebas); p_pago crea el pago aprobado ('wompi' real o
-- 'simulado' heredado). La salida y la política se congelan solas (bookings_politica_congelada).
create or replace function pg_temp.mk_reserva(p_pd uuid, p_estado public.booking_status, p_viajero uuid,
                                               p_pago text default null, p_creada timestamptz default now()) returns uuid
language plpgsql as $$
declare v_b uuid; v_precio numeric;
begin
  select pl.precio_cop into v_precio from plan_dates pd join plans pl on pl.id = pd.plan_id where pd.id = p_pd;
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado, cancelled_at, created_at)
  values ('T22-' || upper(substr(md5(random()::text), 1, 8)), p_pd, p_viajero, 2, v_precio * 2, p_estado,
          case when p_estado = 'cancelada' then now() - interval '1 day' end, p_creada)
  returning id into v_b;
  if p_pago is not null then
    insert into payments (booking_id, metodo, estado, monto, referencia, provider, simulated, provider_transaction_id)
    values (v_b, 'tarjeta', 'aprobado', v_precio * 2, 'P22-' || substr(md5(random()::text), 1, 10),
            p_pago, p_pago = 'simulado',
            case when p_pago = 'wompi' then 'tx22-' || substr(md5(random()::text), 1, 10) end);
  end if;
  return v_b;
end $$;

-- Reembolso del 100 % (origen cancelacion) del pago de una reserva, en el estado pedido.
create or replace function pg_temp.mk_reembolso(p_b uuid, p_estado text) returns uuid
language plpgsql as $$
declare v_r uuid;
begin
  insert into refunds (booking_id, payment_id, referencia, wompi_transaction_id, monto, porcentaje, estado, origen,
                       simulado, motivo)
  select b.id, p.id, 'RF-' || b.codigo, p.provider_transaction_id, p.monto, 100, p_estado, 'cancelacion', false,
         'Prueba 0022: cancelación del viajero'
    from bookings b join payments p on p.booking_id = b.id
   where b.id = p_b
  returning id into v_r;
  if p_estado = 'aprobado' then
    update payments set estado = 'reembolsado' where booking_id = p_b;
  end if;
  return v_r;
end $$;

-- Todo lo contable de unas reservas, SIN el viajero: debe quedar idéntico al anonimizar.
create or replace function pg_temp.huella(p_ids uuid[]) returns text language sql as $$
  select string_agg(concat_ws('|', b.codigo, b.plan_date_id, b.estado, b.pax, b.monto_total, b.created_at, b.salida_at,
           coalesce(b.cancelled_at::text, '-'),
           coalesce((select string_agg(concat_ws(':', p.estado, p.monto, p.referencia, p.provider), ',' order by p.id)
                       from payments p where p.booking_id = b.id), '-'),
           coalesce((select string_agg(concat_ws(':', a.estado, a.referencia, a.amount_in_cents), ',' order by a.id)
                       from payment_attempts a where a.booking_id = b.id), '-'),
           coalesce((select string_agg(concat_ws(':', r.estado, r.monto, r.porcentaje, r.origen, r.referencia), ',' order by r.id)
                       from refunds r where r.booking_id = b.id), '-'),
           coalesce((select string_agg(concat_ws(':', i.tipo, i.monto_bruto, i.comision, i.monto_neto), ',' order by i.id)
                       from liquidacion_items i where i.booking_id = b.id), '-'),
           coalesce((select string_agg(concat_ws(':', v.calificacion, coalesce(v.comentario, '-'), v.plan_id, v.created_at), ',' order by v.id)
                       from reviews v where v.booking_id = b.id), '-')),
         ' ; ' order by b.id)
    from bookings b where b.id = any (p_ids) $$;

-- Rastro de una cuenta: usuario de Auth, perfil, consentimientos y reservas a su nombre.
create or replace function pg_temp.cuenta(p_id uuid) returns text language sql as $$
  select concat_ws('|', (select count(*) from auth.users where id = p_id), (select count(*) from profiles where id = p_id),
                   (select count(*) from consents where user_id = p_id), (select count(*) from bookings where viajero_id = p_id)) $$;

create or replace function pg_temp.v(p_clave text) returns uuid language sql as $$
  select current_setting('test.' || p_clave)::uuid $$;
-- Como la Edge Function cuenta-eliminar: service_role, sin sesión de usuario (sin sub).
create or replace function pg_temp.bloqueos(p_id uuid) returns json language plpgsql as $$
declare j json;
begin
  perform pg_temp.como_id(null);
  set local role service_role;
  j := public.bloqueos_eliminacion_cuenta(p_id);
  reset role;
  return j;
end $$;

-- 1. Estructura y permisos -----------------------------------------------------------------------------------------
select pg_temp.ok((select is_nullable = 'YES' from information_schema.columns
                    where table_schema = 'public' and table_name = 'bookings' and column_name = 'viajero_id')
                  and (select is_nullable = 'YES' from information_schema.columns
                        where table_schema = 'public' and table_name = 'reviews' and column_name = 'viajero_id'),
                  'bookings.viajero_id y reviews.viajero_id aceptan null');
select pg_temp.ok((select confdeltype = 'n' and confrelid = 'public.profiles'::regclass from pg_constraint
                    where conrelid = 'public.bookings'::regclass and conname = 'bookings_viajero_id_fkey')
                  and (select confdeltype = 'n' and confrelid = 'public.profiles'::regclass from pg_constraint
                        where conrelid = 'public.reviews'::regclass and conname = 'reviews_viajero_id_fkey'),
                  'bookings_viajero_id_fkey y reviews_viajero_id_fkey referencian profiles con on delete set null');
select pg_temp.ok((select confdeltype = 'c' from pg_constraint
                    where conrelid = 'public.consents'::regclass and conname = 'consents_user_id_fkey')
                  and (select confdeltype = 'c' from pg_constraint
                        where conrelid = 'public.profiles'::regclass and conname = 'profiles_id_fkey'),
                  'PRESERVE: auth.users → profiles → consents siguen en cascada');
select pg_temp.ok((select prosecdef and provolatile = 's' and proconfig @> array['search_path=public'] from pg_proc
                    where oid = 'public.bloqueos_eliminacion_cuenta(uuid)'::regprocedure),
                  'bloqueos_eliminacion_cuenta es stable, security definer y con search_path fijo');
select pg_temp.ok(has_function_privilege('service_role', 'public.bloqueos_eliminacion_cuenta(uuid)', 'execute')
                  and has_function_privilege('authenticated', 'public.bloqueos_eliminacion_cuenta(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.bloqueos_eliminacion_cuenta(uuid)', 'execute'),
                  'bloqueos_eliminacion_cuenta la ejecutan service_role y authenticated (la propia cuenta), no anon');
select pg_temp.ok((select prosecdef and proconfig @> array['search_path=public'] from pg_proc
                    where oid = 'public.profiles_proteger_eliminacion()'::regprocedure)
                  and exists (select 1 from pg_trigger
                               where tgrelid = 'public.profiles'::regclass and not tgisinternal
                                 and tgfoid = 'public.profiles_proteger_eliminacion()'::regprocedure
                                 and tgtype & 2 = 2 and tgtype & 8 = 8),
                  'la guardia profiles_proteger_eliminacion es un disparador before delete en profiles');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.profiles_proteger_eliminacion()', 'execute')
                  and not has_function_privilege('anon', 'public.profiles_proteger_eliminacion()', 'execute')
                  and not has_function_privilege('authenticated', 'public.bloqueos_cuenta_interno(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.bloqueos_cuenta_interno(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.bloqueos_cuenta_interno(uuid)', 'execute'),
                  'nadie de la API ejecuta la guardia ni el cálculo interno de bloqueos');
select pg_temp.ok(has_function_privilege('service_role', 'public.cancelar_reserva(uuid,uuid)', 'execute')
                  and not has_function_privilege('authenticated', 'public.cancelar_reserva(uuid,uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.cancelar_reserva(uuid,uuid)', 'execute')
                  and has_function_privilege('service_role', 'public.crear_intento_pago(uuid,uuid)', 'execute')
                  and not has_function_privilege('authenticated', 'public.crear_intento_pago(uuid,uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.crear_intento_pago(uuid,uuid)', 'execute')
                  and has_function_privilege('authenticated', 'public.vista_previa_cancelacion(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.vista_previa_cancelacion(uuid)', 'execute'),
                  'PRESERVE: permisos de cancelar_reserva, crear_intento_pago (service_role) y vista_previa_cancelacion');

-- 2. Fixture V: una viajera con historial que sí puede irse -------------------------------------------------------
--   B1 cancelada, pagada con Wompi y reembolsada (reembolso aprobado) · B2 completada, pagada, con reseña e ítem de
--   liquidación · B3 pendiente de pago vencida (31 min, aún sin expirar) en una salida futura · B4 confirmada cuya
--   salida fue ayer · B5 cancelada con un reembolso rechazado (no está «en curso»). Más 2 fotos en profile-photos.
do $$
declare v uuid; f_futura uuid; f_pasada uuid; f_ayer uuid; b1 uuid; b2 uuid; b3 uuid; b4 uuid; b5 uuid;
        v_ag uuid := (select id from agencies where owner_user_id = pg_temp.uid('ecoandes@demo.com')); v_l uuid;
begin
  v := pg_temp.mk_usuario('borrable@t22.test', 'Valeria Borrable Prueba');
  f_futura := pg_temp.mk_fecha('ecoandes@demo.com', interval '5 days');
  f_pasada := pg_temp.mk_fecha('ecoandes@demo.com', interval '-10 days');
  f_ayer := pg_temp.mk_fecha('ecoandes@demo.com', interval '-1 day');

  b1 := pg_temp.mk_reserva(f_futura, 'cancelada', v, 'wompi');
  perform pg_temp.mk_reembolso(b1, 'aprobado');
  insert into payment_attempts (booking_id, referencia, amount_in_cents, expira_at, estado)
  select id, codigo || '-1', 20000000, created_at + interval '30 minutes', 'aprobado' from bookings where id = b1;

  b2 := pg_temp.mk_reserva(f_pasada, 'completada', v, 'simulado', now() - interval '12 days');
  insert into reviews (booking_id, calificacion, comentario) values (b2, 4, 'T22: muy buen guía y buena comida');
  insert into liquidaciones (agency_id, tipo, periodo_inicio, periodo_fin, monto_bruto, comision, monto_neto, monto_a_pagar)
  values (v_ag, 'semanal', current_date - 14, current_date - 8, 200000, 24000, 176000, 176000) returning id into v_l;
  insert into liquidacion_items (liquidacion_id, booking_id, tipo, monto_bruto, comision, monto_neto)
  values (v_l, b2, 'servicio', 200000, 24000, 176000);

  b3 := pg_temp.mk_reserva(f_futura, 'pendiente_pago', v, null, now() - interval '31 minutes');
  insert into payment_attempts (booking_id, referencia, amount_in_cents, expira_at)
  select id, codigo || '-1', 20000000, created_at + interval '30 minutes' from bookings where id = b3;
  b4 := pg_temp.mk_reserva(f_ayer, 'confirmada', v, 'wompi', now() - interval '3 days');
  b5 := pg_temp.mk_reserva(f_futura, 'cancelada', v, 'wompi');
  perform pg_temp.mk_reembolso(b5, 'rechazado');

  insert into storage.objects (bucket_id, name) values ('profile-photos', v || '/avatar'), ('profile-photos', v || '/vieja.jpg');
  update profiles set foto_path = v || '/avatar', telefono = '3009998877' where id = v;

  perform set_config('test.v', v::text, false);
  perform set_config('test.f_futura', f_futura::text, false);
  perform set_config('test.f_ayer', f_ayer::text, false);
  perform set_config('test.b2', b2::text, false);
  perform set_config('test.b3', b3::text, false);
  perform set_config('test.b4', b4::text, false);
  perform set_config('test.ids_v', array[b1, b2, b3, b4, b5]::text, false);
end $$;

-- 3. Bloqueos de V: ninguno ---------------------------------------------------------------------------------------
do $$
declare v uuid := pg_temp.v('v'); j json;
begin
  j := pg_temp.bloqueos(v);
  perform pg_temp.ok((j->>'eliminable')::boolean and j->>'rol' = 'viajero'
                     and json_array_length(j->'reservas_activas') = 0 and json_array_length(j->'reembolsos_en_curso') = 0,
                     'service_role: con solo historial (cancelada, completada, vencida, ya salió, reembolso rechazado) es eliminable');
  perform pg_temp.como_id(v);
  set local role authenticated;
  j := public.bloqueos_eliminacion_cuenta();
  perform pg_temp.ok((j->>'eliminable')::boolean and j->>'rol' = 'viajero',
                     'la viajera consulta su propia cuenta sin argumentos (auth.uid())');
  j := public.bloqueos_eliminacion_cuenta(v);
  perform pg_temp.ok((j->>'eliminable')::boolean, 'pasar el propio id también vale');
  perform pg_temp.falla_con(format($q$select public.bloqueos_eliminacion_cuenta(%L)$q$, pg_temp.uid('santiago@demo.com')),
                            'NO_AUTORIZADO', 'con sesión no se consulta la cuenta de otro');
  reset role;
end $$;

-- 4. Borrar a V desde auth.users (lo que hace la API admin de Auth): anonimiza y conserva ---------------------------
do $$
declare v uuid := pg_temp.v('v'); v_ids uuid[] := current_setting('test.ids_v')::uuid[]; v_antes text;
        v_plan uuid := (select plan_id from reviews where booking_id = pg_temp.v('b2')); v_rating numeric; v_n int;
begin
  v_antes := pg_temp.huella(v_ids);
  select rating_promedio, reviews_count into v_rating, v_n from plans where id = v_plan;
  perform pg_temp.ok(pg_temp.cuenta(v) = '1|1|2|5', 'antes: usuario, perfil, 2 consentimientos y 5 reservas a su nombre');

  perform pg_temp.ok(pg_temp.filas(format('delete from auth.users where id = %L', v)) = 1,
                     'borrar el usuario de Auth funciona aunque tenga reservas, pagos, reembolsos y una reseña');
  perform pg_temp.ok(pg_temp.cuenta(v) = '0|0|0|0',
                     'sin usuario, sin perfil, sin consentimientos (cascada) y ninguna reserva a su nombre');
  perform pg_temp.ok((select count(*) = 5 from bookings where id = any (v_ids) and viajero_id is null),
                     'las 5 reservas siguen ahí con viajero_id null');
  perform pg_temp.ok(pg_temp.huella(v_ids) = v_antes,
                     'reservas, pagos, intentos, reembolsos, ítems de liquidación y reseña: mismos estados y montos');
  perform pg_temp.ok((select viajero_id is null and calificacion = 4 from reviews where booking_id = pg_temp.v('b2')),
                     'la reseña sigue publicada, anónima');
  perform pg_temp.ok((select rating_promedio = v_rating and reviews_count = v_n
                             and rating_promedio = (select round(avg(calificacion)::numeric, 2) from reviews where plan_id = v_plan)
                        from plans where id = v_plan),
                     'el promedio y el conteo de reseñas del plan no cambian (la reseña sigue contando)');
  perform pg_temp.ok((select count(*) = 2 from storage.objects where bucket_id = 'profile-photos' and name like v || '/%'),
                     'las fotos NO se borran por SQL: cuenta-eliminar (T7) las borra antes por la API de Storage');
end $$;

-- 5. Lo que ven la agencia y los demás de una cuenta eliminada ------------------------------------------------------
do $$
declare v_ids uuid[] := current_setting('test.ids_v')::uuid[]; j json;
begin
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.ok(exists (select 1 from public.resenas_agencia(50, 0) r
                              where r.id = (select id from reviews where booking_id = pg_temp.v('b2'))
                                and r.nombre_corto = 'Viajero' and r.calificacion = 4),
                     'resenas_agencia: la reseña anónima se firma «Viajero»');
  perform pg_temp.ok(exists (select 1 from public.resenas_recientes_agencia(3) r
                              where r.comentario = 'T22: muy buen guía y buena comida' and r.nombre_corto = 'Viajero'),
                     'resenas_recientes_agencia: también «Viajero»');
  perform pg_temp.ok(exists (select 1 from public.quienes_van(array[pg_temp.v('f_ayer')]) q
                              where q.booking_id = pg_temp.v('b4') and q.nombre_corto = 'Viajero'),
                     'quienes_van: una reserva anónima se muestra como «Viajero»');
  j := public.vista_previa_cancelar_salida(pg_temp.v('f_futura'));
  perform pg_temp.ok(exists (select 1 from json_array_elements(j->'viajeros') e
                              where e->>'codigo' = (select codigo from bookings where id = pg_temp.v('b3'))
                                and e->>'nombre_corto' = 'Viajero'),
                     'vista_previa_cancelar_salida: también «Viajero»');
  perform pg_temp.ok((select count(*) = 5 from bookings where id = any (v_ids)),
                     'la agencia sigue viendo las reservas anónimas de sus planes (contabilidad, liquidaciones)');
  reset role;

  perform pg_temp.como('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.ok((select count(*) = 0 from bookings where id = any (v_ids))
                     and (select count(*) = 0 from payments where booking_id = any (v_ids))
                     and (select count(*) = 0 from refunds where booking_id = any (v_ids)),
                     'otro viajero no ve las reservas, pagos ni reembolsos anónimos');
  perform pg_temp.ok((select count(*) = 1 from reviews where booking_id = pg_temp.v('b2') and viajero_id is null),
                     'la reseña anónima sigue pública para los viajeros (la app la firma «Viajero»)');
  perform pg_temp.ok(pg_temp.filas(format($q$update reviews set calificacion = 1 where booking_id = %L$q$, pg_temp.v('b2'))) = 0
                     and pg_temp.filas(format($q$delete from reviews where booking_id = %L$q$, pg_temp.v('b2'))) = 0,
                     'nadie edita ni borra la reseña anónima por la API');
  reset role;
end $$;

-- 6. Una reserva sin viajero nunca pasa como «del dueño» -----------------------------------------------------------
do $$
declare v uuid := pg_temp.v('v'); b3 uuid := pg_temp.v('b3'); f uuid := pg_temp.v('f_futura');
        b6 uuid; b7 uuid; v_antes text;
begin
  -- B6 pendiente de pago recién hecha y B7 confirmada pagada en una salida futura, anonimizadas a la fuerza: pasarían
  -- todas las demás validaciones, así que solo la de dueño puede rechazarlas.
  b6 := pg_temp.mk_reserva(f, 'pendiente_pago', pg_temp.uid('santiago@demo.com'));
  b7 := pg_temp.mk_reserva(f, 'confirmada', pg_temp.uid('santiago@demo.com'), 'wompi');
  update bookings set viajero_id = null where id in (b6, b7);
  v_antes := pg_temp.huella(array[b3, b6, b7]);

  perform pg_temp.como_id(null);
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, %L)$q$, b3, v),
                            'NO_ES_DUENO', 'cancelar_reserva con el id de quien se fue sobre su reserva anónima: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, null)$q$, b3),
                            'NO_ES_DUENO', 'cancelar_reserva con viajero nulo sobre una reserva anónima: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, %L)$q$, b7, pg_temp.uid('santiago@demo.com')),
                            'NO_ES_DUENO', 'cancelar_reserva de una confirmada anónima, con otro viajero: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, null)$q$, b7),
                            'NO_ES_DUENO', 'cancelar_reserva de una confirmada anónima, con viajero nulo: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, %L)$q$, b3, v),
                            'NO_ES_DUENO', 'crear_intento_pago sobre la pendiente anónima de quien se fue: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, null)$q$, b6),
                            'NO_ES_DUENO', 'crear_intento_pago de una pendiente anónima vigente, con viajero nulo: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, %L)$q$, b6, pg_temp.uid('santiago@demo.com')),
                            'NO_ES_DUENO', 'crear_intento_pago de una pendiente anónima vigente, con otro viajero: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelacion(%L)$q$, b7),
                            'NO_ES_DUENO', 'vista_previa_cancelacion sin sesión sobre una reserva anónima: NO_ES_DUENO');
  reset role;

  -- El JWT viejo de quien se fue (aún sin vencer) tampoco sirve.
  perform pg_temp.como_id(v);
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelacion(%L)$q$, b3),
                            'NO_ES_DUENO', 'vista_previa_cancelacion con la sesión de quien se fue: NO_ES_DUENO');
  perform pg_temp.ok((select count(*) = 0 from bookings where id = b3),
                     'con la sesión de quien se fue no se ve la reserva anónima');
  reset role;

  perform pg_temp.ok(pg_temp.huella(array[b3, b6, b7]) = v_antes,
                     'los rechazos no cancelan, no crean intentos ni reembolsos');
end $$;

-- 7. Cada bloqueo impide eliminar, también en cascada y directo -----------------------------------------------------
do $$
declare v_a uuid; v_p uuid; v_r uuid; f uuid := pg_temp.v('f_futura'); b_a uuid; b_p uuid; b_r uuid; v_ref uuid; j json;
begin
  v_a := pg_temp.mk_usuario('activa@t22.test', 'Andrea Activa');
  v_p := pg_temp.mk_usuario('pendiente@t22.test', 'Pablo Pendiente');
  v_r := pg_temp.mk_usuario('reembolso@t22.test', 'Rosa Reembolso');
  b_a := pg_temp.mk_reserva(f, 'confirmada', v_a, 'wompi');
  b_p := pg_temp.mk_reserva(f, 'pendiente_pago', v_p);
  b_r := pg_temp.mk_reserva(f, 'cancelada', v_r, 'wompi');
  v_ref := pg_temp.mk_reembolso(b_r, 'pendiente');

  -- A: una confirmada que no ha salido.
  j := pg_temp.bloqueos(v_a);
  perform pg_temp.ok(not (j->>'eliminable')::boolean and j->>'rol' = 'viajero'
                     and (select array_agg(x) from json_array_elements_text(j->'reservas_activas') x)
                         = array[(select codigo from bookings where id = b_a)]
                     and json_array_length(j->'reembolsos_en_curso') = 0,
                     'una confirmada que no ha salido bloquea: reservas_activas = [su código]');
  perform pg_temp.falla_con(format('delete from auth.users where id = %L', v_a),
                            'CUENTA_CON_RESERVAS_ACTIVAS', 'borrar el usuario de Auth con una confirmada futura falla');
  perform pg_temp.falla_con(format('delete from profiles where id = %L', v_a),
                            'CUENTA_CON_RESERVAS_ACTIVAS', 'borrar el perfil directo (dashboard) también falla');
  set local role service_role;
  perform pg_temp.falla_con(format('delete from profiles where id = %L', v_a),
                            'CUENTA_CON_RESERVAS_ACTIVAS', 'y con service_role por la API');
  reset role;
  perform pg_temp.ok(pg_temp.cuenta(v_a) = '1|1|2|1', 'el rechazo no borra nada: usuario, perfil, consentimientos y reserva');
  update bookings set salida_at = now() where id = b_a;
  perform pg_temp.ok((pg_temp.bloqueos(v_a)->>'eliminable')::boolean,
                     'una confirmada que sale justo ahora ya no bloquea (salida_at > now())');

  -- P: una pendiente de pago vigente.
  j := pg_temp.bloqueos(v_p);
  perform pg_temp.ok(not (j->>'eliminable')::boolean
                     and j->'reservas_activas'->>0 = (select codigo from bookings where id = b_p),
                     'una pendiente de pago vigente bloquea: reservas_activas = [su código]');
  perform pg_temp.falla_con(format('delete from auth.users where id = %L', v_p),
                            'CUENTA_CON_RESERVAS_ACTIVAS', 'borrar el usuario con una pendiente de pago vigente falla');
  perform pg_temp.ok(pg_temp.cuenta(v_p) = '1|1|2|1', 'y no borra nada');
  update bookings set created_at = now() - interval '30 minutes' where id = b_p;
  perform pg_temp.ok((pg_temp.bloqueos(v_p)->>'eliminable')::boolean,
                     'a los 30 minutos justos la pendiente ya venció y no bloquea (como RESERVA_VENCIDA)');
  -- (El borrado y la comprobación van en sentencias separadas: una sola vería la reserva con la instantánea de antes.)
  perform pg_temp.ok(pg_temp.filas(format('delete from auth.users where id = %L', v_p)) = 1, 'vencida, la cuenta se elimina');
  perform pg_temp.ok((select viajero_id is null and estado = 'pendiente_pago' from bookings where id = b_p),
                     'y la reserva vencida queda anónima');

  -- R: un reembolso en curso (pendiente).
  j := pg_temp.bloqueos(v_r);
  perform pg_temp.ok(not (j->>'eliminable')::boolean and json_array_length(j->'reservas_activas') = 0
                     and j->'reembolsos_en_curso'->>0 = (select codigo from bookings where id = b_r),
                     'un reembolso pendiente bloquea: reembolsos_en_curso = [código de la reserva]');
  perform pg_temp.falla_con(format('delete from auth.users where id = %L', v_r),
                            'CUENTA_CON_REEMBOLSOS_EN_CURSO', 'borrar el usuario con un reembolso pendiente falla');
  perform pg_temp.ok(pg_temp.cuenta(v_r) = '1|1|2|1', 'y no borra nada');
  set local role service_role;
  perform public.registrar_resultado_reembolso(v_ref, 'aprobado', 'rf-t22', '{}'::jsonb);
  reset role;
  perform pg_temp.ok((pg_temp.bloqueos(v_r)->>'eliminable')::boolean, 'con el reembolso aprobado ya es eliminable');
  perform pg_temp.ok(pg_temp.filas(format('delete from auth.users where id = %L', v_r)) = 1, 'y se elimina');
  perform pg_temp.ok((select viajero_id is null from bookings where id = b_r)
                     and (select estado = 'aprobado' from refunds where id = v_ref),
                     'la reserva queda anónima con su reembolso aprobado');
end $$;

-- 8. Agencias y admin: no se eliminan desde la app (fuera de alcance) -----------------------------------------------
do $$
declare j json; v_dueno uuid; v_ag uuid;
begin
  j := pg_temp.bloqueos(pg_temp.uid('ecoandes@demo.com'));
  perform pg_temp.ok(not (j->>'eliminable')::boolean and j->>'rol' = 'agencia'
                     and json_array_length(j->'reservas_activas') = 0 and json_array_length(j->'reembolsos_en_curso') = 0,
                     'la dueña de una agencia no es eliminable (rol agencia), aunque no tenga reservas');
  j := pg_temp.bloqueos(pg_temp.uid('admin@demo.com'));
  perform pg_temp.ok(not (j->>'eliminable')::boolean and j->>'rol' = 'admin', 'el admin tampoco (rol admin)');
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  j := public.bloqueos_eliminacion_cuenta();
  reset role;
  perform pg_temp.ok(not (j->>'eliminable')::boolean and j->>'rol' = 'agencia', 'la agencia lo ve igual desde su sesión');

  -- PRESERVE (H8): el borrado manual del admin (dashboard) de una dueña sin reservas activas sigue como antes: la
  -- guardia no mira el rol (eso lo decide cuenta-eliminar con eliminable = false) y la agencia queda sin dueña.
  v_dueno := pg_temp.mk_usuario('agencia@t22.test', 'Dueña Desechable', 'agencia');
  insert into agencies (owner_user_id, nombre, numero_rnt, matricula_camara_comercio)
  values (v_dueno, 'TEST agencia 0022', '22022022', '0022-1') returning id into v_ag;
  perform pg_temp.ok(pg_temp.filas(format('delete from auth.users where id = %L', v_dueno)) = 1,
                     'PRESERVE: el admin puede borrar a mano a una dueña sin reservas activas');
  perform pg_temp.ok((select owner_user_id is null from agencies where id = v_ag),
                     'PRESERVE: la agencia queda sin dueña (owner_user_id null), como antes');
end $$;

-- 9. Errores de identidad de bloqueos_eliminacion_cuenta ------------------------------------------------------------
do $$
begin
  perform pg_temp.como_id(null);
  set local role service_role;
  perform pg_temp.falla_con('select public.bloqueos_eliminacion_cuenta(null)',
                            'NO_AUTENTICADO', 'service_role sin id: NO_AUTENTICADO');
  perform pg_temp.falla_con(format('select public.bloqueos_eliminacion_cuenta(%L)', gen_random_uuid()),
                            'CUENTA_NO_EXISTE', 'un id sin perfil: CUENTA_NO_EXISTE');
  perform pg_temp.falla_con(format('select public.bloqueos_eliminacion_cuenta(%L)', pg_temp.v('v')),
                            'CUENTA_NO_EXISTE', 'la cuenta ya eliminada: CUENTA_NO_EXISTE');
  reset role;
  perform pg_temp.como('');
  set local role authenticated;
  perform pg_temp.falla_con(format('select public.bloqueos_eliminacion_cuenta(%L)', pg_temp.uid('camila@demo.com')),
                            'NO_AUTENTICADO', 'authenticated sin sub no puede pedir la cuenta de nadie');
  reset role;
  set local role anon;
  perform pg_temp.falla_con('select public.bloqueos_eliminacion_cuenta()', 'permission denied', 'anon no ejecuta bloqueos_eliminacion_cuenta');
  reset role;
end $$;

-- 10. PRESERVE: el dueño sigue pagando y cancelando lo suyo; los demás, NO_ES_DUENO ----------------------------------
do $$
declare f uuid := pg_temp.v('f_futura'); b8 uuid; b9 uuid; j json;
begin
  b8 := pg_temp.mk_reserva(f, 'confirmada', pg_temp.uid('santiago@demo.com'), 'wompi');
  b9 := pg_temp.mk_reserva(f, 'pendiente_pago', pg_temp.uid('santiago@demo.com'));
  perform pg_temp.completa_para_pagar(b9);

  perform pg_temp.como('santiago@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelacion(b8);
  reset role;
  perform pg_temp.ok((j->>'booking_id')::uuid = b8, 'PRESERVE: el dueño ve la vista previa de su cancelación');

  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, %L)$q$, b8, pg_temp.uid('camila@demo.com')),
                            'NO_ES_DUENO', 'PRESERVE: cancelar_reserva con otro viajero sigue dando NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, null)$q$, b8),
                            'NO_ES_DUENO', 'cancelar_reserva con viajero nulo sobre una reserva con dueño: NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, %L)$q$, b9, pg_temp.uid('camila@demo.com')),
                            'NO_ES_DUENO', 'PRESERVE: crear_intento_pago con otro viajero sigue dando NO_ES_DUENO');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, null)$q$, b9),
                            'NO_ES_DUENO', 'crear_intento_pago con viajero nulo sobre una reserva con dueño: NO_ES_DUENO');
  j := public.crear_intento_pago(b9, pg_temp.uid('santiago@demo.com'));
  perform pg_temp.ok(j->>'booking_codigo' = (select codigo from bookings where id = b9) and (j->>'amount_in_cents')::bigint = 20000000,
                     'PRESERVE: el dueño crea su intento de pago');
  j := public.cancelar_reserva(b8, pg_temp.uid('santiago@demo.com'));
  reset role;
  perform pg_temp.ok(j->>'estado' = 'cancelada' and (j->>'ya_cancelada')::boolean = false
                     and (select estado = 'cancelada' from bookings where id = b8),
                     'PRESERVE: el dueño cancela su reserva');
end $$;

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0022_cuenta_eliminable'
