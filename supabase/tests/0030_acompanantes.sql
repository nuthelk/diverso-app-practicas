-- Pruebas de las migraciones 0029 y 0030 (datos de los acompañantes al comprar un plan para varias personas):
--   * 0029: `rc` (Registro civil) es un valor de document_type.
--   * profiles.celular_emergencia: celular colombiano (10 dígitos) o internacional (+ y 8 a 15 dígitos).
--   * guardar_acompanantes(booking, acompañantes jsonb, autorización): solo quien reservó, solo una reserva pendiente y
--     vigente, exactamente pax - 1 acompañantes, cada uno con nombre completo, nacimiento, documento, celular y
--     emergencia válidos (menores: celular opcional, `rc` en vez de `cc`; la edad es la de la fecha de la salida) y la
--     declaración marcada si pax > 1. Reemplaza el conjunto anterior y guarda la fecha de la declaración. Un rechazo
--     no cambia lo guardado.
--   * crear_intento_pago: PERFIL_INCOMPLETO (comprador sin nacimiento, documento, celular o emergencia) y
--     ACOMPANANTES_INCOMPLETOS (faltan acompañantes o la declaración), después de los códigos de siempre.
--   * viajeros_reserva(booking): para la agencia dueña de la salida, con la regla de `datos_comprador` (confirmada, o
--     completada hasta 30 días después de la salida; todo lo demás DATOS_NO_DISPONIBLES): quien compra (orden 0, con
--     correo) y los acompañantes, sin foto.
--   * booking_companions: RLS (el comprador lee los suyos; nadie más; nadie escribe directo) y se borran con la reserva
--     y cuando la reserva queda anónima (0022).
--   * version_documentos_legales() = 'v4-2026-12'.
-- Fixtures propios (planes, fechas y reservas creados aquí; datos de los viajeros cambiados dentro de la transacción).
-- Uso (sobre la BD local ya migrada; NO requiere db reset):
--   (echo "begin;"; cat supabase/tests/0030_acompanantes.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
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

create or replace function pg_temp.hoy() returns date language sql as $$ select (now() at time zone 'America/Bogota')::date $$;

-- Plan (borrador: no todas las agencias demo están verificadas) y fecha, a p_dias de hoy.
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
  values (p_plan, pg_temp.hoy() + p_dias, 20, 20) returning id into v_pd;
  return v_pd;
end $$;

-- Datos completos de quien compra (los de «Datos del viajero» más el contacto de emergencia).
create or replace function pg_temp.perfil(p_email text, p_nombre text) returns void language plpgsql as $$
begin
  update profiles
     set nombre = p_nombre, telefono = '3001234567', tipo_documento = 'cc', numero_documento = '1036123456',
         fecha_nacimiento = date '1990-05-17', celular_emergencia = '3109876543'
   where id = pg_temp.uid(p_email);
end $$;

-- Reserva de un viajero (la clave queda en test.<clave>); created_at = hace p_min minutos.
create or replace function pg_temp.mk_reserva(p_clave text, p_pd uuid, p_viajero text, p_pax int,
                                              p_estado public.booking_status default 'pendiente_pago',
                                              p_min int default 0) returns uuid
language plpgsql as $$
declare v_id uuid;
begin
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado, created_at)
  values ('T30-' || p_clave, p_pd, pg_temp.uid(p_viajero), p_pax, 100000 * p_pax, p_estado,
          now() - p_min * interval '1 minute')
  returning id into v_id;
  perform set_config('test.' || p_clave, v_id::text, false);
  return v_id;
end $$;

-- Un acompañante en jsonb (los nulos se omiten) y la llamada a guardar_acompanantes como texto SQL.
create or replace function pg_temp.a(p_nombre text, p_nac text, p_tipo text, p_doc text, p_cel text, p_emerg text)
returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('nombre', p_nombre, 'fecha_nacimiento', p_nac, 'tipo_documento', p_tipo,
                                              'numero_documento', p_doc, 'celular', p_cel, 'celular_emergencia', p_emerg))
$$;
create or replace function pg_temp.guardar(p_clave text, p_lista jsonb, p_aut boolean default true) returns text
language sql as $$
  select format($q$select public.guardar_acompanantes(%L, %L::jsonb, %s)$q$, current_setting('test.' || p_clave),
                p_lista::text, coalesce(p_aut::text, 'null'))
$$;
-- Dos acompañantes válidos (un adulto y un menor de 10 años a la fecha de la salida).
create or replace function pg_temp.adulto() returns jsonb language sql as $$
  select pg_temp.a('Carlos Andrés Pérez', '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877') $$;
create or replace function pg_temp.menor() returns jsonb language sql as $$
  select pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, '3109998877') $$;

select set_config('test.bookings_antes', (select count(*) from bookings)::text, false);

-- 0. Existen, con la forma pedida --------------------------------------------------------------------------------------
select pg_temp.ok('rc' = any (enum_range(null::public.document_type)::text[]),
                  '0029: «rc» (Registro civil) es un valor de document_type');
select pg_temp.ok(public.version_documentos_legales() = 'v4-2026-12', 'la versión legal vigente es v4-2026-12');
select pg_temp.ok((select p.prosecdef and p.proconfig::text like '%search_path=%'
                     from pg_proc p where p.oid = 'public.guardar_acompanantes(uuid, jsonb, boolean)'::regprocedure)
                  and (select p.prosecdef and p.provolatile = 's' and p.proconfig::text like '%search_path=%'
                         from pg_proc p where p.oid = 'public.viajeros_reserva(uuid)'::regprocedure),
                  'guardar_acompanantes y viajeros_reserva son security definer con search_path fijo');
