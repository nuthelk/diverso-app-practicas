-- Pruebas de la migración 0028 (compradores de un plan para la página del plan del panel):
--   * compradores_plan(uuid): TODAS las reservas del plan (cualquier estado), SOLO si el plan es de la agencia de quien
--     llama (auth.uid()). Nombre corto, nunca el nombre completo; comision y saldo_agencia son los de agency_sales;
--     datos_disponibles solo para confirmada y para completada con la salida de hace 30 días o menos (fecha de
--     Bogotá; exactamente 30 días atrás cuenta, 31 no); orden fecha desc, created_at desc.
--   * datos_comprador(uuid): nombre, documento, fecha de nacimiento, teléfono y correo del comprador, solo de reservas
--     con datos disponibles de salidas propias; todo lo demás lanza DATOS_NO_DISPONIBLES. Nunca foto_path.
--   * comprador_con_datos(estado, fecha): la regla única de las dos anteriores; interna, nadie la ejecuta directo.
--   * Otra agencia y un viajero: cero filas / DATOS_NO_DISPONIBLES; anon sin permiso; permisos y security definer.
-- Fixtures propios (planes, fechas, reservas y pagos creados aquí; datos de los viajeros cambiados dentro de la
-- transacción). Uso (sobre la BD local ya migrada; NO requiere db reset):
--   (echo "begin;"; cat supabase/tests/0028_compradores_plan.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.como(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
select set_config('test.uid_' || md5(e), (select id::text from auth.users where email = e), false)
  from unnest(array['ecoandes@demo.com', 'patrimonio@demo.com', 'viajero@demo.com',
                    'andres@demo.com', 'camila@demo.com', 'daniela@demo.com', 'esteban@demo.com',
                    'santiago@demo.com', 'juandavid@demo.com', 'mariana@demo.com', 'laura@demo.com',
                    'sebastian@demo.com']) e;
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
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

-- Plan (borrador: no todas las agencias demo están verificadas) de la agencia cuyo dueño es p_dueno.
create or replace function pg_temp.mk_plan(p_dueno text, p_titulo text) returns uuid language plpgsql as $$
declare v_plan uuid;
begin
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado)
  values ((select id from agencies where owner_user_id = pg_temp.uid(p_dueno)), p_titulo, 'Guatapé', 'aventura',
          100000, 'borrador')
  returning id into v_plan;
  return v_plan;
end $$;

create or replace function pg_temp.mk_fecha(p_plan uuid, p_dias int) returns uuid language plpgsql as $$
declare v_pd uuid;
begin
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (p_plan, (now() at time zone 'America/Bogota')::date + p_dias, 20, 20) returning id into v_pd;
  return v_pd;
end $$;

-- Reserva de un viajero con sus datos personales (cambiados dentro de la transacción) y el estado pedido; las
-- pagadas (confirmada y completada) llevan un pago aprobado con el método dado.
create or replace function pg_temp.mk_reserva(p_clave text, p_pd uuid, p_viajero text, p_nombre text, p_pax int,
                                              p_estado public.booking_status, p_hace_dias int,
                                              p_metodo public.payment_method default null) returns uuid
language plpgsql as $$
declare v_id uuid;
begin
  update profiles
     set nombre = p_nombre, telefono = '3001234567', tipo_documento = 'cc',
         numero_documento = upper(replace(p_clave, '_', '')) || '12345', fecha_nacimiento = date '1990-05-17'
   where id = pg_temp.uid(p_viajero);
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado, created_at)
  values ('T28-' || p_clave, p_pd, pg_temp.uid(p_viajero), p_pax, 100000 * p_pax, p_estado,
          now() - p_hace_dias * interval '1 day')
  returning id into v_id;
  if p_metodo is not null then
    insert into payments (booking_id, metodo, estado, monto, referencia)
    values (v_id, p_metodo, 'aprobado', 100000 * p_pax, 'T28-REF-' || p_clave);
  end if;
  perform set_config('test.' || p_clave, v_id::text, false);
  return v_id;
end $$;

-- Cuántas filas hay antes de llamar a las funciones (para comprobar que no cambian nada).
select set_config('test.bookings_antes', (select count(*) from bookings)::text, false);
select set_config('test.profiles_antes', (select count(*) from profiles)::text, false);

