-- Pruebas de 0032: registro de agencias desde el panel (una agencia por dueño y solo rol `agencia` inscribe).
--   * una cuenta `agencia` inscribe su primera agencia (pendiente) sin problema;
--   * la misma cuenta no puede inscribir una segunda: 23505 sobre `agencies_owner_user_id_key`, sin dejar la fila;
--   * una cuenta `viajero` no inscribe una agencia a su nombre: RLS (42501), sin dejar la fila;
--   * el RNT repetido sigue rechazado: 23505 sobre `agencies_numero_rnt_key`;
--   * las agencias sin dueño (owner_user_id null) siguen permitidas, varias a la vez;
--   * `agencies_insert_own` conserva sus condiciones: dueño = quien llama y estado `pendiente`;
--   * la regla no se esquiva con el rol: un viajero no se cambia a `agencia` y `rol: admin` en los metadatos no da admin.
-- Crea sus propias cuentas (dentro de la transacción). Uso (sobre la BD local ya migrada; NO requiere db reset):
--   (echo "begin;"; cat supabase/tests/0032_agency_signup.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if not coalesce(p_cond, false) then raise exception 'FALLA: %', p_msg; end if;
  raise notice 'OK  %', p_msg;
end $$;
-- Crea una cuenta de Auth (el disparador handle_new_user crea su perfil con el rol pedido) y devuelve su id.
create or replace function pg_temp.crear_cuenta(p_email text, p_rol text) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  values (v, p_email, jsonb_build_object('nombre', p_email, 'rol', p_rol,
                                         'consentimiento_version', public.version_documentos_legales()), '{}');
  return v;
end $$;
create or replace function pg_temp.como_id(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_id::text, false);
end $$;
-- Ejecuta p_sql y exige que falle con ese SQLSTATE (y, si se da, sobre esa restricción).
create or replace function pg_temp.falla_con(p_sql text, p_sqlstate text, p_constraint text, p_msg text)
returns void language plpgsql as $$
declare v_state text; v_constraint text; v_err text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_constraint = constraint_name, v_err = message_text;
    if v_state = p_sqlstate and (p_constraint is null or v_constraint = p_constraint) then
      raise notice 'OK  % (% / %)', p_msg, v_state, coalesce(v_constraint, v_err); return;
    end if;
    raise exception 'FALLA: % — error inesperado: % / % / %', p_msg, v_state, v_constraint, v_err;
  end;
  raise exception 'FALLA: % — no lanzó %', p_msg, p_sqlstate;
end $$;
create or replace function pg_temp.agencia_de(p_dueno uuid, p_rnt text, p_estado text default 'pendiente') returns text
language sql as $$
  select format($q$insert into public.agencies (owner_user_id, nombre, numero_rnt, matricula_camara_comercio, estado_verificacion)
                   values (%L, 'T32', %L, '123456', %L)$q$, p_dueno, p_rnt, p_estado);
$$;
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

select set_config('t.agencia', pg_temp.crear_cuenta('t32-agencia@test.co', 'agencia')::text, false);
select set_config('t.viajero', pg_temp.crear_cuenta('t32-viajero@test.co', 'viajero')::text, false);
select pg_temp.ok((select rol::text from public.profiles where id = current_setting('t.agencia')::uuid) = 'agencia'
              and (select rol::text from public.profiles where id = current_setting('t.viajero')::uuid) = 'viajero',
                  'punto de partida: una cuenta con perfil «agencia» y otra «viajero»');

-- 1. La cuenta `agencia` inscribe su primera agencia -------------------------------------------------------------
select pg_temp.como_id(current_setting('t.agencia')::uuid);
set local role authenticated;
insert into public.agencies (owner_user_id, nombre, numero_rnt, matricula_camara_comercio)
values (current_setting('t.agencia')::uuid, 'T32 primera', '320001', '123456');
reset role;
select pg_temp.ok((select count(*) from public.agencies where owner_user_id = current_setting('t.agencia')::uuid
                      and estado_verificacion = 'pendiente') = 1,
                  'la cuenta «agencia» inscribe su primera agencia (pendiente)');

-- 2. Una segunda agencia del mismo dueño: índice único ------------------------------------------------------------
select pg_temp.como_id(current_setting('t.agencia')::uuid);
set local role authenticated;
select pg_temp.falla_con(pg_temp.agencia_de(current_setting('t.agencia')::uuid, '320002'),
                         '23505', 'agencies_owner_user_id_key', 'una segunda agencia del mismo dueño se rechaza');
reset role;
select pg_temp.ok((select count(*) from public.agencies where owner_user_id = current_setting('t.agencia')::uuid) = 1
              and (select count(*) from public.agencies where numero_rnt = '320002') = 0,
                  'el rechazo no deja la segunda fila');

-- 3. Una cuenta `viajero` no inscribe una agencia -----------------------------------------------------------------
select pg_temp.como_id(current_setting('t.viajero')::uuid);
set local role authenticated;
select pg_temp.falla_con(pg_temp.agencia_de(current_setting('t.viajero')::uuid, '320003'),
                         '42501', null, 'una cuenta «viajero» no inscribe una agencia a su nombre (RLS)');
reset role;
select pg_temp.ok((select count(*) from public.agencies where owner_user_id = current_setting('t.viajero')::uuid) = 0,
                  'el rechazo no deja ninguna agencia del viajero');

-- 4. Se conservan las condiciones previas de la política: dueño propio y estado pendiente -------------------------
select pg_temp.como_id(current_setting('t.agencia')::uuid);
set local role authenticated;
select pg_temp.falla_con(pg_temp.agencia_de(current_setting('t.viajero')::uuid, '320004'),
                         '42501', null, 'una cuenta «agencia» no inscribe una agencia a nombre de otra cuenta (RLS)');
reset role;
select pg_temp.como_id(pg_temp.crear_cuenta('t32-otra@test.co', 'agencia'));
set local role authenticated;
select pg_temp.falla_con(pg_temp.agencia_de(current_setting('request.jwt.claim.sub')::uuid, '320005', 'verificado'),
                         '42501', null, 'una cuenta «agencia» no inscribe una agencia ya verificada (RLS)');
reset role;

-- 5. El RNT repetido sigue rechazado ------------------------------------------------------------------------------
select pg_temp.como_id(pg_temp.crear_cuenta('t32-rnt@test.co', 'agencia'));
set local role authenticated;
select pg_temp.falla_con(pg_temp.agencia_de(current_setting('request.jwt.claim.sub')::uuid, '320001'),
                         '23505', 'agencies_numero_rnt_key', 'un RNT repetido se rechaza');
reset role;

-- 6. Las agencias sin dueño siguen permitidas, varias a la vez ------------------------------------------------------
insert into public.agencies (owner_user_id, nombre, numero_rnt, matricula_camara_comercio)
values (null, 'T32 sin dueño 1', '320006', '123456'),
       (null, 'T32 sin dueño 2', '320007', '123456'),
       (null, 'T32 sin dueño 3', '320008', '123456');
select pg_temp.ok((select count(*) from public.agencies where nombre like 'T32 sin dueño %' and owner_user_id is null) = 3,
                  'varias agencias con owner_user_id null conviven');

-- 7. El viajero no se cambia el rol para esquivar la regla --------------------------------------------------------
select pg_temp.como_id(current_setting('t.viajero')::uuid);
set local role authenticated;
select pg_temp.falla_con(format($q$update public.profiles set rol = 'agencia' where id = %L$q$, current_setting('t.viajero')),
                         '42501', null, 'una cuenta «viajero» no se cambia el rol a «agencia» (profiles_update_own)');
reset role;
select pg_temp.ok((select rol::text from public.profiles where id = current_setting('t.viajero')::uuid) = 'viajero',
                  'el rol del viajero no cambió');

-- 8. `rol: admin` en los metadatos de usuario no da admin ---------------------------------------------------------
select set_config('t.admin', pg_temp.crear_cuenta('t32-admin@test.co', 'admin')::text, false);
select pg_temp.ok((select rol::text from public.profiles where id = current_setting('t.admin')::uuid) = 'viajero',
                  'un registro con rol «admin» en raw_user_meta_data queda como viajero');

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0032_agency_signup'
