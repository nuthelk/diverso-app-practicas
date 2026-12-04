-- Pruebas de la migración 0026 (fotos de los planes: bucket `plan-photos` y plans.fotos).
--   * El bucket limita cada archivo a 2 MB y admite solo image/webp e image/jpeg; sigue siendo público.
--   * La dueña sube, pisa y borra solo nombres del contrato en la carpeta de SU agencia:
--     `<agency_id>/<uuid>.<ext>` (foto principal) y `<agency_id>/<uuid>-640.<ext>` (copia para tarjetas), con
--     `<ext>` ∈ {webp, jpg} y `<uuid>` un v4 en minúsculas con guiones (es_foto_de_mi_agencia). Cualquier otro nombre,
--     otra carpeta o una subcarpeta: rechazo por RLS.
--   * El viajero, el admin y el anónimo no escriben ni borran; la lectura sigue siendo pública.
--   * plans.fotos admite como máximo 5 fotos (check plans_fotos_maximo, SQLSTATE 23514).
-- Uso (sobre la BD local ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0026_fotos_planes.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK (los objetos de
-- prueba son filas de storage.objects dentro de esa transacción; no se sube ningún archivo real).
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
-- Sentencias sobre plan-photos para un nombre dado.
create or replace function pg_temp.insert_photo(p_name text) returns text language sql as $$
  select format($q$insert into storage.objects (bucket_id, name) values ('plan-photos', %L)$q$, p_name) $$;
create or replace function pg_temp.delete_photo(p_name text) returns text language sql as $$
  select format($q$delete from storage.objects where bucket_id = 'plan-photos' and name = %L$q$, p_name) $$;
create or replace function pg_temp.touch_photo(p_name text) returns text language sql as $$
  select format($q$update storage.objects set metadata = '{"mimetype":"image/webp"}', version = gen_random_uuid()::text
                    where bucket_id = 'plan-photos' and name = %L$q$, p_name) $$;
create or replace function pg_temp.rename_photo(p_from text, p_to text) returns text language sql as $$
  select format($q$update storage.objects set name = %L where bucket_id = 'plan-photos' and name = %L$q$, p_to, p_from) $$;
-- n URLs públicas de fotos de la agencia A (para plans.fotos).
create or replace function pg_temp.photo_urls(p_count int) returns text[] language sql as $$
  select array(select 'http://127.0.0.1:54331/storage/v1/object/public/plan-photos/' || current_setting('t.a') || '/'
                      || gen_random_uuid()::text || '.webp'
                 from generate_series(1, p_count)) $$;

-- Fixtures: A = EcoAndes, B = Graffiti (dueñas reales de la BD local), V = viajero@demo.com ------------------------
select set_config('t.a', (select a.id::text from agencies a join auth.users u on u.id = a.owner_user_id
                           where u.email = 'ecoandes@demo.com'), false);
select set_config('t.b', (select a.id::text from agencies a join auth.users u on u.id = a.owner_user_id
                           where u.email = 'graffiti@demo.com'), false);
select set_config('t.v', (select id::text from auth.users where email = 'viajero@demo.com'), false);
select set_config('t.u' || i, gen_random_uuid()::text, false) from generate_series(0, 9) i;
-- Un UUID que no es v4 (versión 1 en la posición 15).
select set_config('t.u_v1', overlay(gen_random_uuid()::text placing '1' from 15 for 1), false);
-- Objetos existentes (como postgres: sin RLS): una foto de B y una foto vieja de A para borrarla.
insert into storage.objects (bucket_id, name) values ('plan-photos', pg_temp.t('b') || '/' || pg_temp.t('u0') || '.webp');
insert into storage.objects (bucket_id, name) values ('plan-photos', pg_temp.t('a') || '/' || pg_temp.t('u9') || '.jpg');
insert into storage.objects (bucket_id, name) values ('plan-photos', pg_temp.t('a') || '/' || pg_temp.t('u9') || '-640.jpg');

-- Storage prohíbe el DELETE directo salvo que la sesión marque que lo hace su API; así emula la prueba el borrado por
-- la API (las políticas RLS siguen aplicando igual). Es local a la transacción.
select set_config('storage.allow_delete_query', 'true', true);

-- 1. Estructura: límites del bucket, cuatro políticas y el helper cerrado a anon ---------------------------------
select pg_temp.ok((select file_size_limit = 2097152 from storage.buckets where id = 'plan-photos'),
                  'el bucket plan-photos limita cada archivo a 2 MB');
select pg_temp.ok((select allowed_mime_types::text[] @> array['image/webp', 'image/jpeg']
                          and cardinality(allowed_mime_types) = 2 from storage.buckets where id = 'plan-photos'),
                  'el bucket plan-photos solo admite image/webp e image/jpeg');
select pg_temp.ok((select public from storage.buckets where id = 'plan-photos'),
                  'el bucket sigue siendo público (el catálogo muestra las fotos por URL)');
select pg_temp.ok((select array_agg(policyname::text || ':' || cmd::text || ':' || array_to_string(roles, ',') order by policyname)
                     from pg_policies where schemaname = 'storage' and tablename = 'objects'
                      and policyname like 'plan_photos_%')
                  = array['plan_photos_delete:DELETE:authenticated', 'plan_photos_insert:INSERT:authenticated',
                          'plan_photos_read:SELECT:public', 'plan_photos_update:UPDATE:authenticated'],
                  'plan-photos tiene lectura pública e insert, update y delete solo para authenticated');
select pg_temp.ok((select qual = '(bucket_id = ''plan-photos''::text)' from pg_policies
                    where schemaname = 'storage' and tablename = 'objects' and policyname = 'plan_photos_read'),
                  'PRESERVE: plan_photos_read sigue siendo la lectura pública de 0001');
select pg_temp.ok(has_function_privilege('authenticated', 'public.es_foto_de_mi_agencia(text)', 'execute')
                  and not has_function_privilege('anon', 'public.es_foto_de_mi_agencia(text)', 'execute'),
                  'es_foto_de_mi_agencia: la ejecuta authenticated, no anon');

-- 2. La dueña escribe los nombres del contrato en su carpeta ------------------------------------------------------
select pg_temp.act_as('ecoandes@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.affected(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 1,
                  'la dueña sube <agency_id>/<uuid>.webp (foto principal)');
select pg_temp.ok(pg_temp.affected(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '-640.webp')) = 1,
                  'la dueña sube <agency_id>/<uuid>-640.webp (copia para tarjetas)');