select pg_temp.ok(has_function_privilege('authenticated', 'public.guardar_acompanantes(uuid, jsonb, boolean)', 'execute')
                  and has_function_privilege('authenticated', 'public.viajeros_reserva(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.guardar_acompanantes(uuid, jsonb, boolean)', 'execute')
                  and not has_function_privilege('anon', 'public.viajeros_reserva(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.guardar_acompanantes(uuid, jsonb, boolean)', 'execute')
                  and not has_function_privilege('service_role', 'public.viajeros_reserva(uuid)', 'execute')
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid in ('public.guardar_acompanantes(uuid, jsonb, boolean)'::regprocedure,
                                                   'public.viajeros_reserva(uuid)'::regprocedure)
                                     and a.grantee = 0),
                  'solo authenticated ejecuta las dos funciones (ni anon, ni service_role, ni PUBLIC)');
select pg_temp.ok((select p.proargnames::text from pg_proc p where p.oid = 'public.viajeros_reserva(uuid)'::regprocedure)
                  = '{p_booking_id,orden,rol,nombre,tipo_documento,numero_documento,fecha_nacimiento,celular,celular_emergencia,correo}',
                  'viajeros_reserva devuelve las 9 columnas del contrato (sin foto)');
select pg_temp.ok(has_function_privilege('service_role', 'public.crear_intento_pago(uuid, uuid)', 'execute')
                  and not has_function_privilege('authenticated', 'public.crear_intento_pago(uuid, uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.crear_intento_pago(uuid, uuid)', 'execute'),
                  'PRESERVE: crear_intento_pago sigue siendo solo de service_role');
select pg_temp.ok((select relrowsecurity from pg_class where oid = 'public.booking_companions'::regclass)
                  and (select confdeltype from pg_constraint
                        where conrelid = 'public.booking_companions'::regclass and contype = 'f'
                          and confrelid = 'public.bookings'::regclass) = 'c',
                  'booking_companions tiene RLS y se borra en cascada con la reserva');

-- celular_emergencia del perfil: mismo formato de celular
do $$
begin
  update profiles set celular_emergencia = '3109876543' where id = pg_temp.uid('andres@demo.com');
  update profiles set celular_emergencia = '+14155550123' where id = pg_temp.uid('andres@demo.com');
  update profiles set celular_emergencia = null where id = pg_temp.uid('andres@demo.com');
  perform pg_temp.ok(true, 'profiles.celular_emergencia acepta un celular colombiano, uno internacional y null');
  perform pg_temp.falla_con(format($q$update profiles set celular_emergencia = '12345' where id = %L$q$, pg_temp.uid('andres@demo.com')),
                            'profiles_celular_emergencia_formato', 'profiles.celular_emergencia rechaza un número corto');
  perform pg_temp.falla_con(format($q$update profiles set celular_emergencia = '2109876543' where id = %L$q$, pg_temp.uid('andres@demo.com')),
                            'profiles_celular_emergencia_formato', 'profiles.celular_emergencia rechaza un fijo que no empieza por 3');
  perform pg_temp.falla_con(format($q$update profiles set celular_emergencia = '+0123456789' where id = %L$q$, pg_temp.uid('andres@demo.com')),
                            'profiles_celular_emergencia_formato', 'profiles.celular_emergencia rechaza un internacional que empieza por +0');
end $$;

-- 1. Fixtures ----------------------------------------------------------------------------------------------------------
select set_config('test.planA', pg_temp.mk_plan('ecoandes@demo.com', 'TEST Acompañantes A')::text, false);
select set_config('test.pdA', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 30)::text, false);
select set_config('test.pdA10', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -10)::text, false);
select set_config('test.pdA31', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -31)::text, false);
select set_config('test.planB', pg_temp.mk_plan('patrimonio@demo.com', 'TEST Acompañantes B')::text, false);
select set_config('test.pdB', pg_temp.mk_fecha(current_setting('test.planB')::uuid, 30)::text, false);

select pg_temp.perfil(e, 'Comprador ' || e)
  from unnest(array['viajero@demo.com', 'andres@demo.com', 'camila@demo.com', 'daniela@demo.com', 'esteban@demo.com',
                    'santiago@demo.com', 'juandavid@demo.com', 'mariana@demo.com', 'laura@demo.com']) e;

select pg_temp.mk_reserva('g1', current_setting('test.pdA')::uuid, 'viajero@demo.com', 3);
select pg_temp.mk_reserva('uno', current_setting('test.pdA')::uuid, 'camila@demo.com', 1);
select pg_temp.mk_reserva('conf', current_setting('test.pdA')::uuid, 'daniela@demo.com', 2, 'confirmada');
select pg_temp.mk_reserva('venc', current_setting('test.pdA')::uuid, 'esteban@demo.com', 2, 'pendiente_pago', 31);
select pg_temp.mk_reserva('canc', current_setting('test.pdA')::uuid, 'juandavid@demo.com', 2, 'cancelada');

-- 2. guardar_acompanantes: camino feliz -------------------------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.g1')::uuid,
  jsonb_build_array(pg_temp.a('  Carlos   Andrés  Pérez ', '1985-03-02', 'cc', '1.012.345.678', '573001112233', '+14155550123'),
                    pg_temp.menor()), true);