-- 0. Existen, con la forma pedida: security definer, search_path fijo, solo authenticated ----------------------------
select pg_temp.ok((select p.prosecdef and p.provolatile = 's' and p.proconfig::text like '%search_path=%'
                     from pg_proc p where p.oid = 'public.compradores_plan(uuid)'::regprocedure),
                  'compradores_plan es security definer, stable y con search_path fijo');
select pg_temp.ok((select p.prosecdef and p.proconfig::text like '%search_path=%'
                     from pg_proc p where p.oid = 'public.datos_comprador(uuid)'::regprocedure),
                  'datos_comprador es security definer y con search_path fijo');
select pg_temp.ok(has_function_privilege('authenticated', 'public.compradores_plan(uuid)', 'execute')
                  and has_function_privilege('authenticated', 'public.datos_comprador(uuid)', 'execute'),
                  'authenticated puede ejecutar ambas');
select pg_temp.ok(not has_function_privilege('anon', 'public.compradores_plan(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.datos_comprador(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.compradores_plan(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.datos_comprador(uuid)', 'execute'),
                  'anon y service_role no pueden ejecutarlas');
select pg_temp.ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                               where p.oid in ('public.compradores_plan(uuid)'::regprocedure,
                                               'public.datos_comprador(uuid)'::regprocedure)
                                 and a.grantee = 0),
                  'ninguna está concedida a PUBLIC');
select pg_temp.ok((select p.proargnames::text from pg_proc p where p.oid = 'public.compradores_plan(uuid)'::regprocedure)
                  = '{p_plan_id,booking_id,codigo,plan_date_id,fecha,nombre_corto,pax,monto_total,comision,saldo_agencia,estado,metodo,created_at,datos_disponibles}',
                  'compradores_plan devuelve las 13 columnas del contrato');
select pg_temp.ok((select p.proargnames::text from pg_proc p where p.oid = 'public.datos_comprador(uuid)'::regprocedure)
                  = '{p_booking_id,booking_id,nombre,tipo_documento,numero_documento,fecha_nacimiento,telefono,correo}',
                  'datos_comprador devuelve booking_id, nombre, documento, nacimiento, teléfono y correo');
select pg_temp.ok(not exists (select 1 from pg_proc p, unnest(p.proargnames) n
                               where p.oid in ('public.compradores_plan(uuid)'::regprocedure,
                                               'public.datos_comprador(uuid)'::regprocedure)
                                 and n ~* 'foto|photo|viajero_id|user_id'),
                  'ninguna columna es la foto ni un id de usuario');

select pg_temp.ok((select p.provolatile = 's' and p.proconfig::text like '%search_path=%' and not p.prosecdef
                     from pg_proc p where p.oid = 'public.comprador_con_datos(public.booking_status, date)'::regprocedure),
                  'comprador_con_datos es stable, con search_path fijo y sin security definer');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.comprador_con_datos(public.booking_status, date)', 'execute')
                  and not has_function_privilege('anon', 'public.comprador_con_datos(public.booking_status, date)', 'execute')
                  and not has_function_privilege('service_role', 'public.comprador_con_datos(public.booking_status, date)', 'execute')
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid = 'public.comprador_con_datos(public.booking_status, date)'::regprocedure
                                     and a.grantee = 0),
                  'la regla no es invocable por authenticated, anon, service_role ni PUBLIC');
-- La regla, directa (como postgres): confirmada siempre; completada solo con la salida de hace 30 días o menos.
select pg_temp.ok(public.comprador_con_datos('confirmada', date '2000-01-01')
                  and public.comprador_con_datos('completada', (now() at time zone 'America/Bogota')::date + 5)
                  and public.comprador_con_datos('completada', (now() at time zone 'America/Bogota')::date)
                  and public.comprador_con_datos('completada', (now() at time zone 'America/Bogota')::date - 30)
                  and not public.comprador_con_datos('completada', (now() at time zone 'America/Bogota')::date - 31)
                  and not public.comprador_con_datos('pendiente_pago', (now() at time zone 'America/Bogota')::date)
                  and not public.comprador_con_datos('cancelada', (now() at time zone 'America/Bogota')::date),
                  'regla: confirmada siempre; completada con 0 y 30 días sí, 31 no; pendiente_pago y cancelada nunca');