select pg_temp.ok(pg_temp.affected(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u2') || '.jpg')) = 1,
                  'la dueña sube <agency_id>/<uuid>.jpg');
select pg_temp.ok(pg_temp.affected(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u2') || '-640.jpg')) = 1,
                  'la dueña sube <agency_id>/<uuid>-640.jpg');
select pg_temp.ok(pg_temp.affected(format($q$insert into storage.objects (bucket_id, name, metadata) values ('plan-photos', %L, '{"mimetype":"image/webp"}')
                                             on conflict (bucket_id, name) where archived_at is null
                                             do update set metadata = excluded.metadata, version = gen_random_uuid()::text$q$,
                                          pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 1,
                  'la dueña pisa su foto con un upsert (insert … on conflict do update, como upsert: true)');
select pg_temp.ok(pg_temp.affected(pg_temp.touch_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '-640.webp')) = 1,
                  'la dueña pisa su copia -640 con un update');
select pg_temp.ok(pg_temp.affected(pg_temp.rename_photo(pg_temp.t('a') || '/' || pg_temp.t('u2') || '.jpg',
                                                       pg_temp.t('a') || '/' || pg_temp.t('u3') || '.jpg')) = 1,
                  'la dueña renombra su foto a otro nombre del contrato');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('a') || '/' || pg_temp.t('u9') || '.jpg')) = 1,
                  'la dueña borra su foto principal');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('a') || '/' || pg_temp.t('u9') || '-640.jpg')) = 1,
                  'la dueña borra su copia -640');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'plan-photos'
                      and name like pg_temp.t('a') || '/%') = 4,
                  'la carpeta de A queda con lo subido menos lo borrado');

