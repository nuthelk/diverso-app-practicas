-- Pruebas de la migración 0021 (la agencia cancela una salida: «si el plan no sale, te devolvemos tu dinero»):
--   * plan_dates guarda cuándo, quién y por qué se canceló la salida; bookings guarda el origen y el motivo.
--   * cancelar_salida(fecha, actor, motivo) — solo service_role (la llama la Edge Function salidas-cancelar):
--     autoriza a la agencia dueña (aunque su RNT esté vencido) y al admin; motivo de 10 a 300 caracteres; solo
--     antes de la salida; cancela todas las reservas vivas (confirmadas con reembolso del 100 % de origen
--     'cancelacion', pendientes sin cobro), cierra sus intentos y devuelve los cupos con tope. Idempotente.
--   * vista_previa_cancelar_salida(fecha) — la dueña o el admin: viajeros (nombre corto, sin contacto), personas,
--     total a devolver y anticipo ya entregado.
--   * create_booking rechaza una fecha cancelada (FECHA_CANCELADA).
--   * La guardia plan_dates_proteger_cancelacion impide que la agencia ponga, cambie o quite la cancelación por
--     escritura directa, y que modifique una fecha cancelada.
--   * Las liquidaciones descuentan el anticipo ya entregado (ajuste = −anticipo) sin tocar su código (OK-4 A).
--   * PRESERVE: la cancelación del viajero, el pago tardío (H7) y create_booking siguen como antes.
-- Fixtures propios (planes, fechas, reservas, pagos e intentos creados aquí). Uso (sobre la BD local ya migrada;
-- NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0021_salida_cancelada.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.como(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
select set_config('test.uid_' || md5(e), (select id::text from auth.users where email = e), false)
  from unnest(array['ecoandes@demo.com', 'graffiti@demo.com', 'patrimonio@demo.com', 'admin@demo.com',
                    'viajero@demo.com', 'santiago@demo.com', 'camila@demo.com']) e;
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

-- Fecha de un plan publicado de la agencia de p_dueno cuya salida (fecha + hora_salida, Bogotá) es now() + p_desfase
-- (negativo = ya salió). now() es fijo dentro de la transacción: p_desfase = 0 es exactamente «ahora».
create or replace function pg_temp.mk_fecha(p_dueno text, p_desfase interval, p_cupo int default 10) returns uuid
language plpgsql as $$
declare v_plan uuid; v_local timestamp; v_pd uuid;
begin
  v_local := (now() + p_desfase) at time zone 'America/Bogota';
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado, hora_salida)
  values ((select id from agencies where owner_user_id = pg_temp.uid(p_dueno)), 'TEST salida cancelada', 'Guatapé',
          'aventura', 100000, 'publicado', v_local::time)
  returning id into v_plan;
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (v_plan, v_local::date, p_cupo, p_cupo) returning id into v_pd;
  return v_pd;
end $$;

-- Reserva insertada directamente (como el seed y las demás pruebas). Las vivas descuentan su cupo; p_pago crea el
-- pago aprobado ('wompi' real o 'simulado' heredado).
create or replace function pg_temp.mk_reserva(p_pd uuid, p_estado public.booking_status, p_email text,
                                               p_pago text default null, p_pax int default 2) returns uuid
language plpgsql as $$
declare v_b uuid; v_precio numeric;
begin
  select pl.precio_cop into v_precio from plan_dates pd join plans pl on pl.id = pd.plan_id where pd.id = p_pd;
  if p_estado in ('pendiente_pago', 'confirmada') then
    update plan_dates set cupo_disponible = cupo_disponible - p_pax where id = p_pd;
  end if;
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado, cancelled_at)
  values ('T21-' || upper(substr(md5(random()::text), 1, 8)), p_pd, pg_temp.uid(p_email), p_pax, v_precio * p_pax,
          p_estado, case when p_estado = 'cancelada' then now() - interval '1 day' end)
  returning id into v_b;
  if p_pago is not null then
    insert into payments (booking_id, metodo, estado, monto, referencia, provider, simulated, provider_transaction_id)
    values (v_b, 'tarjeta', 'aprobado', v_precio * p_pax, 'P21-' || substr(md5(random()::text), 1, 10),
            p_pago, p_pago = 'simulado',
            case when p_pago = 'wompi' then 'tx21-' || substr(md5(random()::text), 1, 10) end);
  end if;
  return v_b;
end $$;

-- Intento de pago (checkout de Wompi) de una reserva, en el estado pedido. Devuelve su referencia.
create or replace function pg_temp.mk_intento(p_b uuid, p_estado text default 'pendiente') returns text
language plpgsql as $$
declare v_ref text;
begin
  insert into payment_attempts (booking_id, referencia, amount_in_cents, expira_at, estado)
  select b.id, b.codigo || '-' || (select count(*) + 1 from payment_attempts a where a.booking_id = b.id),
         round(b.monto_total * 100)::bigint, b.created_at + interval '30 minutes', p_estado
    from bookings b where b.id = p_b
  returning referencia into v_ref;
  return v_ref;
end $$;

-- Estado observable de una fecha y de todas sus reservas, para comprobar que un rechazo no deja rastro.
create or replace function pg_temp.huella(p_pd uuid) returns text language sql as $$
  select concat_ws(' / ',
    (select concat_ws('|', coalesce(cancelada_at::text, '-'), coalesce(cancelada_por::text, '-'),
                      coalesce(motivo_cancelacion, '-'), cupo_total, cupo_disponible)
       from plan_dates where id = p_pd),
    (select string_agg(concat_ws('|', b.codigo, b.estado, coalesce(b.cancelled_at::text, '-'),
                                 coalesce(b.cancelacion_origen, '-'), coalesce(b.motivo_cancelacion, '-'),
                                 (select count(*) from refunds r where r.booking_id = b.id),
                                 coalesce((select string_agg(p.estado::text, ',' order by p.id)
                                             from payments p where p.booking_id = b.id), '-'),
                                 coalesce((select string_agg(a.estado, ',' order by a.id)
                                             from payment_attempts a where a.booking_id = b.id), '-')),
                       ' ; ' order by b.id)
       from bookings b where b.plan_date_id = p_pd)) $$;

