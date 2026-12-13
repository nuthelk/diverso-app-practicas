-- Pruebas de la migración 0031 (página de la salida: lista de viajeros y check-in):
--   * bookings.llegaron / checkin_at: null = sin registrar; 0 = no se presentó; 1..pax = llegaron (check
--     `llegaron between 0 and pax` también en escrituras directas).
--   * lista_viajeros_salida(plan_date): solo la agencia dueña de la salida (otra agencia, una fecha inexistente, quien
--     viaja: DATOS_NO_DISPONIBLES; anon: permission denied). Una fila por viajero de cada reserva no cancelada, por
--     `created_at` de la reserva y luego `orden`. Con la regla de 0028/0030 (`comprador_con_datos`): pagada = quien compra
--     (orden 0, con correo) y sus acompañantes (1..n) con todos los datos; pendiente o completada fuera de plazo = una sola
--     fila con el nombre corto y los datos personales en null. Nunca la foto. Desde 0033 la lista trae además `llego`,
--     `llego_at` y `registrado`, y una reserva pagada trae siempre pax filas (ver 0033_per_person_checkin.sql).
--   * registrar_asistencia(booking, llegaron): solo la agencia dueña (RESERVA_NO_EXISTE para todo lo demás), reserva
--     confirmada o completada (CHECKIN_NO_PERMITIDO), llegaron entre 0 y pax (LLEGADAS_INVALIDAS) y hoy (Bogotá) entre el
--     día de la salida y 2 días después (CHECKIN_FUERA_DE_FECHA). null borra el registro. Un rechazo no cambia nada.
--     Desde 0033 reescribe los cupos de booking_checkins y `llegaron` es su total; lo que se comprueba aquí no cambia.
-- Fixtures propios (planes, fechas y reservas creados aquí; datos de los viajeros cambiados dentro de la transacción).
-- Uso (sobre la BD local ya migrada; NO requiere db reset):
--   (echo "begin;"; cat supabase/tests/0031_salida_viajeros.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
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
  values ('T31-' || p_clave, p_pd, pg_temp.uid(p_viajero), p_pax, 100000 * p_pax, p_estado,
          now() - p_min * interval '1 minute')
  returning id into v_id;
  perform set_config('test.' || p_clave, v_id::text, false);
  return v_id;
end $$;

-- Un acompañante de la reserva, con el nombre dado (por orden) y datos válidos.
create or replace function pg_temp.mk_acompanante(p_clave text, p_orden int, p_nombre text) returns void
language sql as $$
  insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento,
                                  celular, celular_emergencia)
  values (current_setting('test.' || p_clave)::uuid, p_orden, p_nombre, date '1985-03-02', 'cc', '1012345678',
          '3001112233', '3109998877')
$$;

-- Fila de una tabla de conteos para comprobar que las funciones no cambian nada más.
create or replace function pg_temp.conteos() returns text language sql as $$
  select (select count(*) from bookings) || '/' || (select count(*) from booking_companions) || '/'
      || (select count(*) from profiles) || '/' || (select count(*) from payments) || '/'
      || (select count(*) from plan_dates)
$$;

-- 0. Existen, con la forma pedida --------------------------------------------------------------------------------------
select pg_temp.ok((select p.prosecdef and p.proconfig::text like '%search_path=%'
                     from pg_proc p where p.oid = 'public.lista_viajeros_salida(uuid)'::regprocedure)
                  and (select p.prosecdef and p.proconfig::text like '%search_path=%'
                         from pg_proc p where p.oid = 'public.registrar_asistencia(uuid, integer)'::regprocedure),
                  'lista_viajeros_salida y registrar_asistencia son security definer con search_path fijo');