-- 3. Nombres fuera del contrato, otra carpeta o subcarpeta: rechazo -----------------------------------------------
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('b') || '/' || pg_temp.t('u4') || '.webp'),
                          'row-level security', 'no sube a la carpeta de otra agencia');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('u4') || '.webp'),
                          'row-level security', 'no sube sin carpeta de agencia');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/fotos/' || pg_temp.t('u4') || '.webp'),
                          'row-level security', 'no sube en una subcarpeta de su carpeta');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '/' || pg_temp.t('u5') || '.webp'),
                          'row-level security', 'no sube debajo de una carpeta con nombre de uuid');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/../' || pg_temp.t('b') || '/' || pg_temp.t('u4') || '.webp'),
                          'row-level security', 'no sube con .. en la ruta');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '.png'),
                          'row-level security', 'no sube un .png');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '.jpeg'),
                          'row-level security', 'no sube un .jpeg (el contrato es .jpg)');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '.WEBP'),
                          'row-level security', 'no sube una extensión en mayúsculas');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4')),
                          'row-level security', 'no sube un nombre sin extensión');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '.webp.html'),
                          'row-level security', 'no sube una doble extensión');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/foto-1.webp'),
                          'row-level security', 'no sube un nombre que no es un uuid');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || upper(pg_temp.t('u4')) || '.webp'),
                          'row-level security', 'no sube un uuid en mayúsculas');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || replace(pg_temp.t('u4'), '-', '') || '.webp'),
                          'row-level security', 'no sube un uuid sin guiones');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u_v1') || '.webp'),
                          'row-level security', 'no sube un uuid que no es v4');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '-640-640.webp'),
                          'row-level security', 'no sube una copia -640-640');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u4') || '-320.webp'),
                          'row-level security', 'no sube otro tamaño que -640');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/x' || pg_temp.t('u4') || '.webp'),
                          'row-level security', 'no sube un uuid con prefijo');
select pg_temp.fails_with(pg_temp.rename_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp',
                                               pg_temp.t('a') || '/' || pg_temp.t('u1') || '.png'),
                          'row-level security', 'no renombra su foto a un nombre fuera del contrato');
select pg_temp.fails_with(pg_temp.rename_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp',
                                               pg_temp.t('b') || '/' || pg_temp.t('u1') || '.webp'),
                          'row-level security', 'no mueve su foto a la carpeta de otra agencia');
select pg_temp.ok(pg_temp.affected(pg_temp.touch_photo(pg_temp.t('b') || '/' || pg_temp.t('u0') || '.webp')) = 0,
                  'no pisa la foto de otra agencia (0 filas)');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('b') || '/' || pg_temp.t('u0') || '.webp')) = 0,
                  'no borra la foto de otra agencia (0 filas)');
reset role;
select pg_temp.ok(exists (select 1 from storage.objects where bucket_id = 'plan-photos'
                             and name = pg_temp.t('b') || '/' || pg_temp.t('u0') || '.webp'),
                  'la foto de la otra agencia sigue intacta');

-- 4. El viajero, el admin y el anónimo no escriben ni borran; todos leen ------------------------------------------
select pg_temp.act_as('viajero@demo.com');
set role authenticated;
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u6') || '.webp'),
                          'row-level security', 'el viajero no sube a la carpeta de una agencia');
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('v') || '/' || pg_temp.t('u6') || '.webp'),
                          'row-level security', 'el viajero no sube a una carpeta con su propio id');
select pg_temp.ok(pg_temp.affected(pg_temp.touch_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 0,
                  'el viajero no pisa una foto de una agencia (0 filas)');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 0,
                  'el viajero no borra una foto de una agencia (0 filas)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'plan-photos'
                      and name = pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp') = 1,
                  'el viajero lee las fotos de los planes (lectura pública)');
reset role;
select pg_temp.act_as('admin@demo.com');
set role authenticated;
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u6') || '.webp'),
                          'row-level security', 'el admin no escribe en la carpeta de una agencia (igual que antes de 0026)');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 0,
                  'el admin no borra fotos de una agencia (0 filas)');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.fails_with(pg_temp.insert_photo(pg_temp.t('a') || '/' || pg_temp.t('u6') || '.webp'),
                          'row-level security', 'el anónimo no sube fotos');