create or replace function pg_temp.v(p_clave text) returns uuid language sql as $$
  select current_setting('test.' || p_clave)::uuid $$;
create or replace function pg_temp.reembolso(p_b uuid) returns refunds language sql as $$
  select * from refunds where booking_id = p_b and origen = 'cancelacion' $$;

-- Nombres y teléfonos de los viajeros (dentro de la transacción) para comprobar el nombre corto y la minimización.
update profiles set nombre = 'Valentina Ríos Gómez', telefono = '3001112233' where id = pg_temp.uid('viajero@demo.com');
update profiles set nombre = 'Santiago Mejía', telefono = '3004445566' where id = pg_temp.uid('santiago@demo.com');
update profiles set nombre = 'Camila Ospina', telefono = '3007778899' where id = pg_temp.uid('camila@demo.com');

-- 1. Estructura y permisos -----------------------------------------------------------------------------------------
select pg_temp.ok((select count(*) = 3 from information_schema.columns
                    where table_schema = 'public' and table_name = 'plan_dates'
                      and column_name in ('cancelada_at', 'cancelada_por', 'motivo_cancelacion')),
                  'plan_dates tiene cancelada_at, cancelada_por y motivo_cancelacion');
select pg_temp.ok((select count(*) = 2 from information_schema.columns
                    where table_schema = 'public' and table_name = 'bookings'
                      and column_name in ('cancelacion_origen', 'motivo_cancelacion')),
                  'bookings tiene cancelacion_origen y motivo_cancelacion');
select pg_temp.ok((select confdeltype = 'n' and confrelid = 'public.profiles'::regclass from pg_constraint
                    where conrelid = 'public.plan_dates'::regclass and conname = 'plan_dates_cancelada_por_fkey'),
                  'cancelada_por referencia profiles con on delete set null');
select pg_temp.ok(exists (select 1 from pg_constraint where conrelid = 'public.plan_dates'::regclass
                                                     and conname = 'plan_dates_cancelacion_completa'),
                  'existe el check plan_dates_cancelacion_completa');
select pg_temp.ok((select prosecdef and proconfig @> array['search_path=public'] from pg_proc
                    where oid = 'public.cancelar_salida(uuid,uuid,text)'::regprocedure)
                  and (select prosecdef and provolatile = 's' and proconfig @> array['search_path=public'] from pg_proc
                        where oid = 'public.vista_previa_cancelar_salida(uuid)'::regprocedure),
                  'cancelar_salida y vista_previa_cancelar_salida (stable) son security definer con search_path fijo');
select pg_temp.ok((select not prosecdef from pg_proc where oid = 'public.plan_dates_proteger_cancelacion()'::regprocedure)
                  and exists (select 1 from pg_trigger where tgrelid = 'public.plan_dates'::regclass
                                                         and tgfoid = 'public.plan_dates_proteger_cancelacion()'::regprocedure
                                                         and not tgisinternal),
                  'la guardia plan_dates_proteger_cancelacion es security invoker (a propósito) y está en plan_dates');
select pg_temp.ok(has_function_privilege('service_role', 'public.cancelar_salida(uuid,uuid,text)', 'execute')
                  and not has_function_privilege('authenticated', 'public.cancelar_salida(uuid,uuid,text)', 'execute')
                  and not has_function_privilege('anon', 'public.cancelar_salida(uuid,uuid,text)', 'execute'),
                  'cancelar_salida es solo de service_role');
select pg_temp.ok(has_function_privilege('authenticated', 'public.vista_previa_cancelar_salida(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.vista_previa_cancelar_salida(uuid)', 'execute'),
                  'vista_previa_cancelar_salida la ejecuta authenticated, no anon');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.plan_dates_proteger_cancelacion()', 'execute')
                  and not has_function_privilege('anon', 'public.plan_dates_proteger_cancelacion()', 'execute'),
                  'nadie de la API ejecuta la guardia directamente');
select pg_temp.ok(has_function_privilege('authenticated', 'public.create_booking(uuid,integer)', 'execute')
                  and has_function_privilege('service_role', 'public.create_booking(uuid,integer)', 'execute')
                  and not has_function_privilege('anon', 'public.create_booking(uuid,integer)', 'execute'),
                  'PRESERVE: create_booking sigue siendo de authenticated y service_role, no de anon');

-- 2. Fixture principal F1 (EcoAndes, sale en 3 días, cupo 10) ------------------------------------------------------
--   R1 confirmada, pagada con Wompi, 2 personas (Valentina)  · R2 confirmada, pago simulado heredado, 3 (Santiago)
--   R3 pendiente de pago con un intento abierto, 1 (Camila)  · R0 cancelada antes por el viajero, 4 (no cuenta)
do $$
declare v_pd uuid; v_r1 uuid; v_r2 uuid; v_r3 uuid; v_r0 uuid;
begin
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '3 days');
  v_r1 := pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 2);
  v_r2 := pg_temp.mk_reserva(v_pd, 'confirmada', 'santiago@demo.com', 'simulado', 3);
  v_r3 := pg_temp.mk_reserva(v_pd, 'pendiente_pago', 'camila@demo.com', null, 1);
  v_r0 := pg_temp.mk_reserva(v_pd, 'cancelada', 'viajero@demo.com', null, 4);
  perform pg_temp.mk_intento(v_r1, 'aprobado');
  perform set_config('test.ref_r3', pg_temp.mk_intento(v_r3), false);
  -- Cupo desalineado a propósito (5 en vez de 4): al devolver 6 personas debe topar en cupo_total.
  update plan_dates set cupo_disponible = 5 where id = v_pd;
  perform set_config('test.f1', v_pd::text, false);
  perform set_config('test.r1', v_r1::text, false);
  perform set_config('test.r2', v_r2::text, false);
  perform set_config('test.r3', v_r3::text, false);
  perform set_config('test.r0', v_r0::text, false);
  perform set_config('test.huella_f1', pg_temp.huella(v_pd), false);