reset role;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.g1')::uuid) = 2
                  and (select array_agg(orden order by orden) from booking_companions where booking_id = current_setting('test.g1')::uuid) = array[1, 2]::smallint[],
                  'se guardan los 2 acompañantes de una reserva de 3, con orden 1 y 2');
select pg_temp.ok((select nombre = 'Carlos Andrés Pérez' and fecha_nacimiento = date '1985-03-02' and tipo_documento = 'cc'
                          and numero_documento = '1012345678' and celular = '3001112233' and celular_emergencia = '+14155550123'
                     from booking_companions where booking_id = current_setting('test.g1')::uuid and orden = 1),
                  'el adulto queda normalizado: nombre sin espacios de más, documento sin puntos, celular colombiano sin el 57, emergencia internacional');
select pg_temp.ok((select nombre = 'Sofía Pérez Gil' and tipo_documento = 'rc' and celular is null and celular_emergencia = '3109998877'
                     from booking_companions where booking_id = current_setting('test.g1')::uuid and orden = 2),
                  'el menor se guarda con registro civil, sin celular y con emergencia');
select pg_temp.ok((select autorizacion_acompanantes_at from bookings where id = current_setting('test.g1')::uuid) between now() - interval '1 minute' and now(),
                  'autorizacion_acompanantes_at queda en la hora de la declaración');
select set_config('test.aut1', (select autorizacion_acompanantes_at::text from bookings where id = current_setting('test.g1')::uuid), false);

-- celulares: internacional con el signo, colombiano con +57 y con 10 dígitos, documento de pasaporte alfanumérico en minúsculas
select pg_temp.como('viajero@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.g1')::uuid,
  jsonb_build_array(pg_temp.a('Anne Marie Dupont', '1979-11-30', 'pasaporte', 'ab-123 456', '+33612345678', '+573109998877'),
                    pg_temp.a('Luis Fernando Gómez', '2001-01-15', 'ce', '987654', '3201234567', '3109998877')), true);
reset role;
select pg_temp.ok((select numero_documento = 'AB123456' and celular = '+33612345678' and celular_emergencia = '3109998877'
                     from booking_companions where booking_id = current_setting('test.g1')::uuid and orden = 1)
                  and (select celular = '3201234567' from booking_companions where booking_id = current_setting('test.g1')::uuid and orden = 2),
                  'pasaporte alfanumérico en mayúsculas, celular internacional tal cual y +57 guardado en 10 dígitos');
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.g1')::uuid) = 2
                  and (select array_agg(nombre order by orden) from booking_companions where booking_id = current_setting('test.g1')::uuid)
                      = array['Anne Marie Dupont', 'Luis Fernando Gómez'],
                  'guardar de nuevo REEMPLAZA: quedan solo los del segundo envío');
select set_config('test.nombres_ok', (select string_agg(nombre || numero_documento, '|' order by orden) from booking_companions where booking_id = current_setting('test.g1')::uuid), false);

-- Un solo acompañante en una reserva de 1: lista vacía, sin declaración; no marca autorizacion_acompanantes_at
select pg_temp.como('camila@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.uno')::uuid, '[]'::jsonb, false);
reset role;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.uno')::uuid) = 0
                  and (select autorizacion_acompanantes_at is null from bookings where id = current_setting('test.uno')::uuid),
                  'una reserva de 1 persona se guarda con lista vacía y sin declaración (no se registra una declaración que no se hizo)');

-- 3. guardar_acompanantes: errores -------------------------------------------------------------------------------------
-- La fecha de la declaración se lleva al pasado: now() está congelado en la transacción, así que solo una fecha
-- distinta permite detectar que un rechazo la reescribió.
update bookings set autorizacion_acompanantes_at = timestamptz '2000-01-01 00:00:00+00' where id = current_setting('test.g1')::uuid;
select set_config('test.aut1', (select autorizacion_acompanantes_at::text from bookings where id = current_setting('test.g1')::uuid), false);
select pg_temp.como('viajero@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.guardar_acompanantes(%L, %L::jsonb, true)$q$, gen_random_uuid(),
                                 jsonb_build_array(pg_temp.adulto(), pg_temp.menor())::text),
                         'RESERVA_NO_EXISTE', 'una reserva inexistente: RESERVA_NO_EXISTE');
select pg_temp.falla_con(format($q$select public.guardar_acompanantes(null, %L::jsonb, true)$q$,
                                 jsonb_build_array(pg_temp.adulto(), pg_temp.menor())::text),
                         'RESERVA_NO_EXISTE', 'una reserva nula: RESERVA_NO_EXISTE');
select pg_temp.falla_con(pg_temp.guardar('conf', jsonb_build_array(pg_temp.adulto())),
                         'RESERVA_NO_EXISTE', 'la reserva de otra persona: RESERVA_NO_EXISTE (no revela que existe)');
reset role;
select pg_temp.como('daniela@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('conf', jsonb_build_array(pg_temp.adulto())),
                         'RESERVA_NO_EDITABLE', 'una reserva confirmada: RESERVA_NO_EDITABLE');
reset role;
select pg_temp.como('esteban@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('venc', jsonb_build_array(pg_temp.adulto())),
                         'RESERVA_NO_EDITABLE', 'una reserva pendiente cuya retención de 30 minutos venció: RESERVA_NO_EDITABLE');
