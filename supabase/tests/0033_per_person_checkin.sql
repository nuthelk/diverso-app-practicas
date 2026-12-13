-- Pruebas de la migración 0033 (check-in por persona en la página de la salida):
--   * booking_checkins(booking_id, orden, llego, checkin_at): un registro por cupo de la reserva (orden 0 = quien compra,
--     1..pax-1 = acompañantes). Sin fila = sin registrar. RLS activo y sin políticas: nadie la lee ni la escribe directo.
--   * registrar_asistencia_persona(booking, orden, llego): mismas compuertas y códigos que registrar_asistencia (0031) y,
--     para un cupo que no existe, LLEGADAS_INVALIDAS. null borra el registro de ese cupo. Un rechazo no cambia nada.
--   * bookings.llegaron / checkin_at son el total que se mantiene: llegaron = cupos con llego = true, o null si ningún cupo
--     está registrado; checkin_at = la última escritura, o null.
--   * registrar_asistencia(booking, llegaron) (0031) sigue sirviendo y reescribe los cupos: los primeros N llegaron, los
--     demás no; null los borra todos. Las dos representaciones nunca discrepan.
--   * lista_viajeros_salida suma llego, llego_at y registrado a cada fila; una reserva con datos trae SIEMPRE pax filas:
--     los cupos sin acompañante registrado salen con registrado = false y sin ningún dato personal.
-- Fixtures propios (planes, fechas y reservas creados aquí). Uso (sobre la BD local ya migrada; NO requiere db reset):
--   (echo "begin;"; cat supabase/tests/0033_per_person_checkin.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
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

-- Reserva de un viajero (la clave queda en test.<clave>); created_at = hace p_min minutos.
create or replace function pg_temp.mk_reserva(p_clave text, p_pd uuid, p_viajero text, p_pax int,
                                              p_estado public.booking_status default 'confirmada',
                                              p_min int default 0) returns uuid
language plpgsql as $$
declare v_id uuid;
begin
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado, created_at)
  values ('T33-' || p_clave, p_pd, pg_temp.uid(p_viajero), p_pax, 100000 * p_pax, p_estado,
          now() - p_min * interval '1 minute')
  returning id into v_id;
  perform set_config('test.' || p_clave, v_id::text, false);
  return v_id;
end $$;
create or replace function pg_temp.r(p_clave text) returns uuid language sql as $$
  select current_setting('test.' || p_clave)::uuid $$;

create or replace function pg_temp.mk_acompanante(p_clave text, p_orden int, p_nombre text) returns void
language sql as $$
  insert into booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento, numero_documento,
                                  celular, celular_emergencia)
  values (pg_temp.r(p_clave), p_orden, p_nombre, date '1985-03-02', 'cc', '1012345678', '3001112233', '3109998877')
$$;

-- Los cupos registrados de una reserva, como «0:t,1:f» (por orden); cadena vacía si no hay ninguno.
create or replace function pg_temp.cupos(p_clave text) returns text language sql as $$
  select coalesce(string_agg(c.orden || ':' || case when c.llego then 't' else 'f' end, ',' order by c.orden), '')
    from booking_checkins c where c.booking_id = pg_temp.r(p_clave)
$$;
create or replace function pg_temp.llegaron(p_clave text) returns smallint language sql as $$
  select llegaron from bookings where id = pg_temp.r(p_clave) $$;

-- La regla del total: en TODA la base, llegaron = cupos que llegaron (o null sin cupos registrados) y checkin_at es
-- null exactamente cuando no hay cupos registrados.
create or replace function pg_temp.consistente() returns boolean language sql as $$
  select not exists (
    select 1
      from bookings b
      left join lateral (select count(*) as n, count(*) filter (where c.llego) as si
                           from booking_checkins c where c.booking_id = b.id) k on true
     where b.llegaron is distinct from (case when k.n > 0 then k.si end)
        or (b.checkin_at is null) <> (k.n = 0)
        or exists (select 1 from booking_checkins c where c.booking_id = b.id and c.orden >= b.pax))