end $$;

-- Anticipo ya entregado de R1 (30 % del neto de 200.000 con 12 %: bruto 60.000, comisión 7.200, neto 52.800) y uno de
-- R2 en una liquidación ANULADA (no cuenta). Insertados como en 0004 (las filas que crearía procesar_anticipos).
do $$
declare v_ag uuid := (select id from agencies where owner_user_id = pg_temp.uid('ecoandes@demo.com')); v_l uuid;
begin
  insert into liquidaciones (agency_id, tipo, periodo_inicio, periodo_fin, monto_bruto, comision, monto_neto, monto_a_pagar)
  values (v_ag, 'anticipo', current_date, current_date, 60000, 7200, 52800, 52800) returning id into v_l;
  insert into liquidacion_items (liquidacion_id, booking_id, tipo, monto_bruto, comision, monto_neto)
  values (v_l, pg_temp.v('r1'), 'anticipo', 60000, 7200, 52800);
  insert into liquidaciones (agency_id, tipo, periodo_inicio, periodo_fin, monto_bruto, comision, monto_neto, monto_a_pagar, estado)
  values (v_ag, 'anticipo', current_date, current_date, 90000, 10800, 79200, 79200, 'anulada') returning id into v_l;
  insert into liquidacion_items (liquidacion_id, booking_id, tipo, monto_bruto, comision, monto_neto)
  values (v_l, pg_temp.v('r2'), 'anticipo', 90000, 10800, 79200);
end $$;

-- 3. Rechazos sin efectos: autorización, fecha inexistente y motivo -----------------------------------------------
do $$
declare v_pd uuid := pg_temp.v('f1'); v_ok text := 'Lluvias fuertes cerraron la vía';
begin
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('graffiti@demo.com'), v_ok),
                            'NO_AUTORIZADO', 'la dueña de otra agencia no puede cancelar la salida');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('patrimonio@demo.com'), v_ok),
                            'NO_AUTORIZADO', 'la dueña de una agencia pendiente (ajena) tampoco');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('viajero@demo.com'), v_ok),
                            'NO_AUTORIZADO', 'un viajero (aunque tenga reserva en la fecha) no puede cancelar la salida');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, null, %L)$q$, v_pd, v_ok),
                            'NO_AUTORIZADO', 'sin actor no se cancela');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, gen_random_uuid(), v_ok),
                            'NO_AUTORIZADO', 'un actor que no existe no puede cancelar');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, gen_random_uuid(), pg_temp.uid('admin@demo.com'), v_ok),
                            'FECHA_NO_EXISTE', 'una fecha que no existe da FECHA_NO_EXISTE');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('ecoandes@demo.com'), 'Sin guías'),
                            'MOTIVO_INVALIDO', 'un motivo de 9 caracteres se rechaza');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('ecoandes@demo.com'), rpad('Motivo largo', 301, '.')),
                            'MOTIVO_INVALIDO', 'un motivo de 301 caracteres se rechaza');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('ecoandes@demo.com'), '   Sin guías   '),
                            'MOTIVO_INVALIDO', 'el motivo se mide recortado (9 caracteres entre espacios)');
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, null)$q$, v_pd, pg_temp.uid('ecoandes@demo.com')),
                            'MOTIVO_INVALIDO', 'sin motivo no se cancela');
  reset role;

  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('ecoandes@demo.com'), v_ok),
                            'permission denied', 'authenticated (la dueña por PostgREST) no puede ejecutar cancelar_salida');
  reset role;
  set local role anon;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, %L)$q$, v_pd, pg_temp.uid('ecoandes@demo.com'), v_ok),
                            'permission denied', 'anon no puede ejecutar cancelar_salida');
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelar_salida(%L)$q$, v_pd),
                            'permission denied', 'anon no puede ver la vista previa');
  reset role;

  perform pg_temp.ok(pg_temp.huella(v_pd) = current_setting('test.huella_f1'),
                     'ningún rechazo cambia la fecha, las reservas, los pagos, los intentos ni los reembolsos');
end $$;

