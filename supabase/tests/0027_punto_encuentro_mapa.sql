-- Pruebas de la migración 0027 (punto de encuentro en el mapa: plans.punto_encuentro_lat y plans.punto_encuentro_lng).
--   * Las dos columnas existen, son numeric(8,6) y numeric(9,6), aceptan null y no tienen default: un plan nuevo
--     nace sin pin. La dirección escrita sigue en plans.punto_encuentro (text), sin cambios.
--   * Van juntas: las dos o ninguna (check plans_punto_encuentro_coordenadas_completas, SQLSTATE 23514).
--   * Latitud entre -90 y 90 (plans_punto_encuentro_lat_rango) y longitud entre -180 y 180
--     (plans_punto_encuentro_lng_rango), bordes incluidos. Se redondean a 6 decimales (~11 cm). Una latitud con
--     |lat| >= 100 ni siquiera cabe en numeric(8,6): falla antes del check con 22003 (numeric field overflow).
--   * La dueña guarda, cambia y quita el pin por la API como authenticated, igual que punto_encuentro (no hay grants
--     por columna ni guardias que filtren columnas de plans); otra agencia, el viajero y el anónimo no lo cambian
--     (RLS: 0 filas). Sin sesión (service_role, mantenimiento) los checks también aplican: son de la tabla.
--   * El viajero lee las coordenadas de un plan publicado (la misma visibilidad que el resto del plan); las de un
--     borrador, no. El anónimo no lee planes, como antes.
-- Uso (sobre la BD local ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0027_punto_encuentro_mapa.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

-- Sesión de la API como el usuario de ese correo ('' = un JWT sin sub).
create or replace function pg_temp.act_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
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
-- Falla con ese SQLSTATE y esa restricción exactos (lo que el panel traduce a un mensaje).
create or replace function pg_temp.violates(p_sql text, p_state text, p_constraint text, p_msg text)
returns void language plpgsql as $$
declare v_state text; v_constraint text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_constraint = constraint_name;
    if v_state = p_state and v_constraint = p_constraint then
      raise notice 'OK  % (% %: %)', p_msg, v_state, v_constraint, sqlerrm; return;
    end if;
    raise exception 'FALLA: % — error inesperado: % % (%)', p_msg, v_state, v_constraint, sqlerrm;
  end;
  raise exception 'FALLA: % — no lanzó % %', p_msg, p_state, p_constraint;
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

create or replace function pg_temp.t(p_key text) returns text language sql as $$
  select current_setting('t.' || p_key) $$;
-- Sentencia que pone (o quita, con null) el pin de un plan.
create or replace function pg_temp.set_pin(p_plan text, p_lat numeric, p_lng numeric) returns text language sql as $$
  select format($q$update plans set punto_encuentro_lat = %L, punto_encuentro_lng = %L where id = %L$q$,
                p_lat, p_lng, p_plan) $$;
-- Sentencia que crea un plan de la agencia A con ese pin.
create or replace function pg_temp.insert_plan(p_title text, p_lat numeric, p_lng numeric) returns text language sql as $$
  select format($q$insert into plans (agency_id, titulo, destino, categoria, precio_cop, punto_encuentro,
                                      punto_encuentro_lat, punto_encuentro_lng)
                   values (%L, %L, 'Guatapé', 'naturaleza', 100000, 'Malecón de Guatapé', %L, %L)$q$,
                pg_temp.t('a'), p_title, p_lat, p_lng) $$;
-- El pin guardado de un plan, como texto: '6.244203,-75.581211' (',' si no tiene pin).
create or replace function pg_temp.pin(p_plan text) returns text language sql as $$
  select concat_ws(',', coalesce(punto_encuentro_lat::text, ''), coalesce(punto_encuentro_lng::text, ''))
    from plans where id = p_plan::uuid $$;

-- Fixtures: A = EcoAndes, B = Graffiti (dueñas reales de la BD local, verificadas), V = viajero@demo.com -----------
select set_config('t.a', (select a.id::text from agencies a join auth.users u on u.id = a.owner_user_id
                           where u.email = 'ecoandes@demo.com'), false);
select set_config('t.b', (select a.id::text from agencies a join auth.users u on u.id = a.owner_user_id
                           where u.email = 'graffiti@demo.com'), false);
-- Un plan publicado de A, un plan de B y un plan en borrador (el de Patrimonio, agencia pendiente).
select set_config('t.plan_a', (select id::text from plans where agency_id = pg_temp.t('a')::uuid and estado = 'publicado'
                                order by created_at, id limit 1), false);
select set_config('t.plan_b', (select id::text from plans where agency_id = pg_temp.t('b')::uuid
                                order by created_at, id limit 1), false);
select set_config('t.plan_draft', (select p.id::text from plans p join agencies a on a.id = p.agency_id
                                     join auth.users u on u.id = a.owner_user_id
                                    where u.email = 'patrimonio@demo.com' and p.estado = 'borrador'
                                    order by p.created_at, p.id limit 1), false);
select pg_temp.ok((select estado = 'publicado' and public.agencia_habilitada(agency_id) from plans
                    where id = pg_temp.t('plan_a')::uuid),
                  'fixture: el plan de A está publicado y su agencia habilitada (el viajero lo ve)');
select pg_temp.ok((select estado = 'borrador' from plans where id = pg_temp.t('plan_draft')::uuid),
                  'fixture: hay un plan en borrador');

-- 1. Estructura: dos columnas nulables sin default y tres checks validados ------------------------------------------
select pg_temp.ok((select format_type(atttypid, atttypmod) = 'numeric(8,6)' and not attnotnull and not atthasdef
                     from pg_attribute where attrelid = 'public.plans'::regclass and attname = 'punto_encuentro_lat'
                      and not attisdropped),
                  'plans.punto_encuentro_lat es numeric(8,6), acepta null y no tiene default');
select pg_temp.ok((select format_type(atttypid, atttypmod) = 'numeric(9,6)' and not attnotnull and not atthasdef
                     from pg_attribute where attrelid = 'public.plans'::regclass and attname = 'punto_encuentro_lng'
                      and not attisdropped),
                  'plans.punto_encuentro_lng es numeric(9,6), acepta null y no tiene default');
select pg_temp.ok((select format_type(atttypid, atttypmod) = 'text' and attnotnull
                     from pg_attribute where attrelid = 'public.plans'::regclass and attname = 'punto_encuentro'),
                  'PRESERVE: plans.punto_encuentro sigue siendo el texto de la dirección');
select pg_temp.ok((select array_agg(conname::text order by conname) from pg_constraint
                    where conrelid = 'public.plans'::regclass and contype = 'c' and convalidated
                      and conname like 'plans_punto_encuentro_%')
                  = array['plans_punto_encuentro_coordenadas_completas', 'plans_punto_encuentro_lat_rango',
                          'plans_punto_encuentro_lng_rango'],
                  'los tres checks del pin existen y están validados');
select pg_temp.ok(has_column_privilege('authenticated', 'public.plans', 'punto_encuentro', 'update')
                  and has_column_privilege('authenticated', 'public.plans', 'punto_encuentro_lat', 'update')
                  and has_column_privilege('authenticated', 'public.plans', 'punto_encuentro_lng', 'update')
                  and has_column_privilege('authenticated', 'public.plans', 'punto_encuentro_lat', 'select')
                  and has_column_privilege('authenticated', 'public.plans', 'punto_encuentro_lng', 'select'),
                  'authenticated lee y actualiza las dos columnas igual que punto_encuentro (el RLS decide las filas)');

-- 2. La dueña guarda, cambia y quita el pin por la API ---------------------------------------------------------------
select pg_temp.act_as('ecoandes@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.affected(format($q$update plans set punto_encuentro = 'Parque de El Poblado, entrada por la 10',
                                                       punto_encuentro_lat = 6.210512, punto_encuentro_lng = -75.570763
                                              where id = %L$q$, pg_temp.t('plan_a'))) = 1,
                  'la dueña guarda la dirección y el pin juntos');