select pg_temp.ok(has_function_privilege('authenticated', 'public.lista_viajeros_salida(uuid)', 'execute')
                  and has_function_privilege('authenticated', 'public.registrar_asistencia(uuid, integer)', 'execute')
                  and not has_function_privilege('anon', 'public.lista_viajeros_salida(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.registrar_asistencia(uuid, integer)', 'execute')
                  and not has_function_privilege('service_role', 'public.lista_viajeros_salida(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.registrar_asistencia(uuid, integer)', 'execute')
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid in ('public.lista_viajeros_salida(uuid)'::regprocedure,
                                                   'public.registrar_asistencia(uuid, integer)'::regprocedure)
                                     and a.grantee = 0),
                  'solo authenticated ejecuta las dos funciones (ni anon, ni service_role, ni PUBLIC)');
select pg_temp.ok((select p.proargnames::text from pg_proc p where p.oid = 'public.lista_viajeros_salida(uuid)'::regprocedure)
                  = '{p_plan_date_id,booking_id,codigo,estado,pax,llegaron,checkin_at,datos_disponibles,orden,rol,nombre,tipo_documento,numero_documento,fecha_nacimiento,celular,celular_emergencia,correo,llego,llego_at,registrado}',
                  'lista_viajeros_salida devuelve las 16 columnas de 0031 y las 3 de 0033 (sin foto_path)');
select pg_temp.ok((select format_type(a.atttypid, a.atttypmod) from pg_attribute a
                    where a.attrelid = 'public.bookings'::regclass and a.attname = 'llegaron') = 'smallint'
                  and (select format_type(a.atttypid, a.atttypmod) from pg_attribute a
                        where a.attrelid = 'public.bookings'::regclass and a.attname = 'checkin_at') = 'timestamp with time zone'
                  and (select not a.attnotnull from pg_attribute a
                        where a.attrelid = 'public.bookings'::regclass and a.attname = 'llegaron'),
                  'bookings.llegaron es smallint nulo y bookings.checkin_at es timestamptz');

-- 1. Fixtures ----------------------------------------------------------------------------------------------------------
-- Plan A (ecoandes): hoy, mañana, hace 2, 3, 10 y 40 días. Plan B (patrimonio): hoy.
select set_config('test.planA', pg_temp.mk_plan('ecoandes@demo.com', 'TEST Salida A')::text, false);
select set_config('test.pdHoy', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 0)::text, false);
select set_config('test.pdMan', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 1)::text, false);
select set_config('test.pd2', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -2)::text, false);
select set_config('test.pd3', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -3)::text, false);
select set_config('test.pd10', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -10)::text, false);
select set_config('test.pd40', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -40)::text, false);
select set_config('test.pd5', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -5)::text, false);
select set_config('test.vacia', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 5)::text, false);
select set_config('test.planB', pg_temp.mk_plan('patrimonio@demo.com', 'TEST Salida B')::text, false);
select set_config('test.pdB', pg_temp.mk_fecha(current_setting('test.planB')::uuid, 0)::text, false);

select pg_temp.perfil(e, 'Comprador ' || e)
  from unnest(array['viajero@demo.com', 'andres@demo.com', 'camila@demo.com', 'daniela@demo.com', 'esteban@demo.com',
                    'santiago@demo.com', 'juandavid@demo.com', 'mariana@demo.com', 'sebastian@demo.com']) e;
-- Nombre de dos palabras para que el nombre corto se distinga del completo.
select pg_temp.perfil('laura@demo.com', 'Laura Vargas Rojas');
select set_config('test.corto_laura', public.nombre_corto_viajero('Laura Vargas Rojas'), false);