reset role;
select pg_temp.como('juandavid@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('canc', jsonb_build_array(pg_temp.adulto())),
                         'RESERVA_NO_EDITABLE', 'una reserva cancelada: RESERVA_NO_EDITABLE');
reset role;

select pg_temp.como('viajero@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto())),
                         'ACOMPANANTES_CANTIDAD', 'uno en una reserva de 3: ACOMPANANTES_CANTIDAD');
select pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto(), pg_temp.adulto(), pg_temp.menor())),
                         'ACOMPANANTES_CANTIDAD', 'tres en una reserva de 3: ACOMPANANTES_CANTIDAD');
select pg_temp.falla_con(pg_temp.guardar('g1', '[]'::jsonb),
                         'ACOMPANANTES_CANTIDAD', 'lista vacía en una reserva de 3: ACOMPANANTES_CANTIDAD');
select pg_temp.falla_con(format($q$select public.guardar_acompanantes(%L, null, true)$q$, current_setting('test.g1')),
                         'ACOMPANANTES_CANTIDAD', 'lista nula: ACOMPANANTES_CANTIDAD');
select pg_temp.falla_con(format($q$select public.guardar_acompanantes(%L, '{"nombre":"x"}'::jsonb, true)$q$, current_setting('test.g1')),
                         'ACOMPANANTES_CANTIDAD', 'un objeto en lugar de una lista: ACOMPANANTES_CANTIDAD');
reset role;
select pg_temp.como('camila@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('uno', jsonb_build_array(pg_temp.adulto()), false),
                         'ACOMPANANTES_CANTIDAD', 'uno en una reserva de 1: ACOMPANANTES_CANTIDAD');
reset role;

-- Cada regla de un acompañante (el otro acompañante es válido). Lo guardado no cambia con ningún rechazo.
create or replace function pg_temp.invalido(p_msg text, p_otro jsonb) returns void language plpgsql as $$
begin
  perform pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto(), p_otro)),
                            'ACOMPANANTE_INVALIDO', p_msg);
  perform pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(p_otro, pg_temp.adulto())),
                            'ACOMPANANTE_INVALIDO', p_msg || ' (en la primera posición)');
end $$;
select pg_temp.como('viajero@demo.com');
set local role authenticated;
select pg_temp.invalido('nombre de una sola palabra', pg_temp.a('Sofía', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('nombre vacío', pg_temp.a('   ', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('nombre de más de 120 caracteres', pg_temp.a('Sofía ' || repeat('a', 120), (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('fecha de nacimiento futura (mañana en Bogotá)', pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() + 1)::text, 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('fecha de nacimiento anterior a 1900', pg_temp.a('Sofía Pérez Gil', '1899-12-31', 'cc', '1034567890', '3001112233', '3109998877'));
select pg_temp.invalido('fecha de nacimiento ausente', pg_temp.a('Sofía Pérez Gil', null, 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('fecha de nacimiento que no es una fecha', pg_temp.a('Sofía Pérez Gil', '31/02/2015', 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('fecha de nacimiento que no existe (2015-02-31)', pg_temp.a('Sofía Pérez Gil', '2015-02-31', 'rc', '1034567890', null, '3109998877'));
select pg_temp.invalido('cédula para un menor de edad', pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() - interval '10 years')::date::text, 'cc', '1034567890', null, '3109998877'));
select pg_temp.invalido('registro civil para un adulto', pg_temp.a('Carlos Pérez', '1985-03-02', 'rc', '1012345678', '3001112233', '3109998877'));
select pg_temp.invalido('tipo de documento que no existe', pg_temp.a('Carlos Pérez', '1985-03-02', 'dni', '1012345678', '3001112233', '3109998877'));
select pg_temp.invalido('tipo de documento ausente', pg_temp.a('Carlos Pérez', '1985-03-02', null, '1012345678', '3001112233', '3109998877'));
select pg_temp.invalido('documento de menos de 4 caracteres', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '123', '3001112233', '3109998877'));
select pg_temp.invalido('documento de más de 20 caracteres', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '123456789012345678901', '3001112233', '3109998877'));
select pg_temp.invalido('letras en una cédula', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', 'ABC12345', '3001112233', '3109998877'));
select pg_temp.invalido('símbolos en un pasaporte', pg_temp.a('Carlos Pérez', '1985-03-02', 'pasaporte', 'AB#12345', '3001112233', '3109998877'));
select pg_temp.invalido('documento ausente', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', null, '3001112233', '3109998877'));
select pg_temp.invalido('adulto sin celular', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', null, '3109998877'));
select pg_temp.invalido('adulto con celular vacío', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '', '3109998877'));
select pg_temp.invalido('celular colombiano que no empieza por 3', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '2001112233', '3109998877'));
select pg_temp.invalido('celular de menos de 10 dígitos', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '300111223', '3109998877'));
select pg_temp.invalido('celular internacional sin dígitos suficientes', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '+1234', '3109998877'));
select pg_temp.invalido('celular de un menor, si se da, debe ser válido', pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', '12345', '3109998877'));
select pg_temp.invalido('celular de emergencia ausente', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '3001112233', null));
select pg_temp.invalido('celular de emergencia de un menor ausente (es obligatorio)', pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, null));
select pg_temp.invalido('celular de emergencia inválido', pg_temp.a('Carlos Pérez', '1985-03-02', 'cc', '1012345678', '3001112233', '12345'));
select pg_temp.invalido('celular de emergencia inválido de un menor', pg_temp.a('Sofía Pérez Gil', (pg_temp.hoy() - interval '10 years')::date::text, 'rc', '1034567890', null, 'abcdefghij'));
select pg_temp.falla_con(pg_temp.guardar('g1', '["Carlos Pérez", 7]'::jsonb),
                         'ACOMPANANTE_INVALIDO', 'elementos que no son objetos');
-- La mayoría de edad se mide a la fecha de la salida (hoy + 30), no a hoy
select pg_temp.invalido('18 años cumplidos justo el día de la salida: adulto, no puede llevar registro civil',
                        pg_temp.a('Mateo Ruiz Díaz', ((pg_temp.hoy() + 30) - interval '18 years')::date::text, 'rc', '1034567890', '3001112233', '3109998877'));
select pg_temp.invalido('un día antes de cumplir 18 en la salida: menor, no puede llevar cédula',
                        pg_temp.a('Mateo Ruiz Díaz', ((pg_temp.hoy() + 30) - interval '18 years' + interval '1 day')::date::text, 'cc', '1034567890', '3001112233', '3109998877'));
select pg_temp.invalido('un menor sin emergencia aunque tenga celular propio',
                        pg_temp.a('Mateo Ruiz Díaz', ((pg_temp.hoy() + 30) - interval '17 years')::date::text, 'ti', '1034567890', '3001112233', null));
-- AUTORIZACION_REQUERIDA, con todo lo demás válido
select pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto(), pg_temp.menor()), false),
                         'AUTORIZACION_REQUERIDA', 'sin marcar la declaración: AUTORIZACION_REQUERIDA');
select pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto(), pg_temp.menor()), null),
                         'AUTORIZACION_REQUERIDA', 'declaración nula: AUTORIZACION_REQUERIDA');