$$;

create or replace function pg_temp.conteos() returns text language sql as $$
  select (select count(*) from bookings) || '/' || (select count(*) from booking_companions) || '/'
      || (select count(*) from profiles) || '/' || (select count(*) from payments) || '/'
      || (select count(*) from plan_dates)
$$;

-- 0. Existen, con la forma pedida --------------------------------------------------------------------------------------
select pg_temp.ok((select array_agg(a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || case when a.attnotnull then ' not null' else '' end
                                    order by a.attnum)
                     from pg_attribute a
                    where a.attrelid = 'public.booking_checkins'::regclass and a.attnum > 0 and not a.attisdropped)
                  = array['booking_id uuid not null', 'orden smallint not null', 'llego boolean not null',
                          'checkin_at timestamp with time zone not null'],
                  'booking_checkins tiene booking_id, orden, llego y checkin_at, todas obligatorias');
select pg_temp.ok((select pg_get_constraintdef(c.oid) from pg_constraint c
                    where c.conrelid = 'public.booking_checkins'::regclass and c.contype = 'p') = 'PRIMARY KEY (booking_id, orden)'
                  and (select c.confrelid = 'public.bookings'::regclass and c.confdeltype = 'c' from pg_constraint c
                        where c.conrelid = 'public.booking_checkins'::regclass and c.contype = 'f'),
                  'la clave es (booking_id, orden) y los cupos se borran con su reserva (on delete cascade)');
select pg_temp.ok((select c.relrowsecurity from pg_class c where c.oid = 'public.booking_checkins'::regclass)
                  and not exists (select 1 from pg_policy p where p.polrelid = 'public.booking_checkins'::regclass),
                  'booking_checkins tiene RLS activo y ninguna política');
select pg_temp.ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r,
                                             unnest(array['select', 'insert', 'update', 'delete', 'truncate']) p
                               where has_table_privilege(r, 'public.booking_checkins', p)),
                  'ni anon ni authenticated tienen permisos sobre booking_checkins');
select pg_temp.ok((select bool_and(p.prosecdef and p.proconfig::text like '%search_path=public%') from pg_proc p
                    where p.oid in ('public.lista_viajeros_salida(uuid)'::regprocedure,
                                    'public.registrar_asistencia(uuid, integer)'::regprocedure,
                                    'public.registrar_asistencia_persona(uuid, integer, boolean)'::regprocedure)),
                  'las tres funciones son security definer con search_path fijo');
select pg_temp.ok((select bool_and(has_function_privilege('authenticated', f, 'execute')
                                   and not has_function_privilege('anon', f, 'execute')
                                   and not has_function_privilege('service_role', f, 'execute'))
                     from unnest(array['public.lista_viajeros_salida(uuid)', 'public.registrar_asistencia(uuid, integer)',
                                       'public.registrar_asistencia_persona(uuid, integer, boolean)']) f)
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid in ('public.lista_viajeros_salida(uuid)'::regprocedure,
                                                   'public.registrar_asistencia(uuid, integer)'::regprocedure,
                                                   'public.registrar_asistencia_persona(uuid, integer, boolean)'::regprocedure)
                                     and a.grantee = 0),
                  'solo authenticated ejecuta las tres funciones (ni anon, ni service_role, ni PUBLIC)');
select pg_temp.ok((select bool_and(not has_function_privilege(r, 'public.recalcular_llegadas(uuid)', 'execute'))
                     from unnest(array['anon', 'authenticated', 'service_role']) r)
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid = 'public.recalcular_llegadas(uuid)'::regprocedure and a.grantee = 0),
                  'recalcular_llegadas es interna: no la ejecuta ningún rol de la API');
select pg_temp.ok((select p.proargnames::text from pg_proc p where p.oid = 'public.lista_viajeros_salida(uuid)'::regprocedure)
                  = '{p_plan_date_id,booking_id,codigo,estado,pax,llegaron,checkin_at,datos_disponibles,orden,rol,nombre,tipo_documento,numero_documento,fecha_nacimiento,celular,celular_emergencia,correo,llego,llego_at,registrado}',
                  'lista_viajeros_salida devuelve las 16 columnas de 0031 y, al final, llego, llego_at y registrado');