-- Salida de hoy (plan A), en el orden en que se crearon: pagada de 3, pendiente de 2, cancelada, pagada de 1.
select pg_temp.mk_reserva('lpag', current_setting('test.pdHoy')::uuid, 'santiago@demo.com', 3, 'confirmada', 30);
select pg_temp.mk_acompanante('lpag', 2, 'Segundo Acompañante Ruiz');
select pg_temp.mk_acompanante('lpag', 1, 'Primer Acompañante Gómez');
select pg_temp.mk_reserva('lpend', current_setting('test.pdHoy')::uuid, 'laura@demo.com', 2, 'pendiente_pago', 20);
select pg_temp.mk_acompanante('lpend', 1, 'Acompañante Pendiente Soto');
select pg_temp.mk_reserva('lcanc', current_setting('test.pdHoy')::uuid, 'juandavid@demo.com', 2, 'cancelada', 10);
select pg_temp.mk_acompanante('lcanc', 1, 'Acompañante Cancelada Mora');
select pg_temp.mk_reserva('lpag1', current_setting('test.pdHoy')::uuid, 'mariana@demo.com', 1, 'confirmada', 5);
-- Completadas: hace 10 días (con datos) y hace 40 (solo nombre corto).
select pg_temp.mk_reserva('l10', current_setting('test.pd10')::uuid, 'camila@demo.com', 2, 'completada', 20000);
select pg_temp.mk_acompanante('l10', 1, 'Acompañante Diez Días');
select pg_temp.mk_reserva('l40', current_setting('test.pd40')::uuid, 'esteban@demo.com', 2, 'completada', 60000);
select pg_temp.mk_acompanante('l40', 1, 'Acompañante Cuarenta Días');
-- Cuentas eliminadas (0022 deja viajero_id en null y el trigger de 0030 borra a los acompañantes): una completada, una
-- confirmada y una pendiente de pago, en una salida propia.
select pg_temp.mk_reserva('ldel_c', current_setting('test.pd5')::uuid, 'sebastian@demo.com', 2, 'completada', 15000);
select pg_temp.mk_acompanante('ldel_c', 1, 'Acompañante Cuenta Borrada');
select pg_temp.mk_reserva('ldel_k', current_setting('test.pd5')::uuid, 'viajero@demo.com', 2, 'confirmada', 14000);
select pg_temp.mk_acompanante('ldel_k', 1, 'Acompañante Otra Cuenta Borrada');
select pg_temp.mk_reserva('ldel_p', current_setting('test.pd5')::uuid, 'andres@demo.com', 2, 'pendiente_pago', 13000);
update bookings set viajero_id = null
 where id in (current_setting('test.ldel_c')::uuid, current_setting('test.ldel_k')::uuid, current_setting('test.ldel_p')::uuid);
-- Otra agencia, con una pagada hoy.
select pg_temp.mk_reserva('lotra', current_setting('test.pdB')::uuid, 'daniela@demo.com', 2, 'confirmada', 15);
select pg_temp.mk_acompanante('lotra', 1, 'Acompañante Otra Agencia');

-- 2. lista_viajeros_salida: la agencia dueña ---------------------------------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.ok((select count(*) from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)) = 5,
                  'la salida de hoy trae 5 filas: pagada de 3 (3) + pendiente (1) + pagada de 1 (1), sin la cancelada');
select pg_temp.ok((select array_agg(distinct booking_id) from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid))
                  @> array[current_setting('test.lpag')::uuid, current_setting('test.lpend')::uuid, current_setting('test.lpag1')::uuid]
                  and not exists (select 1 from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                                   where booking_id in (current_setting('test.lcanc')::uuid, current_setting('test.lotra')::uuid)),
                  'las canceladas y las de otra salida no aparecen');
select pg_temp.ok((select array_agg(booking_id::text || ':' || orden order by ord)
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid) with ordinality as l(booking_id, codigo, estado, pax, llegaron, checkin_at, datos_disponibles, orden, rol, nombre, tipo_documento, numero_documento, fecha_nacimiento, celular, celular_emergencia, correo, llego, llego_at, registrado, ord))
                  = array[current_setting('test.lpag') || ':0', current_setting('test.lpag') || ':1', current_setting('test.lpag') || ':2',
                          current_setting('test.lpend') || ':0',
                          current_setting('test.lpag1') || ':0'],
                  'orden: por created_at de la reserva y luego por orden (aunque los acompañantes se insertaron al revés)');