select pg_temp.ok(pg_temp.pin(pg_temp.t('plan_a')) = '6.210512,-75.570763', 'el plan queda con su pin');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 6.24420349, -75.58121151)) = 1,
                  'la dueña mueve el pin con más de 6 decimales (lo que da el mapa)');
select pg_temp.ok(pg_temp.pin(pg_temp.t('plan_a')) = '6.244203,-75.581212',
                  'las coordenadas se redondean a 6 decimales');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 90, 180)) = 1,
                  'los bordes 90 / 180 son válidos');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), -90, -180)) = 1,
                  'los bordes -90 / -180 son válidos');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), null, null)) = 1,
                  'la dueña quita el pin (las dos en null)');
select pg_temp.ok(pg_temp.pin(pg_temp.t('plan_a')) = ',', 'el plan queda sin pin');
select pg_temp.ok(pg_temp.affected(pg_temp.insert_plan('TEST 0027 sin pin', null, null)) = 1,
                  'crear un plan sin pin sigue siendo válido');
select pg_temp.ok((select punto_encuentro_lat is null and punto_encuentro_lng is null from plans
                    where titulo = 'TEST 0027 sin pin'),
                  'un plan creado sin coordenadas nace sin pin (sin default)');
select pg_temp.ok(pg_temp.affected(pg_temp.insert_plan('TEST 0027 con pin', 6.232500, -75.158000)) = 1,
                  'crear un plan con pin');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 6.210512, -75.570763)) = 1,
                  'la dueña vuelve a poner el pin');