select pg_temp.ok(pg_temp.consistente(),
                  'lo que ya estaba registrado antes de la migración quedó con sus cupos: el total coincide en toda la base');

-- 1. Fixtures ----------------------------------------------------------------------------------------------------------
select set_config('test.planA', pg_temp.mk_plan('ecoandes@demo.com', 'TEST Check-in A')::text, false);
select set_config('test.pdHoy', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 0)::text, false);
select set_config('test.pdMan', pg_temp.mk_fecha(current_setting('test.planA')::uuid, 1)::text, false);
select set_config('test.pd2', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -2)::text, false);
select set_config('test.pd3', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -3)::text, false);
select set_config('test.pd40', pg_temp.mk_fecha(current_setting('test.planA')::uuid, -40)::text, false);
select set_config('test.planB', pg_temp.mk_plan('patrimonio@demo.com', 'TEST Check-in B')::text, false);
select set_config('test.pdB', pg_temp.mk_fecha(current_setting('test.planB')::uuid, 0)::text, false);

update profiles set nombre = 'Santiago Gómez Arango' where id = pg_temp.uid('santiago@demo.com');
update profiles set nombre = 'Laura Vargas Rojas' where id = pg_temp.uid('laura@demo.com');
select set_config('test.corto_laura', public.nombre_corto_viajero('Laura Vargas Rojas'), false);

-- Salida de hoy (plan A), en el orden en que se crearon.
--   p3: 3 personas con sus 2 acompañantes.           leg: 3 personas SIN acompañantes (reserva vieja o de la demo).
--   par: 3 personas con solo el acompañante 1.       solo: 1 persona.
--   pend: sin pagar (2).   canc: cancelada (2).      del: pagada de 2 cuya cuenta se eliminó (sin acompañantes).
select pg_temp.mk_reserva('p3', pg_temp.r('pdHoy'), 'santiago@demo.com', 3, 'confirmada', 70);
select pg_temp.mk_acompanante('p3', 2, 'Segundo Acompañante Ruiz');
select pg_temp.mk_acompanante('p3', 1, 'Primer Acompañante Gómez');
select pg_temp.mk_reserva('leg', pg_temp.r('pdHoy'), 'andres@demo.com', 3, 'confirmada', 60);
select pg_temp.mk_reserva('par', pg_temp.r('pdHoy'), 'camila@demo.com', 3, 'confirmada', 50);
select pg_temp.mk_acompanante('par', 1, 'Único Acompañante Soto');
select pg_temp.mk_reserva('solo', pg_temp.r('pdHoy'), 'mariana@demo.com', 1, 'confirmada', 40);
select pg_temp.mk_reserva('pend', pg_temp.r('pdHoy'), 'laura@demo.com', 2, 'pendiente_pago', 30);
select pg_temp.mk_acompanante('pend', 1, 'Acompañante Pendiente Soto');
select pg_temp.mk_reserva('canc', pg_temp.r('pdHoy'), 'juandavid@demo.com', 2, 'cancelada', 20);
select pg_temp.mk_reserva('del', pg_temp.r('pdHoy'), 'sebastian@demo.com', 2, 'confirmada', 10);
select pg_temp.mk_acompanante('del', 1, 'Acompañante Cuenta Borrada');
update bookings set viajero_id = null where id = pg_temp.r('del');
-- Otras fechas del plan A y la otra agencia.
select pg_temp.mk_reserva('man', pg_temp.r('pdMan'), 'viajero@demo.com', 2);
select pg_temp.mk_reserva('d2', pg_temp.r('pd2'), 'daniela@demo.com', 2);
select pg_temp.mk_reserva('d2c', pg_temp.r('pd2'), 'esteban@demo.com', 2, 'completada');
select pg_temp.mk_reserva('d3', pg_temp.r('pd3'), 'daniela@demo.com', 2);
select pg_temp.mk_reserva('d40', pg_temp.r('pd40'), 'esteban@demo.com', 2, 'completada');
select pg_temp.mk_acompanante('d40', 1, 'Acompañante Cuarenta Días');
select pg_temp.mk_reserva('otra', pg_temp.r('pdB'), 'daniela@demo.com', 2);
select set_config('test.conteos_antes', pg_temp.conteos(), false);