select pg_temp.ok((select codigo = 'T31-lpag' and estado = 'confirmada' and pax = 3 and llegaron is null and checkin_at is null
                          and datos_disponibles and rol = 'comprador' and nombre = 'Comprador santiago@demo.com'
                          and tipo_documento = 'cc' and numero_documento = '1036123456'
                          and fecha_nacimiento = date '1990-05-17' and celular = '3001234567'
                          and celular_emergencia = '3109876543' and correo = 'santiago@demo.com'
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                    where booking_id = current_setting('test.lpag')::uuid and orden = 0),
                  'pagada: orden 0 es quien compra, con todos sus datos, el correo de auth.users y llegaron/checkin_at nulos');
select pg_temp.ok((select nombre = 'Primer Acompañante Gómez' and rol = 'acompanante' and datos_disponibles
                          and tipo_documento = 'cc' and numero_documento = '1012345678'
                          and fecha_nacimiento = date '1985-03-02' and celular = '3001112233'
                          and celular_emergencia = '3109998877' and correo is null
                          and codigo = 'T31-lpag' and pax = 3 and estado = 'confirmada'
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                    where booking_id = current_setting('test.lpag')::uuid and orden = 1)
                  and (select nombre = 'Segundo Acompañante Ruiz' and rol = 'acompanante' and correo is null
                         from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                        where booking_id = current_setting('test.lpag')::uuid and orden = 2),
                  'pagada: los acompañantes (orden 1..n) traen sus datos y nunca correo');
select pg_temp.ok((select count(*) = 1 and bool_and(orden = 0 and rol = 'comprador' and not datos_disponibles
                          and estado = 'pendiente_pago' and pax = 2 and codigo = 'T31-lpend'
                          and nombre = current_setting('test.corto_laura') and nombre <> 'Laura Vargas Rojas'
                          and tipo_documento is null and numero_documento is null and fecha_nacimiento is null
                          and celular is null and celular_emergencia is null and correo is null)
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                    where booking_id = current_setting('test.lpend')::uuid),
                  'pendiente de pago: una sola fila (aunque pax = 2 y tenga acompañante guardado) con nombre corto y todo lo demás null');
select pg_temp.ok((select count(*) = 2 and bool_and(datos_disponibles) and count(*) filter (where orden = 1 and nombre = 'Acompañante Diez Días') = 1
                     from public.lista_viajeros_salida(current_setting('test.pd10')::uuid)),
                  'completada de hace 10 días: sigue con datos completos (comprador + acompañante)');
select pg_temp.ok((select count(*) = 1 and bool_and(orden = 0 and not datos_disponibles and estado = 'completada'
                          and nombre = 'Comprador' and numero_documento is null and correo is null and celular is null)
                     from public.lista_viajeros_salida(current_setting('test.pd40')::uuid)),
                  'completada de hace 40 días: solo el nombre corto, una fila y datos personales null');
-- `count(*) filter` y no `bool_and`: bool_and ignora los null y dejaría pasar un nombre null.
-- Desde 0033 las dos pagadas (2 personas) traen además el cupo del acompañante que se borró, sin ningún dato: 3 + 2 filas.
select pg_temp.ok((select count(*) = 5 and count(*) filter (where orden = 0 and rol = 'comprador' and nombre = 'Viajero'
                          and tipo_documento is null and numero_documento is null and fecha_nacimiento is null
                          and celular is null and celular_emergencia is null and correo is null) = 3
                          and count(*) filter (where orden = 1 and rol = 'acompanante' and not registrado and nombre is null
                          and tipo_documento is null and numero_documento is null and fecha_nacimiento is null
                          and celular is null and celular_emergencia is null and correo is null
                          and booking_id in (current_setting('test.ldel_c')::uuid, current_setting('test.ldel_k')::uuid)) = 2
                     from public.lista_viajeros_salida(current_setting('test.pd5')::uuid)),
                  'cuenta eliminada (completada, confirmada o pendiente): quien compró es «Viajero», nunca nombre null, y ningún dato personal; las pagadas suman su cupo sin datos');