reset role;
select pg_temp.ok((select string_agg(nombre || numero_documento, '|' order by orden) from booking_companions where booking_id = current_setting('test.g1')::uuid)
                  = current_setting('test.nombres_ok')
                  and (select autorizacion_acompanantes_at::text from bookings where id = current_setting('test.g1')::uuid) = current_setting('test.aut1'),
                  'ningún rechazo cambió lo guardado ni la fecha de la declaración');
select pg_temp.ok((select count(*) from booking_companions where booking_id in (current_setting('test.conf')::uuid, current_setting('test.venc')::uuid, current_setting('test.canc')::uuid, current_setting('test.uno')::uuid)) = 0,
                  'los rechazos no dejaron acompañantes en otras reservas');

-- anon no ejecuta ninguna de las dos
set local role anon;
select pg_temp.falla_con(format($q$select public.guardar_acompanantes(%L, '[]'::jsonb, true)$q$, current_setting('test.uno')),
                         'permission denied', 'anon no ejecuta guardar_acompanantes');
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.conf')),
                         'permission denied', 'anon no ejecuta viajeros_reserva');
reset role;
-- Sin sesión (authenticated sin sub): RESERVA_NO_EXISTE, nunca una reserva anónima
select set_config('request.jwt.claim.sub', '', false);
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('g1', jsonb_build_array(pg_temp.adulto(), pg_temp.menor())),
                         'RESERVA_NO_EXISTE', 'un JWT sin sub no es dueño de ninguna reserva');
reset role;

-- 4. crear_intento_pago ------------------------------------------------------------------------------------------------
select pg_temp.mk_reserva('p1', current_setting('test.pdA')::uuid, 'andres@demo.com', 3);
select pg_temp.mk_reserva('p2', current_setting('test.pdA')::uuid, 'mariana@demo.com', 1);
create or replace function pg_temp.intento(p_clave text, p_viajero text) returns text language plpgsql as $$
declare j json;
begin
  set local role service_role;
  j := public.crear_intento_pago(current_setting('test.' || p_clave)::uuid, pg_temp.uid(p_viajero));
  reset role;
  return j->>'referencia';
end $$;
create or replace function pg_temp.sql_intento(p_clave text, p_viajero text) returns text language sql as $$
  select format($q$select public.crear_intento_pago(%L, %L)$q$, current_setting('test.' || p_clave), pg_temp.uid(p_viajero)) $$;

-- Faltan datos de quien compra: cada uno por separado
do $$
declare v record;
begin
  for v in
    select * from (values
      ('fecha de nacimiento', 'fecha_nacimiento = null'),
      ('documento', 'tipo_documento = null, numero_documento = null'),
      ('celular', 'telefono = null'),
      ('celular de emergencia', 'celular_emergencia = null')) t(que, set_sql)
  loop
    perform pg_temp.perfil('andres@demo.com', 'Andrés Comprador');
    execute format('update profiles set %s where id = %L', v.set_sql, pg_temp.uid('andres@demo.com'));
    set local role service_role;
    perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'andres@demo.com'), 'PERFIL_INCOMPLETO',
                              'sin ' || v.que || ' del comprador: PERFIL_INCOMPLETO');
    reset role;
  end loop;
  -- el perfil incompleto se avisa antes que los acompañantes faltantes (la reserva p1 no tiene ninguno)
  perform pg_temp.perfil('andres@demo.com', 'Andrés Comprador');
  update profiles set celular_emergencia = null where id = pg_temp.uid('andres@demo.com');
  set local role service_role;
  perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'andres@demo.com'), 'PERFIL_INCOMPLETO',
                            'perfil incompleto y sin acompañantes: primero PERFIL_INCOMPLETO');
  reset role;
  perform pg_temp.ok((select count(*) from payment_attempts where booking_id = current_setting('test.p1')::uuid) = 0,
                     'los rechazos por perfil no crean intentos de pago');
