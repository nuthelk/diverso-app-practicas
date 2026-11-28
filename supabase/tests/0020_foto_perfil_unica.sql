-- Pruebas de la migración 0020 (una sola foto de perfil por viajero: `profile-photos/<uid>/avatar`, que se pisa).
-- Cada viajero sube y pisa solo `<su id>/avatar`; ya no puede crear otros nombres en su carpeta (la cuota es un
-- objeto); las fotos de 0019 (`<uid>/<archivo>.<ext>`) se siguen leyendo y borrando, pero no se pisan ni se
-- renombran; `foto_path` nuevo solo puede ser `<id>/avatar` si existe; nadie más (ni el anónimo) ve ni toca el avatar.
-- Uso (sobre la BD local ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0020_foto_perfil_unica.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK (los objetos
-- de prueba son filas de storage.objects dentro de esa transacción; no se sube ningún archivo real).
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.como(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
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
do $$ begin execute format('grant usage on schema %I to authenticated, anon', pg_my_temp_schema()::regnamespace); end $$;

-- Usuarios de prueba: V = viajero@demo.com, S = santiago@demo.com (viajeros reales de la BD local) -----------------
select set_config('t.v', (select id::text from auth.users where email = 'viajero@demo.com'), false);
select set_config('t.s', (select id::text from auth.users where email = 'santiago@demo.com'), false);
select set_config('t.v_avatar', current_setting('t.v') || '/avatar', false);
select set_config('t.s_avatar', current_setting('t.s') || '/avatar', false);
select set_config('t.e', (select id::text from auth.users where email = 'ecoandes@demo.com'), false);
-- Objetos existentes (como postgres: sin RLS): dos fotos de V subidas con 0019 (nombres viejos), el avatar y una
-- foto vieja de S, un svg en la carpeta de V (nunca fue una foto de perfil) y un `<V>/avatar` en OTRO bucket.
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/1764300000000.jpg');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/1764200000000.webp');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.s_avatar'));
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.s') || '/foto-s.jpg');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/vector.svg');
insert into storage.objects (bucket_id, name) values ('plan-photos', current_setting('t.v_avatar'));

-- 0. Storage prohíbe el DELETE directo en SQL (`storage.protect_delete()`): limpiar fotos va por la API de Storage --
select pg_temp.falla_con(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                current_setting('t.s') || '/foto-s.jpg'),
                         'Direct deletion from storage tables is not allowed',
                         'un DELETE directo en storage.objects falla aunque sea postgres (la limpieza va por la API)');
-- Desde aquí la prueba emula el borrado por la API (las políticas RLS siguen aplicando igual). Local a la transacción.
select set_config('storage.allow_delete_query', 'true', true);

-- 1. Estructura: cuatro políticas, dos funciones y el bucket como estaba ------------------------------------------
select pg_temp.ok((select array_agg(policyname::text || ':' || cmd::text || ':' || array_to_string(roles, ',') order by policyname)
                     from pg_policies where schemaname = 'storage' and tablename = 'objects'
                      and policyname like 'profile_photos_%')
                  = array['profile_photos_delete:DELETE:authenticated', 'profile_photos_insert:INSERT:authenticated',
                          'profile_photos_select:SELECT:authenticated', 'profile_photos_update:UPDATE:authenticated'],
                  'profile-photos tiene sus cuatro políticas (select, insert, update, delete), solo para authenticated');
select pg_temp.ok(has_function_privilege('authenticated', 'public.es_avatar_de_mi_perfil(text)', 'execute')
                  and not has_function_privilege('anon', 'public.es_avatar_de_mi_perfil(text)', 'execute'),
                  'es_avatar_de_mi_perfil: la ejecuta authenticated, no anon');
select pg_temp.ok(has_function_privilege('authenticated', 'public.es_foto_de_mi_perfil(text)', 'execute')
                  and not has_function_privilege('anon', 'public.es_foto_de_mi_perfil(text)', 'execute'),
                  'PRESERVE: es_foto_de_mi_perfil (los nombres de 0019) sigue igual de cerrada');
select pg_temp.ok((select not public and file_size_limit = 5242880
                          and allowed_mime_types::text[] @> array['image/png', 'image/jpeg', 'image/webp']
                          and cardinality(allowed_mime_types) = 3
                     from storage.buckets where id = 'profile-photos'),
                  'PRESERVE: el bucket sigue privado, de 5 MB y solo png/jpeg/webp (el tipo real lo exige Storage)');