-- 2. Nadie lee ni escribe booking_checkins directo -----------------------------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select pg_temp.falla_con($q$select * from public.booking_checkins$q$, 'permission denied',
                         'la agencia no lee booking_checkins directo');
select pg_temp.falla_con(format($q$insert into public.booking_checkins (booking_id, orden, llego) values (%L, 0, true)$q$, pg_temp.r('p3')),
                         'permission denied', 'la agencia no inserta en booking_checkins directo');
select pg_temp.falla_con($q$update public.booking_checkins set llego = true$q$, 'permission denied',
                         'la agencia no actualiza booking_checkins directo');
select pg_temp.falla_con($q$delete from public.booking_checkins$q$, 'permission denied',
                         'la agencia no borra de booking_checkins directo');
reset role;
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select pg_temp.falla_con($q$select * from public.booking_checkins$q$, 'permission denied',
                         'quien compró tampoco lee booking_checkins');
reset role;
set local role anon;
select pg_temp.falla_con($q$select * from public.booking_checkins$q$, 'permission denied', 'anon no lee booking_checkins');
reset role;

-- 3. registrar_asistencia_persona: la agencia dueña marca a cada persona ------------------------------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 1, true);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '1:t' and pg_temp.llegaron('p3') = 1
                  and (select checkin_at between now() - interval '1 minute' and now() from bookings where id = pg_temp.r('p3'))
                  and (select checkin_at between now() - interval '1 minute' and now() from booking_checkins
                        where booking_id = pg_temp.r('p3') and orden = 1),
                  'un acompañante llega sin quien compró: solo su cupo queda registrado, llegaron = 1 y checkin_at = now()');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 0, false);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '0:f,1:t' and pg_temp.llegaron('p3') = 1,
                  'quien compró no se presentó: su cupo queda en false y llegaron sigue contando solo a quienes llegaron');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 2, true);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '0:f,1:t,2:t' and pg_temp.llegaron('p3') = 2, 'el último cupo (pax - 1) es válido: llegaron = 2');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 1, false);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '0:f,1:f,2:t' and pg_temp.llegaron('p3') = 1, 'corregir un cupo reemplaza su registro (no duplica)');

-- Marcar de nuevo lo mismo no mueve la hora de ese cupo; cambiarlo sí.
update booking_checkins set checkin_at = now() - interval '3 hours' where booking_id = pg_temp.r('p3');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 2, true);
select public.registrar_asistencia_persona(pg_temp.r('p3'), 0, true);
reset role;
select pg_temp.ok((select checkin_at < now() - interval '2 hours' from booking_checkins where booking_id = pg_temp.r('p3') and orden = 2)
                  and (select checkin_at > now() - interval '1 minute' from booking_checkins where booking_id = pg_temp.r('p3') and orden = 0)
                  and pg_temp.cupos('p3') = '0:t,1:f,2:t' and pg_temp.llegaron('p3') = 2,
                  'repetir el mismo valor conserva la hora de ese cupo; cambiarlo la pone en now()');

-- null borra el registro de ese cupo; sin cupos registrados el total vuelve a null.
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 2, null);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '0:t,1:f' and pg_temp.llegaron('p3') = 1
                  and (select checkin_at is not null from bookings where id = pg_temp.r('p3')),
                  'null borra solo ese cupo y el total se recalcula');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 0, null);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '1:f' and pg_temp.llegaron('p3') = 0,
                  'queda un solo cupo y es «no se presentó»: llegaron = 0, no null');
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 1, null);
select public.registrar_asistencia_persona(pg_temp.r('p3'), 1, null);
reset role;
select pg_temp.ok(pg_temp.cupos('p3') = '' and pg_temp.llegaron('p3') is null
                  and (select checkin_at is null from bookings where id = pg_temp.r('p3')),
                  'sin ningún cupo registrado llegaron y checkin_at vuelven a null (borrar dos veces no falla)');