-- 4. Vista previa antes de cancelar -----------------------------------------------------------------------------
do $$
declare v_pd uuid := pg_temp.v('f1'); j json; v_txt text; v_claves text[];
begin
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelar_salida(v_pd);
  reset role;
  v_txt := j::text;
  perform pg_temp.ok((j->>'cancelada')::boolean = false and j->>'motivo' is null and (j->>'ya_partio')::boolean = false
                     and (j->>'fecha')::date = (select fecha from plan_dates where id = v_pd)
                     and (j->>'hora_salida')::time = (select pl.hora_salida from plan_dates pd join plans pl on pl.id = pd.plan_id where pd.id = v_pd),
                     'vista previa de la dueña: fecha y hora de la salida, no cancelada, no partió');
  perform pg_temp.ok(json_array_length(j->'viajeros') = 3,
                     'la vista previa lista las 3 reservas vivas (no la que el viajero ya había cancelado)');
  perform pg_temp.ok(exists (select 1 from json_array_elements(j->'viajeros') e
                              where e->>'codigo' = (select codigo from bookings where id = pg_temp.v('r1'))
                                and e->>'nombre_corto' = 'Valentina G.' and (e->>'pax')::int = 2
                                and e->>'estado' = 'confirmada' and (e->>'monto_pagado')::numeric = 200000
                                and e->>'reembolso_estado' is null)
                     and exists (select 1 from json_array_elements(j->'viajeros') e
                                  where e->>'nombre_corto' = 'Santiago M.' and (e->>'pax')::int = 3
                                    and e->>'estado' = 'confirmada' and (e->>'monto_pagado')::numeric = 300000)
                     and exists (select 1 from json_array_elements(j->'viajeros') e
                                  where e->>'nombre_corto' = 'Camila O.' and (e->>'pax')::int = 1
                                    and e->>'estado' = 'pendiente_pago' and (e->>'monto_pagado')::numeric = 0),
                     'cada viajero: código, nombre corto, personas, estado y monto pagado (0 si no pagó)');
  perform pg_temp.ok((j->>'personas')::int = 6 and (j->>'total_reembolso')::numeric = 500000,
                     '6 personas y se devolvería el 100 % de lo pagado: 500.000');
  perform pg_temp.ok((j->>'anticipo_entregado')::numeric = 52800,
                     'anticipo entregado = 52.800 (el de una liquidación anulada no cuenta)');
  select array_agg(distinct k order by k) into v_claves
    from json_array_elements(j->'viajeros') e, json_object_keys(e) k;
  perform pg_temp.ok(v_claves = array['codigo', 'estado', 'monto_pagado', 'nombre_corto', 'pax', 'reembolso_estado']
                     and v_txt not like '%3001112233%' and v_txt not like '%viajero@demo.com%'
                     and v_txt not like '%' || pg_temp.uid('viajero@demo.com') || '%' and v_txt not like '%Ríos%',
                     'ninguna columna de contacto: ni teléfono, ni correo, ni id de usuario, ni apellido completo');

  perform pg_temp.como('admin@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelar_salida(v_pd);
  reset role;
  perform pg_temp.ok((j->>'total_reembolso')::numeric = 500000, 'el admin también ve la vista previa');

  perform pg_temp.como('graffiti@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelar_salida(%L)$q$, v_pd),
                            'NO_AUTORIZADO', 'la vista previa de otra agencia da NO_AUTORIZADO');
  reset role;
  perform pg_temp.como('viajero@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelar_salida(%L)$q$, v_pd),
                            'NO_AUTORIZADO', 'un viajero no ve la vista previa');
  perform pg_temp.falla_con(format($q$select public.vista_previa_cancelar_salida(%L)$q$, gen_random_uuid()),
                            'FECHA_NO_EXISTE', 'la vista previa de una fecha que no existe da FECHA_NO_EXISTE');
  reset role;
end $$;

-- 5. La dueña cancela F1 -----------------------------------------------------------------------------------------
do $$
declare v_pd uuid := pg_temp.v('f1'); j json; r1 refunds; r2 refunds; v_motivo text := 'Lluvias fuertes cerraron la vía a Guatapé';
begin
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), '  ' || v_motivo || '  ');
  reset role;
  perform set_config('test.j1', j::text, false);
  r1 := pg_temp.reembolso(pg_temp.v('r1'));
  r2 := pg_temp.reembolso(pg_temp.v('r2'));

  perform pg_temp.ok((j->>'plan_date_id')::uuid = v_pd and (j->>'ya_cancelada')::boolean = false
                     and (j->>'reservas')::int = 3 and (j->>'personas')::int = 6
                     and (j->>'total_reembolso')::numeric = 500000 and j->>'motivo' = v_motivo,
                     'respuesta: 3 reservas, 6 personas, 500.000 a devolver y el motivo guardado');
  perform pg_temp.ok(json_array_length(j->'reembolsos') = 2
                     and exists (select 1 from json_array_elements(j->'reembolsos') e
                                  where (e->>'refund_id')::uuid = r1.id and e->>'estado' = 'pendiente'
                                    and (e->>'monto')::numeric = 200000
                                    and e->>'booking_codigo' = (select codigo from bookings where id = pg_temp.v('r1')))
                     and exists (select 1 from json_array_elements(j->'reembolsos') e
                                  where (e->>'refund_id')::uuid = r2.id and e->>'estado' = 'aprobado'
                                    and (e->>'monto')::numeric = 300000),
                     'respuesta: los 2 reembolsos con id, código, monto y estado (Wompi pendiente, simulado aprobado)');

  perform pg_temp.ok((select cancelada_at = now() and cancelada_por = pg_temp.uid('ecoandes@demo.com')
                             and motivo_cancelacion = v_motivo from plan_dates where id = v_pd),
                     'la fecha queda cancelada: cuándo, quién y el motivo recortado');
  perform pg_temp.ok((select count(*) = 3 from bookings
                       where plan_date_id = v_pd and estado = 'cancelada' and cancelled_at = now()
                         and cancelacion_origen = 'salida_cancelada' and motivo_cancelacion = v_motivo),
                     'las 3 reservas vivas quedan canceladas con origen salida_cancelada y el motivo');
  perform pg_temp.ok((select cancelacion_origen is null and motivo_cancelacion is null and cancelled_at < now()
                        from bookings where id = pg_temp.v('r0'))
                     and not exists (select 1 from refunds where booking_id = pg_temp.v('r0')),
                     'la reserva que el viajero ya había cancelado no se toca');

  perform pg_temp.ok(r1.monto = (select monto from payments where booking_id = pg_temp.v('r1'))
                     and r1.porcentaje = 100 and r1.origen = 'cancelacion' and r1.estado = 'pendiente'
                     and not r1.simulado and r1.referencia = 'RF-' || (select codigo from bookings where id = pg_temp.v('r1'))
                     and r1.payment_id = (select id from payments where booking_id = pg_temp.v('r1'))
                     and r1.wompi_transaction_id = (select provider_transaction_id from payments where booking_id = pg_temp.v('r1'))
                     and r1.motivo = 'La agencia canceló la salida: reembolso del 100 %',
                     'Wompi: reembolso del 100 % = monto del pago, origen cancelacion, pendiente, RF-<código>');
  perform pg_temp.ok((select estado = 'aprobado' from payments where booking_id = pg_temp.v('r1')),
                     'Wompi: el pago sigue aprobado hasta que Wompi apruebe el reembolso (lo hace T2)');
  perform pg_temp.ok(r2.monto = 300000 and r2.porcentaje = 100 and r2.origen = 'cancelacion' and r2.estado = 'aprobado'
                     and r2.simulado and (select estado = 'reembolsado' from payments where booking_id = pg_temp.v('r2')),
                     'simulado: reembolso del 100 % aprobado y el pago pasa a reembolsado');
  perform pg_temp.ok(not exists (select 1 from refunds where booking_id = pg_temp.v('r3'))
                     and (select estado = 'expirado' from payment_attempts where referencia = current_setting('test.ref_r3'))
                     and (select string_agg(estado, ',') = 'aprobado' from payment_attempts where booking_id = pg_temp.v('r1')),
                     'la pendiente se cancela sin cobro y su intento abierto pasa a expirado (el aprobado no cambia)');
  perform pg_temp.ok((select cupo_disponible = 10 and cupo_total = 10 from plan_dates where id = v_pd),
                     'cupos devueltos con tope: 5 + 6 = 11 → 10 (cupo_total)');