select pg_temp.ok((select count(*) filter (where orden = 0 and datos_disponibles and booking_id in (current_setting('test.ldel_c')::uuid, current_setting('test.ldel_k')::uuid)) = 2
                          and count(*) filter (where not datos_disponibles and booking_id = current_setting('test.ldel_p')::uuid) = 1
                     from public.lista_viajeros_salida(current_setting('test.pd5')::uuid)),
                  'cuenta eliminada: datos_disponibles sigue la regla del estado (pagada true, pendiente false)');
select pg_temp.ok((select count(*) from public.lista_viajeros_salida(current_setting('test.vacia')::uuid)) = 0,
                  'una salida propia sin reservas devuelve cero filas (no es un error)');
select pg_temp.ok((select count(*) from public.lista_viajeros_salida(current_setting('test.pdMan')::uuid)) = 0,
                  'otra salida propia sin reservas tampoco trae filas de la de hoy');
reset role;

-- 3. lista_viajeros_salida: quien no puede ----------------------------------------------------------------------------
select pg_temp.como('patrimonio@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, current_setting('test.pdHoy')),
                         'DATOS_NO_DISPONIBLES', 'otra agencia: DATOS_NO_DISPONIBLES');
select pg_temp.ok((select count(*) from public.lista_viajeros_salida(current_setting('test.pdB')::uuid)) = 2,
                  'la otra agencia sí ve la lista de su propia salida (2 filas)');
reset role;
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, current_setting('test.pdB')),
                         'DATOS_NO_DISPONIBLES', 'la salida de otra agencia: DATOS_NO_DISPONIBLES');
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, gen_random_uuid()),
                         'DATOS_NO_DISPONIBLES', 'una fecha inexistente: DATOS_NO_DISPONIBLES (el mismo error)');
select pg_temp.falla_con($q$select * from public.lista_viajeros_salida(null)$q$,
                         'DATOS_NO_DISPONIBLES', 'una fecha nula: DATOS_NO_DISPONIBLES');
reset role;
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, current_setting('test.pdHoy')),
                         'DATOS_NO_DISPONIBLES', 'quien viaja (compró una reserva de la salida): DATOS_NO_DISPONIBLES');
reset role;
set local role anon;
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, current_setting('test.pdHoy')),
                         'permission denied', 'anon no ejecuta lista_viajeros_salida');
reset role;

-- 4. registrar_asistencia: fixtures ------------------------------------------------------------------------------------
select pg_temp.mk_reserva('r_hoy', current_setting('test.pdHoy')::uuid, 'andres@demo.com', 3, 'confirmada');
select pg_temp.mk_reserva('r_pend', current_setting('test.pdHoy')::uuid, 'camila@demo.com', 2, 'pendiente_pago');
select pg_temp.mk_reserva('r_canc', current_setting('test.pdHoy')::uuid, 'juandavid@demo.com', 2, 'cancelada');
select pg_temp.mk_reserva('r_man', current_setting('test.pdMan')::uuid, 'viajero@demo.com', 2, 'confirmada');
select pg_temp.mk_reserva('r_2', current_setting('test.pd2')::uuid, 'sebastian@demo.com', 2, 'confirmada');
select pg_temp.mk_reserva('r_2c', current_setting('test.pd2')::uuid, 'esteban@demo.com', 2, 'completada');
select pg_temp.mk_reserva('r_3', current_setting('test.pd3')::uuid, 'daniela@demo.com', 2, 'confirmada');
select pg_temp.mk_reserva('r_otra', current_setting('test.pdB')::uuid, 'mariana@demo.com', 2, 'confirmada');
select set_config('test.conteos_antes', pg_temp.conteos(), false);