-- Cupos sin acompañante registrado (reserva vieja) y reservas de una persona.
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('leg'), 2, true);
select public.registrar_asistencia_persona(pg_temp.r('solo'), 0, true);
select public.registrar_asistencia_persona(pg_temp.r('del'), 1, true);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '2:t' and pg_temp.llegaron('leg') = 1,
                  'un cupo pagado sin acompañante registrado también se marca');
select pg_temp.ok(pg_temp.cupos('solo') = '0:t' and pg_temp.llegaron('solo') = 1, 'reserva de una persona: el cupo 0');
select pg_temp.ok(pg_temp.cupos('del') = '1:t' and pg_temp.llegaron('del') = 1, 'reserva pagada de una cuenta eliminada: sus cupos se marcan igual');

-- Ventana de fechas: hasta 2 días después (confirmada y completada).
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('d2'), 0, true);
select public.registrar_asistencia_persona(pg_temp.r('d2c'), 1, false);
reset role;
select pg_temp.ok(pg_temp.llegaron('d2') = 1 and pg_temp.llegaron('d2c') = 0,
                  'salió hace 2 días: todavía se puede registrar (confirmada y completada)');
select pg_temp.ok(pg_temp.consistente(), 'tras las escrituras por persona el total coincide con los cupos');
select set_config('test.estado_antes', (select string_agg(b.id::text || '=' || coalesce(b.llegaron::text, '-') || '@' || coalesce(b.checkin_at::text, '-'), ';' order by b.id)
                                           from bookings b)
                                        || '|' || (select coalesce(string_agg(c.booking_id::text || ':' || c.orden || ':' || c.llego || '@' || c.checkin_at, ';' order by c.booking_id, c.orden), '')
                                                     from booking_checkins c), false);

-- 4. registrar_asistencia_persona: rechazos ----------------------------------------------------------------------------
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 3, true)$q$, pg_temp.r('p3')),
                         'LLEGADAS_INVALIDAS', 'cupo = pax (3 de una reserva de 3): LLEGADAS_INVALIDAS');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, -1, true)$q$, pg_temp.r('p3')),
                         'LLEGADAS_INVALIDAS', 'cupo -1: LLEGADAS_INVALIDAS');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, null, true)$q$, pg_temp.r('p3')),
                         'LLEGADAS_INVALIDAS', 'cupo nulo: LLEGADAS_INVALIDAS');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 1, true)$q$, pg_temp.r('solo')),
                         'LLEGADAS_INVALIDAS', 'reserva de una persona: el cupo 1 no existe');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 3, null)$q$, pg_temp.r('p3')),
                         'LLEGADAS_INVALIDAS', 'borrar un cupo que no existe: LLEGADAS_INVALIDAS');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('pend')),
                         'CHECKIN_NO_PERMITIDO', 'pendiente de pago: CHECKIN_NO_PERMITIDO');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('canc')),
                         'CHECKIN_NO_PERMITIDO', 'cancelada: CHECKIN_NO_PERMITIDO');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('d3')),
                         'CHECKIN_FUERA_DE_FECHA', 'salió hace 3 días: CHECKIN_FUERA_DE_FECHA');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('man')),
                         'CHECKIN_FUERA_DE_FECHA', 'sale mañana: CHECKIN_FUERA_DE_FECHA');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, null)$q$, pg_temp.r('man')),
                         'CHECKIN_FUERA_DE_FECHA', 'sale mañana: tampoco se puede borrar el registro (null)');