end $$;

-- 6. Vista previa de la fecha cancelada (alimenta «Reintentar reembolsos» del panel) --------------------------------
do $$
declare j json;
begin
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelar_salida(pg_temp.v('f1'));
  reset role;
  perform pg_temp.ok((j->>'cancelada')::boolean and j->>'motivo' = 'Lluvias fuertes cerraron la vía a Guatapé'
                     and json_array_length(j->'viajeros') = 3 and (j->>'personas')::int = 6
                     and (j->>'total_reembolso')::numeric = 500000 and (j->>'anticipo_entregado')::numeric = 52800,
                     'tras cancelar: cancelada, motivo, los mismos 3 viajeros, 500.000 y el anticipo');
  perform pg_temp.ok(exists (select 1 from json_array_elements(j->'viajeros') e
                              where e->>'nombre_corto' = 'Valentina G.' and e->>'estado' = 'cancelada'
                                and e->>'reembolso_estado' = 'pendiente' and (e->>'monto_pagado')::numeric = 200000)
                     and exists (select 1 from json_array_elements(j->'viajeros') e
                                  where e->>'nombre_corto' = 'Santiago M.' and e->>'reembolso_estado' = 'aprobado'
                                    and (e->>'monto_pagado')::numeric = 300000)
                     and exists (select 1 from json_array_elements(j->'viajeros') e
                                  where e->>'nombre_corto' = 'Camila O.' and e->>'estado' = 'cancelada'
                                    and e->>'reembolso_estado' is null),
                     'tras cancelar: el estado de cada reembolso (pendiente, aprobado, sin reembolso)');
end $$;

-- 7. Liquidaciones: el anticipo ya entregado se descuenta solo (OK-4 A, H5) --------------------------------------
select pg_temp.ok((select count(*) = 1 from public.candidatos_semana(current_date - 7, current_date + 30) c
                    where c.booking_id = pg_temp.v('r1') and c.tipo = 'ajuste' and c.bruto = -60000 and c.comision = -7200),
                  'candidatos_semana: ajuste = −anticipo (bruto −60.000, comisión −7.200) para la reserva con anticipo');
select pg_temp.ok(not exists (select 1 from public.candidatos_semana(current_date - 7, current_date + 30) c
                               where c.booking_id in (pg_temp.v('r1'), pg_temp.v('r2'), pg_temp.v('r3'))
                                 and c.tipo <> 'ajuste')
                  and not exists (select 1 from public.candidatos_semana(current_date - 7, current_date + 30) c
                                   where c.booking_id in (pg_temp.v('r2'), pg_temp.v('r3'))),
                  'ninguna retención ni servicio; sin anticipo vigente (anulado o sin pagar), ningún ítem');

-- 8. Idempotencia --------------------------------------------------------------------------------------------------
do $$
declare v_pd uuid := pg_temp.v('f1'); j1 json := current_setting('test.j1')::json; j json; v_antes text; r1 refunds;
begin
  v_antes := pg_temp.huella(v_pd);
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), 'x');
  reset role;
  perform pg_temp.ok((j->>'ya_cancelada')::boolean and (j->>'reservas')::int = 3 and (j->>'personas')::int = 6
                     and (j->>'total_reembolso')::numeric = 500000 and j->>'motivo' = j1->>'motivo',
                     'segunda llamada: ya_cancelada, mismos totales y el motivo nuevo (inválido) se ignora');
  perform pg_temp.ok((select count(*) = 2 from refunds r join bookings b on b.id = r.booking_id where b.plan_date_id = v_pd)
                     and pg_temp.huella(v_pd) = v_antes,
                     'segunda llamada: ninguna fila nueva en refunds y nada cambia (cupos, reservas, pagos, intentos)');
  perform pg_temp.ok(exists (select 1 from json_array_elements(j->'reembolsos') e
                              where (e->>'refund_id')::uuid = (pg_temp.reembolso(pg_temp.v('r1'))).id
                                and e->>'estado' = 'pendiente'),
                     'segunda llamada: devuelve el reembolso pendiente para que la Edge Function lo reanude');

  -- Wompi aprueba el reembolso (lo registra la Edge Function): el reintento lo devuelve aprobado y no duplica nada.
  set local role service_role;
  perform public.registrar_resultado_reembolso((pg_temp.reembolso(pg_temp.v('r1'))).id, 'aprobado', 'rf-wompi-1', '{}'::jsonb);
  j := public.cancelar_salida(v_pd, pg_temp.uid('admin@demo.com'), null);
  reset role;
  r1 := pg_temp.reembolso(pg_temp.v('r1'));
  perform pg_temp.ok((j->>'ya_cancelada')::boolean
                     and not exists (select 1 from json_array_elements(j->'reembolsos') e where e->>'estado' = 'pendiente')
                     and r1.estado = 'aprobado'
                     and (select estado = 'reembolsado' from payments where booking_id = pg_temp.v('r1'))
                     and (select count(*) = 2 from refunds r join bookings b on b.id = r.booking_id where b.plan_date_id = v_pd)
                     and (select cancelada_por = pg_temp.uid('ecoandes@demo.com') from plan_dates where id = v_pd),
                     'tercera llamada (del admin, sin motivo): todo aprobado, sin duplicados y la cancelación no cambia de autor');

  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, 'Otro motivo cualquiera')$q$, v_pd, pg_temp.uid('graffiti@demo.com')),
                            'NO_AUTORIZADO', 'el reintento también exige ser la dueña o el admin');
  reset role;