-- 5. registrar_asistencia: la agencia dueña ---------------------------------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_hoy')::uuid, 2);
reset role;
select pg_temp.ok((select llegaron = 2 and checkin_at between now() - interval '1 minute' and now()
                     from bookings where id = current_setting('test.r_hoy')::uuid),
                  'confirmada hoy: guarda llegaron = 2 y checkin_at = now()');
select set_config('test.checkin_r_hoy', (select checkin_at::text from bookings where id = current_setting('test.r_hoy')::uuid), false);
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_hoy')::uuid, 3);
reset role;
select pg_temp.ok((select llegaron = 3 from bookings where id = current_setting('test.r_hoy')::uuid),
                  'llegaron = pax (3 de 3) es válido y reemplaza el registro anterior');
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_hoy')::uuid, 0);
reset role;
select pg_temp.ok((select llegaron = 0 and checkin_at is not null from bookings where id = current_setting('test.r_hoy')::uuid),
                  '0 = no se presentó: se guarda 0 y checkin_at');
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_hoy')::uuid, 1);
reset role;
select set_config('test.checkin_r_hoy', (select checkin_at::text from bookings where id = current_setting('test.r_hoy')::uuid), false);

-- Un rechazo no cambia lo guardado (llegaron = 1 y su checkin_at).
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 4)$q$, current_setting('test.r_hoy')),
                         'LLEGADAS_INVALIDAS', 'pax + 1 (4 de 3): LLEGADAS_INVALIDAS');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, -1)$q$, current_setting('test.r_hoy')),
                         'LLEGADAS_INVALIDAS', '-1: LLEGADAS_INVALIDAS');
reset role;
select pg_temp.ok((select llegaron = 1 and checkin_at::text = current_setting('test.checkin_r_hoy')
                     from bookings where id = current_setting('test.r_hoy')::uuid),
                  'un LLEGADAS_INVALIDAS no cambia llegaron ni checkin_at');

-- null borra el registro
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_hoy')::uuid, null);
reset role;
select pg_temp.ok((select llegaron is null and checkin_at is null from bookings where id = current_setting('test.r_hoy')::uuid),
                  'null borra el registro: llegaron y checkin_at vuelven a null');

-- Ventana de fechas
set local role authenticated;
select public.registrar_asistencia(current_setting('test.r_2')::uuid, 1);
select public.registrar_asistencia(current_setting('test.r_2c')::uuid, 2);
reset role;
select pg_temp.ok((select llegaron = 1 and checkin_at is not null from bookings where id = current_setting('test.r_2')::uuid)
                  and (select llegaron = 2 from bookings where id = current_setting('test.r_2c')::uuid),
                  'salió hace 2 días: todavía se puede registrar (confirmada y completada)');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_3')),
                         'CHECKIN_FUERA_DE_FECHA', 'salió hace 3 días: CHECKIN_FUERA_DE_FECHA');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_man')),
                         'CHECKIN_FUERA_DE_FECHA', 'sale mañana: CHECKIN_FUERA_DE_FECHA');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, null)$q$, current_setting('test.r_man')),
                         'CHECKIN_FUERA_DE_FECHA', 'sale mañana: tampoco se puede borrar el registro (null)');
reset role;
select pg_temp.ok((select count(*) = 0 from bookings
                    where (llegaron is not null or checkin_at is not null)
                      and id in (current_setting('test.r_3')::uuid, current_setting('test.r_man')::uuid)),
                  'un CHECKIN_FUERA_DE_FECHA no guarda nada');

-- Estado de la reserva
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_pend')),
                         'CHECKIN_NO_PERMITIDO', 'pendiente de pago: CHECKIN_NO_PERMITIDO');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_canc')),
                         'CHECKIN_NO_PERMITIDO', 'cancelada: CHECKIN_NO_PERMITIDO');