-- Precedencia, la misma de registrar_asistencia: propiedad, estado, cupo y fecha.
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 99, true)$q$, pg_temp.r('pend')),
                         'CHECKIN_NO_PERMITIDO', 'pendiente con cupo inválido: gana CHECKIN_NO_PERMITIDO');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 99, true)$q$, pg_temp.r('man')),
                         'LLEGADAS_INVALIDAS', 'sale mañana con cupo inválido: gana LLEGADAS_INVALIDAS (antes que la fecha)');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('otra')),
                         'RESERVA_NO_EXISTE', 'una reserva de la salida de otra agencia: RESERVA_NO_EXISTE');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, gen_random_uuid()),
                         'RESERVA_NO_EXISTE', 'una reserva inexistente: RESERVA_NO_EXISTE');
select pg_temp.falla_con($q$select public.registrar_asistencia_persona(null, 0, true)$q$,
                         'RESERVA_NO_EXISTE', 'una reserva nula: RESERVA_NO_EXISTE');
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 99, true)$q$, pg_temp.r('otra')),
                         'RESERVA_NO_EXISTE', 'reserva ajena con cupo inválido: gana RESERVA_NO_EXISTE');
reset role;
select pg_temp.como('patrimonio@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('p3')),
                         'RESERVA_NO_EXISTE', 'otra agencia: RESERVA_NO_EXISTE');
reset role;
select pg_temp.como('santiago@demo.com');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('p3')),
                         'RESERVA_NO_EXISTE', 'quien compró la reserva no registra su propia llegada: RESERVA_NO_EXISTE');
reset role;
set local role anon;
select pg_temp.falla_con(format($q$select public.registrar_asistencia_persona(%L, 0, true)$q$, pg_temp.r('p3')),
                         'permission denied', 'anon no ejecuta registrar_asistencia_persona');
reset role;
select pg_temp.ok(current_setting('test.estado_antes')
                  = (select string_agg(b.id::text || '=' || coalesce(b.llegaron::text, '-') || '@' || coalesce(b.checkin_at::text, '-'), ';' order by b.id)
                       from bookings b)
                    || '|' || (select coalesce(string_agg(c.booking_id::text || ':' || c.orden || ':' || c.llego || '@' || c.checkin_at, ';' order by c.booking_id, c.orden), '')
                                 from booking_checkins c),
                  'ningún rechazo cambia un cupo, ni llegaron, ni checkin_at de ninguna reserva');

-- 5. registrar_asistencia (0031) reescribe los cupos: las dos representaciones no discrepan ----------------------------
select pg_temp.como('ecoandes@demo.com');
set local role authenticated;
select public.registrar_asistencia(pg_temp.r('leg'), 2);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '0:t,1:t,2:f' and pg_temp.llegaron('leg') = 2,
                  'registrar_asistencia(2 de 3): los dos primeros cupos llegaron y el tercero no (lo que había por persona se reemplaza)');
-- La hora de un cupo que no cambia se conserva; la de uno que cambia, no.
update booking_checkins set checkin_at = now() - interval '3 hours' where booking_id = pg_temp.r('leg');
set local role authenticated;
select public.registrar_asistencia(pg_temp.r('leg'), 3);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '0:t,1:t,2:t' and pg_temp.llegaron('leg') = 3
                  and (select count(*) filter (where checkin_at < now() - interval '2 hours') = 2
                              and count(*) filter (where orden = 2 and checkin_at > now() - interval '1 minute') = 1
                         from booking_checkins where booking_id = pg_temp.r('leg'))
                  and (select checkin_at > now() - interval '1 minute' from bookings where id = pg_temp.r('leg')),
                  'registrar_asistencia(pax): todos llegaron; quien ya estaba marcado conserva su hora');
set local role authenticated;
select public.registrar_asistencia(pg_temp.r('leg'), 0);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '0:f,1:f,2:f' and pg_temp.llegaron('leg') = 0,
                  'registrar_asistencia(0): ningún cupo llegó (no se presentó), llegaron = 0');