end $$;

-- 9. create_booking sobre la fecha cancelada ------------------------------------------------------------------------
do $$
declare v_pd uuid := pg_temp.v('f1'); v_cupo int; v_n bigint; v_ok uuid; v_partio uuid; j json;
begin
  select cupo_disponible into v_cupo from plan_dates where id = v_pd;
  select count(*) into v_n from bookings where plan_date_id = v_pd;
  perform pg_temp.como('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.create_booking(%L, 1)$q$, v_pd),
                            'FECHA_CANCELADA', 'create_booking sobre una fecha cancelada da FECHA_CANCELADA');
  reset role;
  perform pg_temp.ok((select cupo_disponible = v_cupo from plan_dates where id = v_pd)
                     and (select count(*) = v_n from bookings where plan_date_id = v_pd),
                     'el rechazo no toca cupos ni crea reservas');

  -- PRESERVE: una fecha futura normal se sigue reservando; una partida sigue dando FECHA_YA_SALIO; sin cupo, SIN_CUPO.
  v_ok := pg_temp.mk_fecha('ecoandes@demo.com', interval '4 days', 3);
  v_partio := pg_temp.mk_fecha('ecoandes@demo.com', interval '-1 minute');
  perform pg_temp.como('santiago@demo.com');
  set local role authenticated;
  j := public.create_booking(v_ok, 2);
  perform pg_temp.falla_con(format($q$select public.create_booking(%L, 2)$q$, v_partio),
                            'FECHA_YA_SALIO', 'PRESERVE: una salida que ya partió sigue dando FECHA_YA_SALIO');
  reset role;
  perform pg_temp.ok((j->>'cupos_restantes')::int = 1
                     and (select estado = 'pendiente_pago' and cancelacion_origen is null from bookings where id = (j->>'booking_id')::uuid),
                     'PRESERVE: reservar una fecha futura normal funciona (sin origen de cancelación)');
  perform pg_temp.como('viajero@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$select public.create_booking(%L, 2)$q$, v_ok),
                            'SIN_CUPO', 'PRESERVE: sin cupo sigue dando SIN_CUPO');
  reset role;
end $$;

-- 10. H7: un pago de la pendiente aprobado después de cancelar la salida se devuelve completo ---------------------
do $$
declare j json; r refunds;
begin
  set local role service_role;
  j := public.aplicar_resultado_pago(current_setting('test.ref_r3'), 'tx21-tarde', 'APPROVED', 10000000, 'CARD', '{}'::jsonb);
  reset role;
  select * into r from refunds where booking_id = pg_temp.v('r3');
  perform pg_temp.ok(j->>'resultado' = 'aprobado_tarde' and j->>'booking_estado' = 'cancelada'
                     and r.origen = 'pago_tardio' and r.porcentaje = 100 and r.monto = 100000 and r.estado = 'pendiente'
                     and not exists (select 1 from payments where booking_id = pg_temp.v('r3'))
                     and (select cancelacion_origen = 'salida_cancelada' from bookings where id = pg_temp.v('r3')),
                     'H7: el pago tardío de la pendiente queda aprobado_tarde con reembolso pago_tardio del 100 %');
end $$;

-- 11. La cancelación del viajero sobre una reserva que canceló la agencia no duplica nada -------------------------
do $$
declare j json; v_antes uuid := (pg_temp.reembolso(pg_temp.v('r1'))).id;
begin
  set local role service_role;
  j := public.cancelar_reserva(pg_temp.v('r1'), pg_temp.uid('viajero@demo.com'));
  reset role;
  perform pg_temp.ok((j->>'ya_cancelada')::boolean and (j->'reembolso'->>'refund_id')::uuid = v_antes
                     and (j->'reembolso'->>'porcentaje')::int = 100
                     and (select count(*) = 1 from refunds where booking_id = pg_temp.v('r1')),
                     'cancelar_reserva sobre una reserva de una salida cancelada devuelve el mismo reembolso (sin duplicar)');
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_reserva(%L, %L)$q$, pg_temp.v('r2'), pg_temp.uid('viajero@demo.com')),
                            'NO_ES_DUENO', 'PRESERVE: cancelar_reserva sigue exigiendo ser el dueño de la reserva');
  reset role;
end $$;