end $$;

-- Perfil completo pero sin acompañantes, con uno solo y sin declaración
do $$
begin
  perform pg_temp.perfil('andres@demo.com', 'Andrés Comprador');
  set local role service_role;
  perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'andres@demo.com'), 'ACOMPANANTES_INCOMPLETOS',
                            'reserva de 3 sin acompañantes: ACOMPANANTES_INCOMPLETOS');
  reset role;
  insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
  values (current_setting('test.p1')::uuid, 1, 'Carlos Andrés Pérez', date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877');
  set local role service_role;
  perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'andres@demo.com'), 'ACOMPANANTES_INCOMPLETOS',
                            'reserva de 3 con 1 acompañante: ACOMPANANTES_INCOMPLETOS');
  reset role;
  insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
  values (current_setting('test.p1')::uuid, 2, 'Luis Fernando Gómez', date '2001-01-15', 'ce', '987654', '3201234567', '3109998877');
  set local role service_role;
  perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'andres@demo.com'), 'ACOMPANANTES_INCOMPLETOS',
                            'reserva de 3 con 2 acompañantes pero sin la declaración: ACOMPANANTES_INCOMPLETOS');
  reset role;
  perform pg_temp.ok((select count(*) from payment_attempts where booking_id = current_setting('test.p1')::uuid) = 0,
                     'los rechazos por acompañantes no crean intentos de pago');
end $$;

-- Completa por la vía real (guardar_acompanantes) y paga
select pg_temp.como('andres@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.p1')::uuid, jsonb_build_array(pg_temp.adulto(), pg_temp.menor()), true);
reset role;
select set_config('test.ref_p1', pg_temp.intento('p1', 'andres@demo.com'), false);
select pg_temp.ok(current_setting('test.ref_p1') = 'T30-p1-1'
                  and (select count(*) from payment_attempts where booking_id = current_setting('test.p1')::uuid) = 1,
                  'con perfil, acompañantes y declaración completos se crea el intento de pago');
-- Una reserva de 1 persona no necesita acompañantes ni declaración
select set_config('test.ref_p2', pg_temp.intento('p2', 'mariana@demo.com'), false);
select pg_temp.ok(current_setting('test.ref_p2') = 'T30-p2-1',
                  'una reserva de 1 persona con el perfil completo paga sin acompañantes ni declaración');
-- Los códigos de siempre siguen mandando
do $$
begin
  set local role service_role;
  perform pg_temp.falla_con(pg_temp.sql_intento('p1', 'mariana@demo.com'), 'NO_ES_DUENO', 'PRESERVE: otra persona sigue dando NO_ES_DUENO');
  perform pg_temp.falla_con(pg_temp.sql_intento('conf', 'daniela@demo.com'), 'ESTADO_INVALIDO', 'PRESERVE: una reserva confirmada sigue dando ESTADO_INVALIDO');
  perform pg_temp.falla_con(pg_temp.sql_intento('venc', 'esteban@demo.com'), 'RESERVA_VENCIDA', 'PRESERVE: una retención vencida sigue dando RESERVA_VENCIDA');
  perform pg_temp.falla_con(format($q$select public.crear_intento_pago(%L, %L)$q$, gen_random_uuid(), pg_temp.uid('andres@demo.com')),
                            'RESERVA_NO_EXISTE', 'PRESERVE: una reserva inexistente sigue dando RESERVA_NO_EXISTE');
  reset role;
end $$;

-- 5. viajeros_reserva: la agencia dueña, con la regla de datos_comprador ------------------------------------------------
-- Reserva pagada con acompañantes (por la vía real y luego confirmada), otras en cada estado.
select pg_temp.mk_reserva('v_conf', current_setting('test.pdA')::uuid, 'santiago@demo.com', 3);
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.v_conf')::uuid, jsonb_build_array(pg_temp.adulto(), pg_temp.menor()), true);
reset role;
update bookings set estado = 'confirmada' where id = current_setting('test.v_conf')::uuid;
select pg_temp.mk_reserva('v_pend', current_setting('test.pdA')::uuid, 'laura@demo.com', 2);
select pg_temp.mk_reserva('v_canc', current_setting('test.pdA')::uuid, 'juandavid@demo.com', 2, 'cancelada');
select pg_temp.mk_reserva('v_c10', current_setting('test.pdA10')::uuid, 'camila@demo.com', 2, 'completada', 20000);
select pg_temp.mk_reserva('v_c31', current_setting('test.pdA31')::uuid, 'esteban@demo.com', 2, 'completada', 50000);
insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
select b.id, 1, 'Acompañante de ' || b.codigo, date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877'
  from bookings b where b.id in (select current_setting('test.' || k)::uuid from unnest(array['v_pend', 'v_canc', 'v_c10', 'v_c31']) k);

select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from public.viajeros_reserva(current_setting('test.v_conf')::uuid)) = 3,
                  'una reserva confirmada de 3 devuelve 3 viajeros: quien compra y 2 acompañantes');
select pg_temp.ok((select array_agg(orden order by orden) from public.viajeros_reserva(current_setting('test.v_conf')::uuid)) = array[0, 1, 2]
                  and (select array_agg(rol order by orden) from public.viajeros_reserva(current_setting('test.v_conf')::uuid)) = array['comprador', 'acompanante', 'acompanante'],
                  'orden 0 es quien compra y 1..n los acompañantes, con su rol');