select pg_temp.ok(pg_temp.affected(pg_temp.touch_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 0,
                  'el anónimo no pisa fotos (0 filas)');
select pg_temp.ok(pg_temp.affected(pg_temp.delete_photo(pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp')) = 0,
                  'el anónimo no borra fotos (0 filas)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'plan-photos'
                      and name = pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp') = 1,
                  'el anónimo lee las fotos de los planes (lectura pública)');
select pg_temp.fails_with(format($q$select public.es_foto_de_mi_agencia(%L)$q$, pg_temp.t('a') || '/' || pg_temp.t('u1') || '.webp'),
                          'permission denied', 'el anónimo no ejecuta es_foto_de_mi_agencia');
reset role;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'plan-photos'
                      and name like pg_temp.t('a') || '/%') = 4,
                  'las fotos de A siguen como las dejó A');

-- 5. plans.fotos: como máximo 5 fotos ---------------------------------------------------------------------------
select pg_temp.ok((select convalidated from pg_constraint
                    where conrelid = 'public.plans'::regclass and conname = 'plans_fotos_maximo' and contype = 'c'),
                  'plans_fotos_maximo existe y está validada (todos los planes tienen 5 fotos o menos)');
select set_config('t.plan_a', (select id::text from plans where agency_id = pg_temp.t('a')::uuid order by created_at, id limit 1), false);
select pg_temp.act_as('ecoandes@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.affected(format($q$update plans set fotos = %L where id = %L$q$,
                                          pg_temp.photo_urls(5), pg_temp.t('plan_a'))) = 1,
                  'la dueña guarda un plan con 5 fotos');
select pg_temp.ok((select cardinality(fotos) = 5 from plans where id = pg_temp.t('plan_a')::uuid),
                  'el plan queda con sus 5 fotos');
select pg_temp.violates(format($q$update plans set fotos = %L where id = %L$q$,
                               pg_temp.photo_urls(6), pg_temp.t('plan_a')),
                        '23514', 'plans_fotos_maximo', 'un plan con 6 fotos no se guarda');
select pg_temp.violates(format($q$update plans set fotos = fotos || %L::text where id = %L$q$,
                               (pg_temp.photo_urls(1))[1], pg_temp.t('plan_a')),
                        '23514', 'plans_fotos_maximo', 'agregar una sexta foto a un plan con 5 tampoco');
select pg_temp.ok((select cardinality(fotos) = 5 from plans where id = pg_temp.t('plan_a')::uuid),
                  'los rechazos no cambian las fotos guardadas');
select pg_temp.ok(pg_temp.affected(format($q$update plans set fotos = '{}' where id = %L$q$, pg_temp.t('plan_a'))) = 1,
                  'un plan sin fotos sigue siendo válido');
select pg_temp.violates(format($q$insert into plans (agency_id, titulo, destino, categoria, precio_cop, fotos)
                                  values (%L, 'TEST 0026 seis fotos', 'Jardín', 'naturaleza', 100000, %L)$q$,
                               pg_temp.t('a'), pg_temp.photo_urls(6)),
                        '23514', 'plans_fotos_maximo', 'crear un plan con 6 fotos tampoco');
select pg_temp.ok(pg_temp.affected(format($q$insert into plans (agency_id, titulo, destino, categoria, precio_cop, fotos)
                                             values (%L, 'TEST 0026 cinco fotos', 'Jardín', 'naturaleza', 100000, %L)$q$,
                                          pg_temp.t('a'), pg_temp.photo_urls(5))) = 1,
                  'crear un plan con 5 fotos sí');
reset role;
-- Sin sesión (service_role, mantenimiento) la restricción también aplica: es de la tabla.
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.violates(format($q$update plans set fotos = %L where id = %L$q$,
                               pg_temp.photo_urls(6), pg_temp.t('plan_a')),
                        '23514', 'plans_fotos_maximo', 'sin sesión tampoco se guardan 6 fotos');

\echo 'OK  0026_fotos_planes'
rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0026_fotos_planes'