set local role authenticated;
select public.registrar_asistencia(pg_temp.r('leg'), 3);
select public.registrar_asistencia_persona(pg_temp.r('leg'), 1, false);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '0:t,1:f,2:t' and pg_temp.llegaron('leg') = 2,
                  '«marcar todos» y luego corregir a una persona: llegaron = 2');
set local role authenticated;
select public.registrar_asistencia(pg_temp.r('leg'), null);
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '' and pg_temp.llegaron('leg') is null
                  and (select checkin_at is null from bookings where id = pg_temp.r('leg')),
                  'registrar_asistencia(null): borra todos los cupos, llegaron y checkin_at');
set local role authenticated;
select pg_temp.falla_con(format($q$select public.registrar_asistencia(%L, 4)$q$, pg_temp.r('leg')),
                         'LLEGADAS_INVALIDAS', 'registrar_asistencia conserva sus rechazos (4 de 3)');
reset role;
select pg_temp.ok(pg_temp.cupos('leg') = '' and pg_temp.consistente(),
                  'tras mezclar las dos funciones el total coincide con los cupos en toda la base');

-- 6. lista_viajeros_salida: el estado de cada persona y un cupo por cada persona pagada --------------------------------
set local role authenticated;
select public.registrar_asistencia_persona(pg_temp.r('p3'), 0, false);
select public.registrar_asistencia_persona(pg_temp.r('p3'), 2, true);
select public.registrar_asistencia_persona(pg_temp.r('leg'), 1, true);
select pg_temp.ok((select array_agg(l.booking_id::text || ':' || l.orden order by l.ord)
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) with ordinality as l(booking_id, codigo, estado, pax, llegaron, checkin_at, datos_disponibles, orden, rol, nombre, tipo_documento, numero_documento, fecha_nacimiento, celular, celular_emergencia, correo, llego, llego_at, registrado, ord))
                  = array[pg_temp.r('p3') || ':0', pg_temp.r('p3') || ':1', pg_temp.r('p3') || ':2',
                          pg_temp.r('leg') || ':0', pg_temp.r('leg') || ':1', pg_temp.r('leg') || ':2',
                          pg_temp.r('par') || ':0', pg_temp.r('par') || ':1', pg_temp.r('par') || ':2',
                          pg_temp.r('solo') || ':0',
                          pg_temp.r('pend') || ':0',
                          pg_temp.r('del') || ':0', pg_temp.r('del') || ':1'],
                  'cada reserva con datos trae pax filas (orden 0..pax-1), la pendiente una sola y la cancelada ninguna; por created_at y orden');
select pg_temp.ok((select string_agg(orden || ':' || coalesce(llego::text, 'null'), ',' order by orden) = '0:false,1:null,2:true'
                          and bool_and(llegaron = 1 and registrado and datos_disponibles)
                          and bool_and((llego is null) = (llego_at is null))
                          and bool_and(llego_at is null or llego_at between now() - interval '1 minute' and now())
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('p3')),
                  'cada fila trae lo suyo: no se presentó (false), sin registrar (null) y llegó (true), con su hora; llegaron es el total');
select pg_temp.ok((select rol = 'comprador' and nombre = 'Santiago Gómez Arango' and correo = 'santiago@demo.com'
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('p3') and orden = 0)
                  and (select rol = 'acompanante' and nombre = 'Primer Acompañante Gómez' and numero_documento = '1012345678' and correo is null
                         from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('p3') and orden = 1),
                  'quien compra y sus acompañantes registrados conservan los datos de 0031');
select pg_temp.ok((select count(*) = 2 and count(*) filter (where rol = 'acompanante' and not registrado and datos_disponibles
                          and nombre is null and tipo_documento is null and numero_documento is null and fecha_nacimiento is null
                          and celular is null and celular_emergencia is null and correo is null
                          and codigo = 'T33-leg' and pax = 3 and estado = 'confirmada' and llegaron = 1) = 2
                          and count(*) filter (where orden = 1 and llego and llego_at is not null) = 1
                          and count(*) filter (where orden = 2 and llego is null and llego_at is null) = 1
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('leg') and orden > 0)
                  and (select registrado and rol = 'comprador' and llego is null
                         from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('leg') and orden = 0),
                  'reserva vieja sin acompañantes: sus 2 cupos salen con registrado = false, sin ningún dato personal y con su llegada');