-- 2. El viajero sube y pisa su avatar, y nada más -----------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v_avatar'), current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza <id>/avatar mientras no existe (el de otro bucket no cuenta)');
select pg_temp.ok(pg_temp.filas(format($q$insert into storage.objects (bucket_id, name, metadata) values ('profile-photos', %L, '{"mimetype":"image/jpeg"}')$q$,
                                       current_setting('t.v_avatar'))) = 1,
                  'el viajero sube <uid>/avatar (sin extensión, como la app)');
select pg_temp.ok(pg_temp.filas(format($q$insert into storage.objects (bucket_id, name, metadata) values ('profile-photos', %L, '{"mimetype":"image/png"}')
                                          on conflict (bucket_id, name) where archived_at is null
                                          do update set metadata = excluded.metadata, version = gen_random_uuid()::text$q$,
                                       current_setting('t.v_avatar'))) = 1,
                  'el viajero pisa su avatar con un upsert (insert … on conflict do update, como upsert: true)');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{"mimetype":"image/webp"}', version = gen_random_uuid()::text
                                          where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 1,
                  'el viajero pisa su avatar con un update');
select pg_temp.ok((select count(*) = 1 and bool_and(metadata->>'mimetype' = 'image/webp') from storage.objects
                    where bucket_id = 'profile-photos' and name = current_setting('t.v_avatar')),
                  'pisar no crea otro objeto: sigue habiendo UN avatar, con lo último que se subió');
select pg_temp.ok((select array_agg(name order by name) from storage.objects where bucket_id = 'profile-photos'
                      and name like current_setting('t.v') || '/%')
                  = array[current_setting('t.v') || '/1764200000000.webp', current_setting('t.v') || '/1764300000000.jpg',
                          current_setting('t.v_avatar')],
                  'el viajero lee su avatar y sus fotos de 0019 (el svg no es una foto de perfil)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name not like current_setting('t.v') || '/%') = 0,
                  'el viajero no lee el avatar ni las fotos de otro viajero');

select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/1764400000000.jpg'),
                         'row-level security', 'ya no sube un nombre de 0019 (<uid>/<timestamp>.jpg): la cuota es un objeto');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/otra.png'),
                         'row-level security', 'no sube ningún otro nombre de imagen en su carpeta');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/avatar.jpg'),
                         'row-level security', 'no sube avatar con extensión');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/Avatar'),
                         'row-level security', 'no sube Avatar (el nombre es exacto, en minúsculas)');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v_avatar') || '/otra'),
                         'row-level security', 'no sube debajo de avatar/');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/sub/avatar'),
                         'row-level security', 'no sube un avatar en una subcarpeta');
select pg_temp.falla_con($q$insert into storage.objects (bucket_id, name) values ('profile-photos', 'avatar')$q$,
                         'row-level security', 'no sube un avatar fuera de su carpeta');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.s_avatar')),
                         'row-level security', 'no sube (ni pisa) el avatar de otro viajero');

select pg_temp.falla_con(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                current_setting('t.v') || '/renombrada.jpg', current_setting('t.v_avatar')),
                         'row-level security', 'no renombra su avatar a otro nombre (sería un segundo objeto)');
select pg_temp.falla_con(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                current_setting('t.s_avatar') || '-movida', current_setting('t.v_avatar')),
                         'row-level security', 'no mueve su avatar a la carpeta de otro viajero');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{"mimetype":"image/png"}'
                                          where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/1764300000000.jpg')) = 0,
                  'una foto de 0019 ya no se pisa (0 filas): solo se lee o se borra');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/1764300000099.jpg', current_setting('t.v') || '/1764300000000.jpg')) = 0,
                  'una foto de 0019 tampoco se renombra (0 filas)');

select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{}' where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.s_avatar'))) = 0,
                  'no pisa el avatar de otro viajero (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.s_avatar'))) = 0,
                  'no borra el avatar de otro viajero (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.s') || '/foto-s.jpg')) = 0,
                  'no borra una foto de 0019 de otro viajero (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/1764200000000.webp')) = 1,
                  'el viajero borra una foto suya de 0019 (la limpieza al pasar al avatar)');
reset role;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name in (current_setting('t.s_avatar'), current_setting('t.s') || '/foto-s.jpg')) = 2,
                  'el avatar y la foto vieja del otro viajero siguen intactos');

-- 3. Otro viajero, una agencia y el anónimo no ven ni tocan el avatar de V ----------------------------------------
select pg_temp.como('santiago@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name like current_setting('t.v') || '/%') = 0,
                  'otro viajero no lee el avatar de V');