-- 1. Fixtures -------------------------------------------------------------------------------------------------------
-- Plan A (ecoandes) con dos fechas; plan B (patrimonio) con una. Orden esperado en A: fecha desc, created_at desc.
select set_config('test.planA', pg_temp.mk_plan('ecoandes@demo.com', 'TEST Compradores A')::text, false);
select set_config('test.planB', pg_temp.mk_plan('patrimonio@demo.com', 'TEST Compradores B')::text, false);
select set_config('test.pdA1', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 30)::text, false);
select set_config('test.pdA2', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 10)::text, false);
select set_config('test.pdB1', pg_temp.mk_fecha(current_setting('test.planB')::uuid, 30)::text, false);
-- Plan C (ecoandes), salidas ya hechas: la ventana de 30 días tras el viaje para las completadas.
select set_config('test.planC', pg_temp.mk_plan('ecoandes@demo.com', 'TEST Compradores C')::text, false);
select set_config('test.pdC10', pg_temp.mk_fecha(current_setting('test.planC')::uuid, -10)::text, false);
select set_config('test.pdC30', pg_temp.mk_fecha(current_setting('test.planC')::uuid, -30)::text, false);
select set_config('test.pdC31', pg_temp.mk_fecha(current_setting('test.planC')::uuid, -31)::text, false);
select set_config('test.pdC40', pg_temp.mk_fecha(current_setting('test.planC')::uuid, -40)::text, false);

select pg_temp.mk_reserva('a_pend', current_setting('test.pdA1')::uuid, 'andres@demo.com', 'Laura Vélez', 2, 'pendiente_pago', 4);
select pg_temp.mk_reserva('a_conf', current_setting('test.pdA1')::uuid, 'camila@demo.com', 'Andrés Felipe Muñoz Gil', 3, 'confirmada', 3, 'pse');
select pg_temp.mk_reserva('a_canc', current_setting('test.pdA1')::uuid, 'daniela@demo.com', 'Carolina Restrepo', 1, 'cancelada', 2);
select pg_temp.mk_reserva('a_comp', current_setting('test.pdA1')::uuid, 'esteban@demo.com', 'Juan David Zapata', 2, 'completada', 1, 'nequi');
select pg_temp.mk_reserva('a_otra', current_setting('test.pdA2')::uuid, 'santiago@demo.com', 'Santiago Gaviria', 4, 'confirmada', 9, 'tarjeta');
select pg_temp.mk_reserva('b_conf', current_setting('test.pdB1')::uuid, 'viajero@demo.com', 'Mariana Ochoa', 2, 'confirmada', 1, 'pse');
select pg_temp.mk_reserva('c_10', current_setting('test.pdC10')::uuid, 'juandavid@demo.com', 'Valeria Ospina Cano', 2, 'completada', 15, 'pse');
select pg_temp.mk_reserva('c_30', current_setting('test.pdC30')::uuid, 'mariana@demo.com', 'Felipe Londoño Mesa', 1, 'completada', 40, 'nequi');
select pg_temp.mk_reserva('c_31', current_setting('test.pdC31')::uuid, 'laura@demo.com', 'Sofía Herrera Pino', 1, 'completada', 41, 'tarjeta');
select pg_temp.mk_reserva('c_40', current_setting('test.pdC40')::uuid, 'sebastian@demo.com', 'Tomás Arango Ruiz', 1, 'confirmada', 50, 'pse');

-- Comisión de la agencia A: la de agency_sales (la que la agencia ve en Ventas), tomada con permisos de postgres.
select set_config('test.pct', (select comision_pct::text from agencies where owner_user_id = pg_temp.uid('ecoandes@demo.com')), false);

-- 2. La dueña del plan ve a todos los compradores ------------------------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid)) = 5,
                  'ecoandes recibe las 5 reservas del plan, en cualquiera de los cuatro estados');
select pg_temp.ok((select array_agg(distinct estado order by estado) from public.compradores_plan(current_setting('test.planA')::uuid))
                  = array['pendiente_pago', 'confirmada', 'cancelada', 'completada']::public.booking_status[],
                  'aparecen pendiente_pago, confirmada, cancelada y completada');