-- 12. El admin puede; una agencia con el RNT vencido también; motivos de 10 y 300 caracteres; fecha sin reservas ----
do $$
declare v_pd uuid; v_b uuid; j json;
begin
  -- F2: el admin cancela. Cupo desalineado hacia abajo (3 en vez de 8): suma las personas sin llegar al tope (3 + 2).
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '5 days');
  v_b := pg_temp.mk_reserva(v_pd, 'confirmada', 'santiago@demo.com', 'wompi', 2);
  update plan_dates set cupo_disponible = 3 where id = v_pd;
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('admin@demo.com'), 'Sin guías.');
  reset role;
  perform pg_temp.ok((j->>'reservas')::int = 1 and (j->>'total_reembolso')::numeric = 200000
                     and (select cancelada_por = pg_temp.uid('admin@demo.com') and motivo_cancelacion = 'Sin guías.'
                                 and cupo_disponible = 5 from plan_dates where id = v_pd)
                     and (pg_temp.reembolso(v_b)).estado = 'pendiente',
                     'el admin cancela (motivo de 10 caracteres justos); los cupos suman las personas (3 + 2 = 5)');
  perform set_config('test.f2', v_pd::text, false);

  -- F3: la agencia con el RNT vencido (ya no puede vender) igual puede cancelar su salida.
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '6 days');
  v_b := pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 1);
  perform pg_temp.como('');
  alter table agencies disable trigger agencies_guard_verification;
  update agencies set rnt_vigente_hasta = current_date - 1 where owner_user_id = pg_temp.uid('ecoandes@demo.com');
  perform pg_temp.ok(not public.agencia_habilitada((select id from agencies where owner_user_id = pg_temp.uid('ecoandes@demo.com'))),
                     'EcoAndes queda con el RNT vencido (no habilitada)');
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), rpad('Motivo largo', 300, '.'));
  reset role;
  perform pg_temp.ok((j->>'reservas')::int = 1
                     and (select char_length(motivo_cancelacion) = 300 from plan_dates where id = v_pd),
                     'una agencia con el RNT vencido puede cancelar (motivo de 300 caracteres justos)');
  update agencies set rnt_vigente_hasta = current_date + 200 where owner_user_id = pg_temp.uid('ecoandes@demo.com');
  alter table agencies enable trigger agencies_guard_verification;

  -- F9: una fecha sin reservas también se puede cancelar (el panel ofrece «Eliminar fecha», pero el servidor no lo exige).
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '7 days');
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), 'La agencia no tiene transporte');
  reset role;
  perform pg_temp.ok((j->>'reservas')::int = 0 and (j->>'personas')::int = 0 and (j->>'total_reembolso')::numeric = 0
                     and json_array_length(j->'reembolsos') = 0
                     and (select cancelada_at is not null and cupo_disponible = 10 from plan_dates where id = v_pd),
                     'una fecha sin reservas se cancela con 0 reservas, 0 personas y ningún reembolso');
end $$;

-- 13. Solo antes de la salida -----------------------------------------------------------------------------------
do $$
declare v_pd uuid; v_b uuid; v_antes text; j json;
begin
  -- Salió hace 1 minuto.
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '-1 minute');
  v_b := pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 2);
  v_antes := pg_temp.huella(v_pd);
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, 'Lluvias fuertes en la vía')$q$, v_pd, pg_temp.uid('ecoandes@demo.com')),
                            'FECHA_YA_SALIO', 'una salida que partió hace 1 minuto no se cancela');
  reset role;
  perform pg_temp.ok(pg_temp.huella(v_pd) = v_antes, 'el rechazo por salida partida no deja rastro');
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelar_salida(v_pd);
  reset role;
  perform pg_temp.ok((j->>'ya_partio')::boolean, 'la vista previa marca ya_partio tras la salida');

  -- Sale exactamente ahora.
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '0');
  perform pg_temp.mk_reserva(v_pd, 'pendiente_pago', 'viajero@demo.com');
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, 'Lluvias fuertes en la vía')$q$, v_pd, pg_temp.uid('ecoandes@demo.com')),
                            'FECHA_YA_SALIO', 'con la salida = ahora tampoco se cancela');
  reset role;

  -- El plan dice que sale en 2 días, pero una reserva viva tiene la salida congelada en el pasado.
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '2 days');
  v_b := pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 2);
  update bookings set salida_at = now() - interval '1 minute' where id = v_b;
  set local role service_role;
  perform pg_temp.falla_con(format($q$select public.cancelar_salida(%L, %L, 'Lluvias fuertes en la vía')$q$, v_pd, pg_temp.uid('ecoandes@demo.com')),
                            'FECHA_YA_SALIO', 'una reserva viva cuya salida congelada ya pasó también bloquea la cancelación');
  reset role;
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelar_salida(v_pd);
  reset role;
  perform pg_temp.ok((j->>'ya_partio')::boolean, 'la vista previa también lo marca ya_partio');

  -- Sale en 1 minuto: todavía se cancela.
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '1 minute');
  perform pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 2);
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), 'Lluvias fuertes en la vía');
  reset role;
  perform pg_temp.ok((j->>'reservas')::int = 1, 'a 1 minuto de la salida todavía se cancela');

  -- Reintento sobre una salida ya cancelada cuya fecha ya pasó: sigue siendo idempotente (para reanudar reembolsos).
  v_pd := pg_temp.v('f2');
  update plan_dates set fecha = fecha - 30 where id = v_pd;
  update bookings set salida_at = salida_at - interval '30 days' where plan_date_id = v_pd;
  set local role service_role;
  j := public.cancelar_salida(v_pd, pg_temp.uid('ecoandes@demo.com'), null);
  reset role;
  perform pg_temp.ok((j->>'ya_cancelada')::boolean and json_array_length(j->'reembolsos') = 1
                     and j->'reembolsos'->0->>'estado' = 'pendiente',
                     'el reintento después de la salida devuelve el reembolso pendiente (idempotente)');
end $$;