select pg_temp.ok((select array_agg(name order by name) from storage.objects where bucket_id = 'profile-photos')
                  = array[current_setting('t.s_avatar'), current_setting('t.s') || '/foto-s.jpg'],
                  'otro viajero lee solo lo suyo: su avatar y su foto de 0019');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)
                                   on conflict (bucket_id, name) where archived_at is null do update set metadata = '{}'$q$,
                                current_setting('t.v_avatar')),
                         'row-level security', 'otro viajero no pisa el avatar de V con un upsert');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{}' where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 0,
                  'otro viajero no pisa el avatar de V con un update (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 0,
                  'otro viajero no borra el avatar de V (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/1764300000000.jpg')) = 0,
                  'otro viajero no borra una foto de 0019 de V (0 filas)');
reset role;
select pg_temp.como('ecoandes@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos') = 0,
                  'una agencia no lee avatares');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.e') || '/avatar.png'),
                         'row-level security', 'una agencia tampoco llena su carpeta con otros nombres');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos') = 0,
                  'el anónimo no lee avatares ni fotos de 0019');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v_avatar')),
                         'row-level security', 'el anónimo no sube un avatar');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{}' where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 0,
                  'el anónimo no pisa un avatar (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 0,
                  'el anónimo no borra un avatar (0 filas)');
select pg_temp.falla_con(format($q$select public.es_avatar_de_mi_perfil(%L)$q$, current_setting('t.v_avatar')),
                         'permission denied', 'el anónimo no ejecuta es_avatar_de_mi_perfil');
reset role;
select pg_temp.ok((select metadata->>'mimetype' = 'image/webp' from storage.objects
                    where bucket_id = 'profile-photos' and name = current_setting('t.v_avatar')),
                  'el avatar de V sigue como lo dejó V');

-- 4. foto_path: un valor NUEVO solo puede ser <id>/avatar y debe existir --------------------------------------------
-- La fila de V como la dejó 0019: foto_path con un nombre viejo (se escribe sin el guardia, como antes de 0020).
alter table profiles disable trigger profiles_guard_datos;
update profiles set foto_path = current_setting('t.v') || '/1764300000000.jpg' where id = current_setting('t.v')::uuid;
alter table profiles enable trigger profiles_guard_datos;
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.filas(format($q$update profiles set nombre = 'Valentina R.' where id = %L$q$, current_setting('t.v'))) = 1,
                  'un foto_path viejo que no cambia no se revalida: editar el nombre sigue funcionando');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = %L where id = %L$q$,
                                       current_setting('t.v') || '/1764300000000.jpg', current_setting('t.v'))) = 1,
                  'reescribir el MISMO foto_path viejo tampoco se revalida (no cambió)');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/1764200000000.webp', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza otro nombre de 0019 (aunque el patrón viejo lo aceptaba)');
-- Otro nombre viejo de V que sí existe (se agrega como postgres: con 0020 ya no se puede subir).
reset role;
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/1764100000000.png');
set role authenticated;
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/1764100000000.png', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza un nombre de 0019 aunque el objeto exista');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.s_avatar'), current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza el avatar de otro viajero (existe, pero no es el suyo)');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                upper(current_setting('t.v_avatar')), current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza <ID>/AVATAR (el nombre es exacto)');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v_avatar') || '.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza <id>/avatar.jpg');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = %L where id = %L$q$,
                                       current_setting('t.v_avatar'), current_setting('t.v'))) = 1,
                  'foto_path pasa del nombre viejo a <id>/avatar cuando el avatar existe (lo que hace la app)');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = %L where id = %L$q$,
                                       current_setting('t.v_avatar'), current_setting('t.v'))) = 1,
                  'volver a guardar <id>/avatar no cambia nada y no falla');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/1764300000000.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'del avatar no se puede volver a un nombre de 0019');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/1764300000000.jpg')) = 1,
                  'después de guardar el avatar, el viajero borra la foto vieja');
select pg_temp.ok((select foto_path = current_setting('t.v_avatar') from profiles where id = current_setting('t.v')::uuid),
                  'los rechazos no cambian el foto_path guardado');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = null where id = %L$q$, current_setting('t.v'))) = 1,
                  'foto_path acepta null (quitar la foto)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v_avatar'))) = 1,
                  'y después el viajero borra su avatar');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v_avatar'), current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'con el avatar borrado, foto_path ya no lo acepta');
reset role;
-- Sin sesión (seed, mantenimiento) el guardia también aplica.
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/1764100000000.png', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'sin sesión tampoco se acepta un nombre de 0019');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = %L where id = %L$q$,
                                       current_setting('t.s_avatar'), current_setting('t.s'))) = 1,
                  'sin sesión se acepta <id>/avatar si existe (el de S, en su fila)');

\echo 'OK  0020_foto_perfil_unica'
rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0020_foto_perfil_unica'