select pg_temp.ok((select array_agg(codigo order by ord) from (
                     select codigo, row_number() over () ord from public.compradores_plan(current_setting('test.planA')::uuid)) r)
                  = array['T28-a_comp', 'T28-a_canc', 'T28-a_conf', 'T28-a_pend', 'T28-a_otra'],
                  'orden: fecha desc y, dentro de la fecha, created_at desc');
select pg_temp.ok((select nombre_corto from public.compradores_plan(current_setting('test.planA')::uuid)
                    where booking_id = current_setting('test.a_pend')::uuid) = 'Laura V.'
                  and (select nombre_corto from public.compradores_plan(current_setting('test.planA')::uuid)
                        where booking_id = current_setting('test.a_conf')::uuid) = 'Andrés G.'
                  and (select nombre_corto from public.compradores_plan(current_setting('test.planA')::uuid)
                        where booking_id = current_setting('test.a_canc')::uuid) = 'Carolina R.',
                  'solo el nombre corto, con la regla de siempre');
select pg_temp.ok(not exists (select 1 from public.compradores_plan(current_setting('test.planA')::uuid) c
                               where (to_jsonb(c) - 'created_at')::text ~* 'Vélez|Muñoz|Restrepo|Zapata|Gaviria|3001234567|@|demo\.com|12345'),
                  'la fila serializada no trae nombre completo, teléfono, correo ni documento');