-- Precedencia: el estado y la propiedad se comprueban antes que el rango y la fecha
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 99)$q$, current_setting('test.r_pend')),
                         'CHECKIN_NO_PERMITIDO', 'pendiente con llegaron inválido: gana CHECKIN_NO_PERMITIDO');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 99)$q$, current_setting('test.r_man')),
                         'LLEGADAS_INVALIDAS', 'sale mañana con llegaron inválido: gana LLEGADAS_INVALIDAS (antes que la fecha)');
reset role;
select pg_temp.ok((select count(*) = 0 from bookings where llegaron is not null and id in (current_setting('test.r_pend')::uuid, current_setting('test.r_canc')::uuid)),
                  'los rechazos por estado no guardan nada');

-- Quien no es la agencia dueña: RESERVA_NO_EXISTE para todo
select pg_temp.como('patrimonio@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_hoy')),
                         'RESERVA_NO_EXISTE', 'la reserva de otra agencia: RESERVA_NO_EXISTE');
reset role;
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_otra')),
                         'RESERVA_NO_EXISTE', 'una reserva de la salida de otra agencia: RESERVA_NO_EXISTE');
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, gen_random_uuid()),
                         'RESERVA_NO_EXISTE', 'una reserva inexistente: RESERVA_NO_EXISTE');
select pg_temp.falla_con($q$select public.registrar_asistencia(null, 1)$q$,
                         'RESERVA_NO_EXISTE', 'una reserva nula: RESERVA_NO_EXISTE');
reset role;
select pg_temp.como('andres@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_hoy')),
                         'RESERVA_NO_EXISTE', 'quien compró la reserva no registra su propia llegada: RESERVA_NO_EXISTE');
reset role;
set local role anon;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 1)$q$, current_setting('test.r_hoy')),
                         'permission denied', 'anon no ejecuta registrar_asistencia');
reset role;
select pg_temp.ok((select llegaron is null and checkin_at is null from bookings where id = current_setting('test.r_hoy')::uuid)
                  and (select llegaron is null from bookings where id = current_setting('test.r_otra')::uuid),
                  'los rechazos por propiedad no guardan nada');

-- 6. La lista refleja el check-in ---------------------------------------------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select public.registrar_asistencia(current_setting('test.lpag')::uuid, 2);
select pg_temp.ok((select count(*) = 3 and bool_and(llegaron = 2 and checkin_at between now() - interval '1 minute' and now())
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                    where booking_id = current_setting('test.lpag')::uuid),
                  'la lista trae llegaron y checkin_at en cada fila de la reserva');
select pg_temp.ok((select count(*) = 2 and bool_and(llegaron is null and checkin_at is null)
                     from public.lista_viajeros_salida(current_setting('test.pdHoy')::uuid)
                    where booking_id in (current_setting('test.lpend')::uuid, current_setting('test.lpag1')::uuid)),
                  'las demás reservas de la lista siguen sin registrar');
reset role;

-- 7. El check de la columna rige también en escrituras directas ---------------------------------------------------------
select pg_temp.falla_con(format($q$update bookings set llegaron = pax + 1 where id = %L$q$, current_setting('test.r_hoy')),
                         'bookings_llegaron_rango', 'escritura directa: llegaron > pax viola el check');
select pg_temp.falla_con(format($q$update bookings set llegaron = -1 where id = %L$q$, current_setting('test.r_hoy')),
                         'bookings_llegaron_rango', 'escritura directa: llegaron < 0 viola el check');
update bookings set llegaron = 0 where id = current_setting('test.r_hoy')::uuid;
update bookings set llegaron = pax where id = current_setting('test.r_hoy')::uuid;
select pg_temp.ok((select llegaron = pax from bookings where id = current_setting('test.r_hoy')::uuid),
                  'escritura directa: 0 y pax son válidos');

-- 8. Las funciones no cambian nada más ----------------------------------------------------------------------------------
select pg_temp.ok(pg_temp.conteos() = current_setting('test.conteos_antes'),
                  'reservas, acompañantes, perfiles, pagos y fechas: mismos conteos que antes de llamar a las funciones');

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0031_salida_viajeros'