select pg_temp.ok((select nombre = 'Comprador santiago@demo.com' and tipo_documento = 'cc' and numero_documento = '1036123456'
                          and fecha_nacimiento = date '1990-05-17' and celular = '3001234567'
                          and celular_emergencia = '3109876543' and correo = 'santiago@demo.com'
                     from public.viajeros_reserva(current_setting('test.v_conf')::uuid) where orden = 0),
                  'quien compra trae nombre, documento, nacimiento, celular, emergencia y el correo de auth.users');
select pg_temp.ok((select nombre = 'Carlos Andrés Pérez' and tipo_documento = 'cc' and numero_documento = '1012345678'
                          and fecha_nacimiento = date '1985-03-02' and celular = '3001112233'
                          and celular_emergencia = '3109998877' and correo is null
                     from public.viajeros_reserva(current_setting('test.v_conf')::uuid) where orden = 1)
                  and (select nombre = 'Sofía Pérez Gil' and tipo_documento = 'rc' and celular is null
                              and celular_emergencia = '3109998877' and correo is null
                         from public.viajeros_reserva(current_setting('test.v_conf')::uuid) where orden = 2),
                  'los acompañantes traen sus datos, el menor sin celular, y nunca correo');
select pg_temp.ok((select count(*) from public.viajeros_reserva(current_setting('test.v_c10')::uuid)) = 2,
                  'una completada de hace 10 días sigue disponible (comprador + 1 acompañante)');
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.v_pend')),
                         'DATOS_NO_DISPONIBLES', 'pendiente de pago: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.v_canc')),
                         'DATOS_NO_DISPONIBLES', 'cancelada: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.v_c31')),
                         'DATOS_NO_DISPONIBLES', 'completada hace 31 días: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, gen_random_uuid()),
                         'DATOS_NO_DISPONIBLES', 'reserva inexistente: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con($q$select * from public.viajeros_reserva(null)$q$,
                         'DATOS_NO_DISPONIBLES', 'reserva nula: DATOS_NO_DISPONIBLES');
reset role;
-- Misma regla que datos_comprador: ambas coinciden en qué reservas están disponibles
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.ok((select bool_and((select count(*) > 0 from public.datos_comprador(current_setting('test.' || k)::uuid)))
                     from unnest(array['v_conf', 'v_c10']) k),
                  'PRESERVE: datos_comprador sigue devolviendo a quien compra en las reservas disponibles');
select pg_temp.falla_con(format($q$select * from public.datos_comprador(%L)$q$, current_setting('test.v_c31')),
                         'DATOS_NO_DISPONIBLES', 'PRESERVE: datos_comprador sigue dando DATOS_NO_DISPONIBLES fuera de plazo');
reset role;
-- Otra agencia, el propio viajero y otro viajero no la ven
select pg_temp.como('patrimonio@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.v_conf')),
                         'DATOS_NO_DISPONIBLES', 'otra agencia: DATOS_NO_DISPONIBLES');
reset role;
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.viajeros_reserva(%L)$q$, current_setting('test.v_conf')),
                         'DATOS_NO_DISPONIBLES', 'quien compró no la lee por esta vía (es del panel): DATOS_NO_DISPONIBLES');
reset role;

-- 6. RLS de booking_companions -----------------------------------------------------------------------------------------
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.v_conf')::uuid) = 2,
                  'RLS: quien compró lee a sus 2 acompañantes');
select pg_temp.falla_con(format($q$insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
                                   values (%L, 3, 'Otro Más', date '1990-01-01', 'cc', '1012345678', '3001112233', '3109998877')$q$, current_setting('test.v_conf')),
                         'permission denied', 'RLS: nadie inserta acompañantes directo');
select pg_temp.falla_con(format($q$update booking_companions set nombre = 'Cambiado Otra Vez' where booking_id = %L$q$, current_setting('test.v_conf')),
                         'permission denied', 'RLS: nadie actualiza acompañantes directo');
select pg_temp.falla_con(format($q$delete from booking_companions where booking_id = %L$q$, current_setting('test.v_conf')),
                         'permission denied', 'RLS: nadie borra acompañantes directo');
reset role;
select pg_temp.como('camila@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from booking_companions) = 1,
                  'RLS: otra persona solo ve a los acompañantes de sus propias reservas (la completada v_c10 es suya)');
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.v_conf')::uuid) = 0,
                  'RLS: otra persona no lee a los acompañantes de una reserva ajena');
reset role;
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from booking_companions) = 0,
                  'RLS: la agencia no lee booking_companions directo (solo con viajeros_reserva)');
reset role;
set local role anon;
select pg_temp.falla_con('select count(*) from booking_companions', 'permission denied', 'anon no lee booking_companions');
reset role;

-- 7. Los acompañantes no sobreviven a la reserva ni a su dueño ---------------------------------------------------------
select pg_temp.mk_reserva('x1', current_setting('test.pdB')::uuid, 'laura@demo.com', 2);
insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
values (current_setting('test.x1')::uuid, 1, 'Carlos Andrés Pérez', date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877');
update bookings set estado = 'cancelada' where id = current_setting('test.x1')::uuid;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.x1')::uuid) = 1,
                  'cancelar una reserva conserva sus acompañantes (siguen siendo parte del registro de la reserva)');