select pg_temp.ok((select datos_disponibles from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_conf')::uuid)
                  and (select datos_disponibles from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_comp')::uuid)
                  and (select datos_disponibles from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_otra')::uuid)
                  and not (select datos_disponibles from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_pend')::uuid)
                  and not (select datos_disponibles from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_canc')::uuid),
                  'datos_disponibles solo para confirmada y completada');
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid) c
                     join public.agency_sales s on s.booking_id = c.booking_id
                    where c.comision = s.comision and c.saldo_agencia = s.saldo_agencia and c.fecha = s.fecha
                      and c.monto_total = s.monto_total and c.pax = s.pax and c.codigo = s.codigo
                      and c.created_at = s.created_at and c.metodo is not distinct from s.metodo) = 5,
                  'comision, saldo_agencia, fecha, monto, pax, código, created_at y metodo coinciden con agency_sales en las 5');
select pg_temp.ok((select comision from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_conf')::uuid)
                  = round(300000 * current_setting('test.pct')::numeric / 100, 2)
                  and (select saldo_agencia from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_conf')::uuid)
                  = round(300000 - 300000 * current_setting('test.pct')::numeric / 100, 2),
                  'comisión y saldo de una reserva de 300000 con la comisión de la agencia');
select pg_temp.ok((select metodo from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_conf')::uuid) = 'pse'
                  and (select metodo from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_comp')::uuid) = 'nequi'
                  and (select metodo from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_pend')::uuid) is null,
                  'metodo del pago; null si la reserva no tiene pago');
select pg_temp.ok((select plan_date_id from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_otra')::uuid) = current_setting('test.pdA2')::uuid
                  and (select fecha from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_otra')::uuid) = (now() at time zone 'America/Bogota')::date + 10
                  and (select pax from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_otra')::uuid) = 4
                  and (select monto_total from public.compradores_plan(current_setting('test.planA')::uuid) where booking_id = current_setting('test.a_otra')::uuid) = 400000,
                  'plan_date_id, fecha, pax y monto_total de la reserva');
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planB')::uuid)) = 0
                  and (select count(*) from public.compradores_plan(gen_random_uuid())) = 0
                  and (select count(*) from public.compradores_plan(null)) = 0,
                  'el plan de otra agencia, uno inexistente y nulo devuelven 0 filas');
select pg_temp.ok((select datos_disponibles from public.compradores_plan(current_setting('test.planC')::uuid) where booking_id = current_setting('test.c_10')::uuid)
                  and (select datos_disponibles from public.compradores_plan(current_setting('test.planC')::uuid) where booking_id = current_setting('test.c_30')::uuid)
                  and not (select datos_disponibles from public.compradores_plan(current_setting('test.planC')::uuid) where booking_id = current_setting('test.c_31')::uuid)
                  and (select datos_disponibles from public.compradores_plan(current_setting('test.planC')::uuid) where booking_id = current_setting('test.c_40')::uuid),
                  'datos_disponibles: completada de hace 10 y 30 días sí, de hace 31 no; confirmada antigua sí');
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planC')::uuid)) = 4
                  and (select nombre_corto from public.compradores_plan(current_setting('test.planC')::uuid)
                        where booking_id = current_setting('test.c_31')::uuid) = 'Sofía P.'
                  and not exists (select 1 from public.compradores_plan(current_setting('test.planC')::uuid) c
                                   where (to_jsonb(c) - 'created_at')::text ~* 'Herrera|Ospina|Londoño|Arango|3001234567|@|demo\.com|12345'),
                  'la completada fuera de plazo sigue en la lista, solo con nombre corto');

-- 3. datos_comprador: la dueña ve los datos completos de las pagadas ------------------------------------------------
select pg_temp.ok((select nombre = 'Andrés Felipe Muñoz Gil' and tipo_documento = 'cc' and numero_documento = 'ACONF12345'
                          and fecha_nacimiento = date '1990-05-17' and telefono = '3001234567'
                          and correo = 'camila@demo.com' and booking_id = current_setting('test.a_conf')::uuid
                     from public.datos_comprador(current_setting('test.a_conf')::uuid)),
                  'confirmada: nombre completo, documento, nacimiento, teléfono y correo de auth.users');
select pg_temp.ok((select nombre = 'Juan David Zapata' and numero_documento = 'ACOMP12345' and correo = 'esteban@demo.com'
                          and fecha_nacimiento = date '1990-05-17' and telefono = '3001234567'
                     from public.datos_comprador(current_setting('test.a_comp')::uuid)),
                  'completada: los datos completos también');
select pg_temp.ok((select count(*) from public.datos_comprador(current_setting('test.a_otra')::uuid)) = 1,
                  'una sola fila por reserva');
select pg_temp.ok((select nombre = 'Valeria Ospina Cano' and correo = 'juandavid@demo.com' and numero_documento = 'C1012345'
                     from public.datos_comprador(current_setting('test.c_10')::uuid)),
                  'completada de hace 10 días: datos completos');
select pg_temp.ok((select nombre = 'Felipe Londoño Mesa' and correo = 'mariana@demo.com'
                     from public.datos_comprador(current_setting('test.c_30')::uuid)),
                  'completada de hace exactamente 30 días: datos completos');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.c_31')),
                         'DATOS_NO_DISPONIBLES', 'completada de hace 31 días: DATOS_NO_DISPONIBLES');
select pg_temp.ok((select nombre = 'Tomás Arango Ruiz' and correo = 'sebastian@demo.com'
                     from public.datos_comprador(current_setting('test.c_40')::uuid)),
                  'confirmada de hace 40 días: datos completos (el plazo es solo de completadas)');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_pend')),
                         'DATOS_NO_DISPONIBLES', 'pendiente_pago: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_canc')),
                         'DATOS_NO_DISPONIBLES', 'cancelada: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con($q$select * from public.datos_comprador(gen_random_uuid())$q$,
                         'DATOS_NO_DISPONIBLES', 'una reserva que no existe: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con($q$select * from public.datos_comprador(null)$q$,
                         'DATOS_NO_DISPONIBLES', 'nulo: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.b_conf')),
                         'DATOS_NO_DISPONIBLES', 'confirmada de otra agencia: DATOS_NO_DISPONIBLES');
select pg_temp.ok(not exists (select 1 from public.datos_comprador(current_setting('test.a_conf')::uuid) d,
                                   jsonb_object_keys(to_jsonb(d)) k
                               where k not in ('booking_id', 'nombre', 'tipo_documento', 'numero_documento',
                                               'fecha_nacimiento', 'telefono', 'correo')),
                  'la fila serializada solo trae las 7 columnas, sin foto_path');
reset role;

-- 4. Otra agencia: cero filas y el mismo error ----------------------------------------------------------------------
select pg_temp.como('patrimonio@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid)) = 0,
                  'otra agencia recibe 0 filas del plan de ecoandes');
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planB')::uuid)) = 1
                  and (select nombre_corto from public.compradores_plan(current_setting('test.planB')::uuid)) = 'Mariana O.',
                  'la otra agencia sí recibe lo suyo');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_conf')),
                         'DATOS_NO_DISPONIBLES', 'otra agencia: DATOS_NO_DISPONIBLES para una confirmada ajena');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_comp')),
                         'DATOS_NO_DISPONIBLES', 'otra agencia: DATOS_NO_DISPONIBLES para una completada ajena');