select pg_temp.ok((select string_agg(orden || ':' || registrado || ':' || coalesce(nombre, '-'), ',' order by orden)
                          = '0:true:Comprador,1:true:Único Acompañante Soto,2:false:-'
                     from (select orden, registrado, case when orden = 0 then 'Comprador' else nombre end as nombre
                             from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('par')) t),
                  'reserva con un acompañante de dos: el registrado con sus datos y el que falta como cupo sin datos');
select pg_temp.ok((select count(*) = 1 and bool_and(orden = 0 and rol = 'comprador' and registrado and llego and llego_at is not null and llegaron = 1)
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('solo')),
                  'reserva de una persona: una sola fila, con su llegada');
select pg_temp.ok((select count(*) = 1 and bool_and(orden = 0 and not datos_disponibles and registrado and llego is null and llego_at is null
                          and llegaron is null and nombre = current_setting('test.corto_laura') and nombre <> 'Laura Vargas Rojas' and numero_documento is null)
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('pend')),
                  'pendiente de pago: sigue con una sola fila de nombre corto (aunque pax = 2), sin llegada por persona');
select pg_temp.ok((select count(*) = 2
                          and count(*) filter (where orden = 0 and rol = 'comprador' and registrado and nombre = 'Viajero' and llego is null) = 1
                          and count(*) filter (where orden = 1 and rol = 'acompanante' and not registrado and nombre is null and llego) = 1
                     from public.lista_viajeros_salida(pg_temp.r('pdHoy')) where booking_id = pg_temp.r('del')),
                  'cuenta eliminada con reserva pagada: «Viajero» y un cupo sin datos por el acompañante que se borró');
reset role;
-- Fuera de la ventana de datos (completada hace 40 días): una sola fila con el total, aunque tenga cupos registrados.
insert into booking_checkins (booking_id, orden, llego) values (pg_temp.r('d40'), 0, true), (pg_temp.r('d40'), 1, false);
update bookings set llegaron = 1, checkin_at = now() - interval '40 days' where id = pg_temp.r('d40');
set local role authenticated;
select pg_temp.ok((select count(*) = 1 and bool_and(orden = 0 and rol = 'comprador' and not datos_disponibles and registrado
                          and llegaron = 1 and checkin_at is not null and llego is null and llego_at is null
                          and numero_documento is null and correo is null)
                     from public.lista_viajeros_salida(pg_temp.r('pd40'))),
                  'completada de hace 40 días: una sola fila de nombre corto con el total (llegaron = 1) y sin detalle por persona');
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, pg_temp.r('pdB')),
                         'DATOS_NO_DISPONIBLES', 'la salida de otra agencia sigue dando DATOS_NO_DISPONIBLES');
reset role;
set local role anon;
select pg_temp.falla_con(format($q$select * from public.lista_viajeros_salida(%L)$q$, pg_temp.r('pdHoy')),
                         'permission denied', 'anon sigue sin ejecutar lista_viajeros_salida');
reset role;

-- 7. Las funciones no cambian nada más y los cupos se van con su reserva ------------------------------------------------
select pg_temp.ok(pg_temp.conteos() = current_setting('test.conteos_antes'),
                  'reservas, acompañantes, perfiles, pagos y fechas: mismos conteos que antes de llamar a las funciones');
select pg_temp.ok((select count(*) > 0 from booking_checkins where booking_id = pg_temp.r('p3')), 'la reserva p3 tiene cupos registrados');
delete from bookings where id = pg_temp.r('p3');
select pg_temp.ok((select count(*) = 0 from booking_checkins where booking_id = pg_temp.r('p3')),
                  'al borrar la reserva se borran sus cupos registrados');
select pg_temp.ok(pg_temp.consistente(), 'al terminar, el total coincide con los cupos en toda la base');

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0033_per_person_checkin'