-- 14. Guardia: la agencia no maneja la cancelación por escritura directa -------------------------------------------
do $$
declare v_viva uuid; v_plan uuid; v_cancelada uuid := pg_temp.v('f1');
begin
  v_viva := pg_temp.mk_fecha('ecoandes@demo.com', interval '8 days');
  select plan_id into v_plan from plan_dates where id = v_viva;
  perform set_config('test.viva', v_viva::text, false);
  perform pg_temp.como('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.falla_con(format($q$update plan_dates set cancelada_at = now(), motivo_cancelacion = 'Cancelada a mano por la agencia' where id = %L$q$, v_viva),
                            'NO_AUTORIZADO', 'la dueña no puede poner cancelada_at por update (sin reembolsos)');
  perform pg_temp.falla_con(format($q$update plan_dates set cancelada_por = %L where id = %L$q$, pg_temp.uid('ecoandes@demo.com'), v_viva),
                            'NO_AUTORIZADO', 'ni cancelada_por');
  perform pg_temp.falla_con(format($q$insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible, cancelada_at, motivo_cancelacion)
                                      values (%L, current_date + 40, 5, 5, now(), 'Nace cancelada para engañar')$q$, v_plan),
                            'NO_AUTORIZADO', 'la dueña no puede insertar una fecha ya cancelada');
  perform pg_temp.falla_con(format($q$update plan_dates set cancelada_at = null, cancelada_por = null, motivo_cancelacion = null where id = %L$q$, v_cancelada),
                            'NO_AUTORIZADO', 'la dueña no puede quitar la cancelación');
  perform pg_temp.falla_con(format($q$update plan_dates set motivo_cancelacion = 'Otro motivo distinto al original' where id = %L$q$, v_cancelada),
                            'NO_AUTORIZADO', 'ni cambiar el motivo');
  perform pg_temp.falla_con(format($q$update plan_dates set cupo_total = 20, cupo_disponible = 20 where id = %L$q$, v_cancelada),
                            'FECHA_CANCELADA', 'la dueña no puede cambiar cupo_total de una fecha cancelada');
  perform pg_temp.falla_con(format($q$update plan_dates set fecha = fecha + 1 where id = %L$q$, v_cancelada),
                            'FECHA_CANCELADA', 'ni moverla de día');
  -- PRESERVE: lo demás de sus fechas lo sigue manejando ella.
  perform pg_temp.ok(pg_temp.filas(format($q$update plan_dates set cupo_total = 12, cupo_disponible = 12 where id = %L$q$, v_viva)) = 1,
                     'PRESERVE: la dueña sigue cambiando los cupos de una fecha viva');
  perform pg_temp.ok(pg_temp.filas(format($q$insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible) values (%L, current_date + 41, 5, 5)$q$, v_plan)) = 1,
                     'PRESERVE: la dueña sigue creando fechas');
  perform pg_temp.ok(pg_temp.filas(format($q$delete from plan_dates where plan_id = %L and fecha = current_date + 41$q$, v_plan)) = 1,
                     'PRESERVE: la dueña sigue eliminando fechas sin reservas');
  reset role;
  perform pg_temp.ok((select cancelada_at is null and cupo_total = 12 from plan_dates where id = v_viva)
                     and (select cancelada_at = now() and cupo_total = 10 from plan_dates where id = v_cancelada),
                     'las fechas quedan como estaban (la viva sin cancelar, la cancelada intacta)');
end $$;

-- El check de la tabla (también para postgres y service_role): cancelación completa y motivo de 10 a 300.
select pg_temp.falla_con(format($q$update plan_dates set cancelada_at = now() where id = %L$q$, current_setting('test.viva')),
                         'plan_dates_cancelacion_completa', 'una cancelación sin motivo viola el check');
select pg_temp.falla_con(format($q$update plan_dates set cancelada_at = now(), motivo_cancelacion = '  corto   ' where id = %L$q$, current_setting('test.viva')),
                         'plan_dates_cancelacion_completa', 'un motivo de menos de 10 caracteres (recortado) viola el check');
select pg_temp.falla_con(format($q$update plan_dates set motivo_cancelacion = 'Motivo sin fecha de cancelación' where id = %L$q$, current_setting('test.viva')),
                         'plan_dates_cancelacion_completa', 'un motivo sin cancelada_at viola el check');
select pg_temp.falla_con(format($q$update bookings set cancelacion_origen = 'agencia' where id = %L$q$, current_setting('test.r0')),
                         'bookings_cancelacion_origen_check', 'cancelacion_origen solo admite viajero, vencimiento o salida_cancelada');

-- 15. PRESERVE: la cancelación del viajero en una fecha normal funciona como en 0008 -------------------------------
do $$
declare v_pd uuid; v_b uuid; j json;
begin
  v_pd := pg_temp.mk_fecha('ecoandes@demo.com', interval '10 days');
  v_b := pg_temp.mk_reserva(v_pd, 'confirmada', 'viajero@demo.com', 'wompi', 2);
  perform pg_temp.como('viajero@demo.com');
  set local role authenticated;
  j := public.vista_previa_cancelacion(v_b);
  reset role;
  perform pg_temp.ok((j->>'porcentaje')::int = 100 and (j->>'monto')::numeric = 200000,
                     'PRESERVE: la vista previa del viajero sigue dando 100 % (200.000)');
  set local role service_role;
  j := public.cancelar_reserva(v_b, pg_temp.uid('viajero@demo.com'));
  reset role;
  perform pg_temp.ok(j->>'estado' = 'cancelada' and (j->'reembolso'->>'porcentaje')::int = 100
                     and (j->>'ya_cancelada')::boolean = false
                     and (select cancelacion_origen is null and motivo_cancelacion is null from bookings where id = v_b)
                     and (select cupo_disponible = 10 and cancelada_at is null from plan_dates where id = v_pd),
                     'PRESERVE: el viajero cancela con su política; la fecha sigue viva y sin origen de agencia');
end $$;

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0021_salida_cancelada'