-- 3. Rechazos: pin a medias o fuera de rango ---------------------------------------------------------------------------
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 6.2, null),
                        '23514', 'plans_punto_encuentro_coordenadas_completas', 'solo la latitud no se guarda');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), null, -75.5),
                        '23514', 'plans_punto_encuentro_coordenadas_completas', 'solo la longitud tampoco');
select pg_temp.violates(format($q$update plans set punto_encuentro_lng = null where id = %L$q$, pg_temp.t('plan_a')),
                        '23514', 'plans_punto_encuentro_coordenadas_completas',
                        'quitar solo una coordenada de un plan con pin tampoco');
select pg_temp.violates(pg_temp.insert_plan('TEST 0027 pin a medias', 6.2, null),
                        '23514', 'plans_punto_encuentro_coordenadas_completas', 'crear un plan con el pin a medias tampoco');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 90.000001, -75.5),
                        '23514', 'plans_punto_encuentro_lat_rango', 'una latitud mayor que 90 no se guarda');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), -90.5, -75.5),
                        '23514', 'plans_punto_encuentro_lat_rango', 'una latitud menor que -90 tampoco');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 6.2, 180.000001),
                        '23514', 'plans_punto_encuentro_lng_rango', 'una longitud mayor que 180 no se guarda');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 6.2, -181),
                        '23514', 'plans_punto_encuentro_lng_rango', 'una longitud menor que -180 tampoco');
select pg_temp.violates(pg_temp.insert_plan('TEST 0027 fuera de rango', 6.2, 200),
                        '23514', 'plans_punto_encuentro_lng_rango', 'crear un plan con el pin fuera de rango tampoco');
select pg_temp.fails_with(pg_temp.set_pin(pg_temp.t('plan_a'), 100, -75.5),
                          'numeric field overflow', 'una latitud de 100 no cabe en numeric(8,6) (22003, antes del check)');
select pg_temp.ok(pg_temp.pin(pg_temp.t('plan_a')) = '6.210512,-75.570763',
                  'los rechazos no cambian el pin guardado');
reset role;
-- Sin sesión (service_role, mantenimiento) los checks también aplican: son de la tabla.
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 6.2, null),
                        '23514', 'plans_punto_encuentro_coordenadas_completas', 'sin sesión tampoco se guarda un pin a medias');
select pg_temp.violates(pg_temp.set_pin(pg_temp.t('plan_a'), 91, -75.5),
                        '23514', 'plans_punto_encuentro_lat_rango', 'sin sesión tampoco una latitud fuera de rango');

-- 4. Otra agencia, el viajero y el anónimo no cambian el pin ----------------------------------------------------------
select pg_temp.act_as('graffiti@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 4.711000, -74.072100)) = 0,
                  'otra agencia no cambia el pin de un plan ajeno (0 filas)');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), null, null)) = 0,
                  'otra agencia no quita el pin de un plan ajeno (0 filas)');
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_b'), 6.252800, -75.567300)) = 1,
                  'PRESERVE: esa agencia sí pone el pin en su propio plan');
reset role;
select pg_temp.act_as('viajero@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 4.711000, -74.072100)) = 0,
                  'el viajero no cambia el pin de un plan (0 filas)');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok(pg_temp.affected(pg_temp.set_pin(pg_temp.t('plan_a'), 4.711000, -74.072100)) = 0,
                  'el anónimo no cambia el pin de un plan (0 filas)');
reset role;
select pg_temp.ok(pg_temp.pin(pg_temp.t('plan_a')) = '6.210512,-75.570763',
                  'el pin del plan de A sigue como lo dejó A');

-- 5. Lectura: el viajero ve el pin de un plan publicado, no el de un borrador ----------------------------------------
-- El borrador recibe un pin como postgres (sin RLS) para comprobar que no se filtra.
update plans set punto_encuentro_lat = 6.267800, punto_encuentro_lng = -75.568900 where id = pg_temp.t('plan_draft')::uuid;
select pg_temp.act_as('viajero@demo.com');
set role authenticated;
select pg_temp.ok((select punto_encuentro_lat = 6.210512 and punto_encuentro_lng = -75.570763 from plans
                    where id = pg_temp.t('plan_a')::uuid),
                  'el viajero lee las coordenadas de un plan publicado');
select pg_temp.ok((select count(*) from plans where id = pg_temp.t('plan_draft')::uuid) = 0,
                  'el viajero no ve el pin de un plan en borrador (no ve el plan)');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok((select count(*) from plans where id = pg_temp.t('plan_a')::uuid) = 0,
                  'el anónimo no lee planes (como antes de 0027)');
reset role;

\echo 'OK  0027_punto_encuentro_mapa'
rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0027_punto_encuentro_mapa'