select pg_temp.ok((select nombre from public.datos_comprador(current_setting('test.b_conf')::uuid)) = 'Mariana Ochoa',
                  'la otra agencia sí ve los datos de su propia reserva pagada');
reset role;

-- 5. Un viajero (incluso quien reservó) y una sesión sin usuario: nada ----------------------------------------------
select pg_temp.como('camila@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid)) = 0,
                  'un viajero recibe 0 filas');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_conf')),
                         'DATOS_NO_DISPONIBLES', 'un viajero no obtiene ni sus propios datos por esta vía');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set local role authenticated;
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid)) = 0,
                  'authenticated sin usuario en el token recibe 0 filas');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_conf')),
                         'DATOS_NO_DISPONIBLES', 'authenticated sin usuario en el token: DATOS_NO_DISPONIBLES');
reset role;

-- 6. anon: sin permiso ----------------------------------------------------------------------------------------------
set local role anon;
select pg_temp.falla_con($q$select * from public.compradores_plan(gen_random_uuid())$q$, 'permission denied',
                         'anon no puede ejecutar compradores_plan');
select pg_temp.falla_con($q$select * from public.datos_comprador(gen_random_uuid())$q$, 'permission denied',
                         'anon no puede ejecutar datos_comprador');
reset role;

set local role authenticated;
select pg_temp.falla_con($q$select public.comprador_con_datos('confirmada', current_date)$q$, 'permission denied',
                         'authenticated no puede ejecutar comprador_con_datos');
reset role;
set local role anon;
select pg_temp.falla_con($q$select public.comprador_con_datos('confirmada', current_date)$q$, 'permission denied',
                         'anon no puede ejecutar comprador_con_datos');
reset role;

-- 6b. Identidad solo por request.jwt.claims (JSON), viajero con su reserva pagada en otra agencia y error exacto -----
select set_config('request.jwt.claim.sub', '', false);
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.uid('patrimonio@demo.com'))::text, false);
set local role authenticated;
select pg_temp.ok((select count(*) from public.compradores_plan(current_setting('test.planA')::uuid)) = 0,
                  'otra agencia identificada por request.jwt.claims recibe 0 filas');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.a_conf')),
                         'DATOS_NO_DISPONIBLES', 'otra agencia identificada por request.jwt.claims: DATOS_NO_DISPONIBLES');
reset role;
select set_config('request.jwt.claims', '', false);
select pg_temp.como('viajero@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.b_conf')),
                         'DATOS_NO_DISPONIBLES', 'el viajero no lee su propia reserva pagada de otra agencia por esta vía');
do $$
begin
  perform * from public.datos_comprador(gen_random_uuid());
  raise exception 'FALLA: datos_comprador no lanzó error para una reserva inexistente';
exception when others then
  if sqlerrm <> 'DATOS_NO_DISPONIBLES' or sqlstate <> 'P0001' then
    raise exception 'FALLA: se esperaba P0001 DATOS_NO_DISPONIBLES y llegó % %', sqlstate, sqlerrm;
  end if;
end $$;
reset role;

-- 7. Llamarlas no cambia datos --------------------------------------------------------------------------------------
select pg_temp.ok((select count(*) from bookings) = current_setting('test.bookings_antes')::int + 10
                  and (select count(*) from profiles) = current_setting('test.profiles_antes')::int,
                  'tras las llamadas hay solo las 10 reservas de las fixtures y ningún perfil nuevo o borrado');
select pg_temp.ok((select nombre from profiles where id = pg_temp.uid('camila@demo.com')) = 'Andrés Felipe Muñoz Gil'
                  and (select estado from bookings where id = current_setting('test.a_conf')::uuid) = 'confirmada',
                  'perfiles y reservas siguen como se crearon');

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0028_compradores_plan'