update bookings set viajero_id = null where id = current_setting('test.x1')::uuid;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.x1')::uuid) = 0,
                  'al anonimizarse la reserva (cuenta eliminada, 0022) se borran los datos de los acompañantes');
select pg_temp.mk_reserva('x2', current_setting('test.pdB')::uuid, 'laura@demo.com', 2);
insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
values (current_setting('test.x2')::uuid, 1, 'Carlos Andrés Pérez', date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877');
delete from bookings where id = current_setting('test.x2')::uuid;
select pg_temp.ok((select count(*) from booking_companions where booking_id = current_setting('test.x2')::uuid) = 0,
                  'borrar la reserva borra a sus acompañantes (on delete cascade)');
-- Dos acompañantes no pueden compartir orden
select pg_temp.falla_con(format($q$insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
                                   values (%L, 1, 'Otro Más', date '1990-01-01', 'cc', '1012345678', '3001112233', '3109998877')$q$, current_setting('test.v_conf')),
                         'booking_companions_booking_id_orden_key', 'unique (booking_id, orden)');
select pg_temp.falla_con(format($q$insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
                                   values (%L, 5, 'Uno', date '1990-01-01', 'cc', '1012345678', '3001112233', '3109998877')$q$, current_setting('test.v_conf')),
                         'booking_companions_nombre', 'la tabla exige nombre completo (dos palabras)');
select pg_temp.falla_con(format($q$insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
                                   values (%L, 5, 'Otro Más', date '1990-01-01', 'cc', '12 34', '3001112233', '3109998877')$q$, current_setting('test.v_conf')),
                         'booking_companions_numero_documento', 'la tabla exige el documento normalizado');
select pg_temp.falla_con(format($q$insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
                                   values (%L, 5, 'Otro Más', date '1990-01-01', 'cc', '1012345678', '3001112233', '123')$q$, current_setting('test.v_conf')),
                         'booking_companions_celular_emergencia', 'la tabla exige el formato del celular de emergencia');

-- 7b. Asignación masiva, edad a la fecha de la salida y borrado real de la cuenta (verificación de T4) ------------------
-- Claves extra (orden, id, booking_id ajeno) se ignoran y el SQL dentro del nombre se guarda como texto.
select pg_temp.mk_reserva('mx', current_setting('test.pdA')::uuid, 'mariana@demo.com', 2);
select pg_temp.como('mariana@demo.com');
set local role authenticated;
select public.guardar_acompanantes(current_setting('test.mx')::uuid,
  jsonb_build_array(pg_temp.a($n$Robert'); DROP TABLE bookings;-- x$n$, '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877')
    || jsonb_build_object('orden', 9, 'booking_id', current_setting('test.conf'), 'id', '00000000-0000-0000-0000-000000000001')), true);
reset role;
select pg_temp.ok((select orden = 1 and nombre = $n$Robert'); DROP TABLE bookings;-- x$n$ and id <> '00000000-0000-0000-0000-000000000001'
                     from booking_companions where booking_id = current_setting('test.mx')::uuid)
                  and (select count(*) from booking_companions where booking_id = current_setting('test.conf')::uuid) = 0,
                  'claves extra ignoradas y SQL en el nombre guardado como texto');
-- 17 años hoy pero 18 en la salida: es adulto, así que el celular es obligatorio.
select pg_temp.como('mariana@demo.com');
set local role authenticated;
select pg_temp.falla_con(pg_temp.guardar('mx', jsonb_build_array(pg_temp.a('Mateo Ruiz', ((pg_temp.hoy() + 10) - interval '18 years')::date::text, 'ti', '1034567890', null, '3109998877'))),
                         'ACOMPANANTE_INVALIDO', '17 hoy y 18 en la salida: adulto sin celular se rechaza');
reset role;
-- Borrar la cuenta por la vía real (auth.users) deja la reserva anónima y sin acompañantes.
select pg_temp.mk_reserva('del', current_setting('test.pdB')::uuid, 'sebastian@demo.com', 2, 'cancelada');
insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento, celular, celular_emergencia)
values (current_setting('test.del')::uuid, 1, 'Ana Gil', '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877');
delete from auth.users where id = pg_temp.uid('sebastian@demo.com');
select pg_temp.ok((select viajero_id is null from bookings where id = current_setting('test.del')::uuid)
                  and (select count(*) from booking_companions where booking_id = current_setting('test.del')::uuid) = 0,
                  'eliminar la cuenta borra los acompañantes de sus reservas');

-- 7c. Quien compra guarda su contacto de emergencia con su propia sesión (si no, nadie podría pagar) --------------------
select pg_temp.como('santiago@demo.com');
set local role authenticated;
update public.profiles set celular_emergencia = '3105550199' where id = auth.uid();
update public.profiles set celular_emergencia = '3105550111' where id <> auth.uid();
reset role;
select pg_temp.ok((select celular_emergencia from profiles where id = pg_temp.uid('santiago@demo.com')) = '3105550199',
                  'quien compra guarda su propio celular de emergencia como authenticated');
select pg_temp.ok((select count(*) from profiles where celular_emergencia = '3105550111') = 0,
                  'y no puede cambiar el de nadie más');

-- 8. Nada más cambió ----------------------------------------------------------------------------------------------------
select pg_temp.ok((select count(*) from bookings) = current_setting('test.bookings_antes')::int + 15,
                  'solo existen las 15 reservas de las fixtures sobre las que ya había');

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0030_acompanantes'
