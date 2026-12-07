-- Pruebas de la migración 0019 (datos del viajero: fecha de nacimiento, documento y foto de perfil en el
-- bucket privado `profile-photos`).
-- Cada viajero lee y escribe solo `profile-photos/<su id>/<archivo>` y solo imágenes (png, jpg, jpeg, webp;
-- máx. 5 MB); nadie más ve esas fotos ni el documento de la fila de `profiles` (salvo el admin, como antes);
-- los checks y el guardia `guard_profile_datos` rechazan datos incompletos o inválidos; el `rol` sigue fijo.
-- (0020) La foto pasa a ser UN objeto por viajero, `<su id>/avatar`, que se pisa: ya no se suben ni se guardan en
-- `foto_path` otros nombres; las fotos de 0019 (`<uid>/<archivo>.<ext>`) se siguen leyendo y borrando. Las
-- pruebas de abajo que subían o guardaban esos nombres ahora usan el avatar (marcadas con «(0020)»); lo propio de
-- 0020 está en `0020_foto_perfil_unica.sql`.
-- Uso (sobre la BD local ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0019_datos_viajero.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK (los
-- objetos de prueba son filas de storage.objects dentro de esa transacción; no se sube ningún archivo real).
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
-- Hoy y mañana en Bogotá (el guardia compara con la fecha de Bogotá, no con la del servidor ni la de la sesión).
select set_config('t.hoy', ((now() at time zone 'America/Bogota')::date)::text, false);
select set_config('t.manana', ((now() at time zone 'America/Bogota')::date + 1)::text, false);
-- Objetos existentes (como postgres: sin RLS): la foto de S, una foto vieja de V, un svg en la carpeta de V (no
-- se puede subir por la API, pero el guardia no debe aceptarlo) y un objeto de V con el mismo nombre en otro bucket.
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.s') || '/foto-s.jpg');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/vieja.jpg');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/vector.svg');
insert into storage.objects (bucket_id, name) values ('plan-photos', current_setting('t.v') || '/otro-bucket.jpg');

-- Storage prohíbe el DELETE directo salvo que la sesión marque que lo hace su API; así emula la prueba el borrado
-- por la API (las políticas RLS siguen aplicando igual). Es local a la transacción.
select set_config('storage.allow_delete_query', 'true', true);

-- 0. Seed: la cuenta demo del viajero ya trae sus datos (antes de que las pruebas de abajo los cambien) ------------
select pg_temp.ok((select fecha_nacimiento is not null and tipo_documento = 'cc'
                          and numero_documento ~ '^[0-9]{4,20}$' and telefono ~ '^3[0-9]{9}$'
                     from profiles where id = current_setting('t.v')::uuid),
                  'viajero@demo.com tiene fecha de nacimiento, cédula, número y celular (el checkout no la manda a «Completa tus datos»)');
select pg_temp.ok((select fecha_nacimiento is null and tipo_documento is null and numero_documento is null and foto_path is null
                     from profiles where id = current_setting('t.s')::uuid),
                  'santiago@demo.com queda sin los datos del paso 2 (para ver «Completa tus datos»)');

-- 1. Tipo y columnas nuevas de profiles ------------------------------------------------------------------------------
select pg_temp.ok(enum_range(null::public.document_type)::text = '{cc,ce,ti,pasaporte,ppt,rc}',
                  'document_type: cc, ce, ti, pasaporte, ppt y rc (valores de la BD, en español; rc llegó con 0029)');
select pg_temp.ok((select array_agg(column_name::text || ':' || udt_name::text order by column_name)
                     from information_schema.columns
                    where table_schema = 'public' and table_name = 'profiles'
                      and column_name in ('fecha_nacimiento', 'tipo_documento', 'numero_documento', 'foto_path'))
                  = array['fecha_nacimiento:date', 'foto_path:text', 'numero_documento:text', 'tipo_documento:document_type'],
                  'profiles suma fecha_nacimiento, tipo_documento, numero_documento y foto_path');
select pg_temp.ok((select bool_and(is_nullable = 'YES') from information_schema.columns
                    where table_schema = 'public' and table_name = 'profiles'
                      and column_name in ('fecha_nacimiento', 'tipo_documento', 'numero_documento', 'foto_path')),
                  'las cuatro admiten null: el paso 2 del registro se puede saltar');

-- 2. Bucket privado de 5 MB, solo png/jpeg/webp -----------------------------------------------------------------------
select pg_temp.ok((select not public from storage.buckets where id = 'profile-photos'),
                  'el bucket profile-photos es PRIVADO (la foto es dato personal: URL firmada)');
select pg_temp.ok((select file_size_limit = 5242880 from storage.buckets where id = 'profile-photos'),
                  'el bucket profile-photos limita cada archivo a 5 MB');
select pg_temp.ok((select allowed_mime_types::text[] @> array['image/png', 'image/jpeg', 'image/webp']
                          and cardinality(allowed_mime_types) = 3 from storage.buckets where id = 'profile-photos'),
                  'el bucket profile-photos solo admite image/png, image/jpeg e image/webp');
select pg_temp.ok((select public and file_size_limit = 2097152 from storage.buckets where id = 'agency-logos')
                  and (select public and file_size_limit = 2097152 from storage.buckets where id = 'plan-photos'),
                  'PRESERVE: agency-logos y plan-photos siguen públicos y de 2 MB (plan-photos desde 0026)');

-- 3. El viajero escribe y lee solo su carpeta ---------------------------------------------------------------------------
-- (0020) Con 0019 el viajero subía `<uid>/<timestamp>.jpg`, png, webp y jpeg (también en mayúsculas); ahora solo
-- sube `<uid>/avatar`. Esas fotos quedan como objetos que ya existían (se crean como postgres) y se siguen leyendo.
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/1764300000000.jpg');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/foto.png');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/foto.webp');
insert into storage.objects (bucket_id, name) values ('profile-photos', current_setting('t.v') || '/foto.JPEG');
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.filas(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                       current_setting('t.v') || '/avatar')) = 1,
                  '(0020) el viajero sube su foto a su carpeta (<uid>/avatar, como la app)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name like current_setting('t.v') || '/%') = 6,
                  'el viajero lee sus fotos (el avatar, las 4 de 0019 con jpg, png, webp y JPEG, y la vieja; el svg no es una foto de perfil)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name not like current_setting('t.v') || '/%') = 0,
                  'el viajero no lee la foto de otro viajero');

select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.s') || '/intruso.jpg'),
                         'row-level security', 'no sube a la carpeta de otro viajero');
select pg_temp.falla_con($q$insert into storage.objects (bucket_id, name) values ('profile-photos', 'suelta.jpg')$q$,
                         'row-level security', 'no sube fuera de una carpeta');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/sub/anidada.jpg'),
                         'row-level security', 'no sube a una subcarpeta (solo <uid>/<archivo>)');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/vector.svg'),
                         'row-level security', 'no sube un svg (puede llevar scripts)');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/pagina.html'),
                         'row-level security', 'no sube un html');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/sin-extension'),
                         'row-level security', 'no sube un archivo sin extensión');

-- (0020) Lo que se actualiza es el avatar (lo pisa el upsert); una foto de 0019 ya no se toca.
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set metadata = '{"mimetype":"image/png"}' where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/avatar')) = 1,
                  '(0020) el viajero actualiza su avatar (upsert del cliente de Storage)');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/foto-2.png', current_setting('t.v') || '/foto.png')) = 0,
                  '(0020) una foto de 0019 ya no se actualiza (0 filas)');
select pg_temp.falla_con(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                current_setting('t.s') || '/movida.png', current_setting('t.v') || '/avatar'),
                         'row-level security', 'no mueve su foto a la carpeta de otro viajero');
select pg_temp.falla_con(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                current_setting('t.v') || '/foto-2.html', current_setting('t.v') || '/avatar'),
                         'row-level security', 'no renombra su foto a una extensión no permitida');
select pg_temp.ok(pg_temp.filas(format($q$update storage.objects set name = %L where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.s') || '/cambiada.jpg', current_setting('t.s') || '/foto-s.jpg')) = 0,
                  'no actualiza la foto de otro viajero (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.s') || '/foto-s.jpg')) = 0,
                  'no borra la foto de otro viajero (0 filas)');
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/foto.webp')) = 1,
                  'el viajero borra un objeto de su carpeta (la foto anterior, al reemplazarla; (0020) una de 0019)');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'plan-photos') > 0,
                  'PRESERVE: el viajero sigue leyendo las fotos de los planes (plan-photos es público)');
reset role;
select pg_temp.ok(exists (select 1 from storage.objects where bucket_id = 'profile-photos'
                            and name = current_setting('t.s') || '/foto-s.jpg'),
                  'la foto del otro viajero sigue intacta');

-- El otro viajero, una agencia, el admin y el anónimo no leen ni escriben en la carpeta de V ------------------------
select pg_temp.como('santiago@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name like current_setting('t.v') || '/%') = 0,
                  'otro viajero no lee las fotos de V');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos') = 1,
                  'otro viajero solo lee la suya');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/de-santiago.jpg'),
                         'row-level security', 'otro viajero no sube a la carpeta de V');
reset role;
select pg_temp.como('ecoandes@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos') = 0,
                  'una agencia no lee fotos de perfil');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/de-agencia.jpg'),
                         'row-level security', 'una agencia no sube a la carpeta de un viajero');
reset role;
select pg_temp.como('admin@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos'
                      and name like current_setting('t.v') || '/%') = 0,
                  'el admin tampoco lee las fotos de perfil (nadie más las necesita hoy)');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'profile-photos') = 0,
                  'el anónimo no lee fotos de perfil');
select pg_temp.falla_con(format($q$insert into storage.objects (bucket_id, name) values ('profile-photos', %L)$q$,
                                current_setting('t.v') || '/anon.jpg'),
                         'row-level security', 'el anónimo no sube fotos de perfil');
reset role;

-- 4. Fecha de nacimiento y documento: checks y guardia ---------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.ok(pg_temp.filas(format($q$update profiles set fecha_nacimiento = '1998-04-17', tipo_documento = 'cc',
                                           numero_documento = '1020304050' where id = %L$q$, current_setting('t.v'))) = 1,
                  'el viajero guarda su fecha de nacimiento y su documento');
select pg_temp.ok((select fecha_nacimiento = '1998-04-17' and tipo_documento = 'cc' and numero_documento = '1020304050'
                     from profiles where id = current_setting('t.v')::uuid),
                  'los datos quedan guardados y el titular los lee');
select pg_temp.falla_con(format($q$update profiles set numero_documento = null where id = %L$q$, current_setting('t.v')),
                         'profiles_documento_completo', 'tipo sin número se rechaza');
select pg_temp.falla_con(format($q$update profiles set tipo_documento = null where id = %L$q$, current_setting('t.v')),
                         'profiles_documento_completo', 'número sin tipo se rechaza');
select pg_temp.falla_con(format($q$update profiles set numero_documento = '1.020.304.050' where id = %L$q$, current_setting('t.v')),
                         'profiles_numero_documento_formato', 'el número se guarda sin puntos');
select pg_temp.falla_con(format($q$update profiles set tipo_documento = 'pasaporte', numero_documento = 'ab123456' where id = %L$q$,
                                current_setting('t.v')),
                         'profiles_numero_documento_formato', 'el número se guarda en mayúsculas');
select pg_temp.falla_con(format($q$update profiles set numero_documento = '123' where id = %L$q$, current_setting('t.v')),
                         'profiles_numero_documento_formato', 'un número de menos de 4 caracteres se rechaza');
select pg_temp.falla_con(format($q$update profiles set numero_documento = repeat('1', 21) where id = %L$q$, current_setting('t.v')),
                         'profiles_numero_documento_formato', 'un número de más de 20 caracteres se rechaza');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set tipo_documento = 'pasaporte', numero_documento = 'AB123456' where id = %L$q$,
                                       current_setting('t.v'))) = 1,
                  'un pasaporte con letras y dígitos en mayúsculas se acepta');
select pg_temp.falla_con(format($q$update profiles set fecha_nacimiento = '1899-12-31' where id = %L$q$, current_setting('t.v')),
                         'profiles_fecha_nacimiento_minima', 'una fecha de nacimiento antes de 1900 se rechaza');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set fecha_nacimiento = '1900-01-01' where id = %L$q$,
                                       current_setting('t.v'))) = 1,
                  'el 1 de enero de 1900 se acepta');
select pg_temp.falla_con(format($q$update profiles set fecha_nacimiento = %L where id = %L$q$,
                                current_setting('t.manana'), current_setting('t.v')),
                         'FECHA_NACIMIENTO_INVALIDA', 'una fecha de nacimiento futura (mañana en Bogotá) se rechaza');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set fecha_nacimiento = %L where id = %L$q$,
                                       current_setting('t.hoy'), current_setting('t.v'))) = 1,
                  'hoy en Bogotá se acepta (no es futura)');
-- La zona horaria de la sesión no cambia «hoy»: el guardia usa la de Bogotá.
set timezone = 'Pacific/Kiritimati';
select pg_temp.falla_con(format($q$update profiles set fecha_nacimiento = %L where id = %L$q$,
                                current_setting('t.manana'), current_setting('t.v')),
                         'FECHA_NACIMIENTO_INVALIDA', 'con la sesión en UTC+14, mañana en Bogotá sigue siendo futura');
set timezone = 'Pacific/Pago_Pago';
select pg_temp.ok(pg_temp.filas(format($q$update profiles set fecha_nacimiento = %L where id = %L$q$,
                                       current_setting('t.hoy'), current_setting('t.v'))) = 1,
                  'con la sesión en UTC-11, hoy en Bogotá se sigue aceptando');
reset timezone;
select pg_temp.ok(pg_temp.filas(format($q$update profiles set fecha_nacimiento = null, tipo_documento = null,
                                           numero_documento = null where id = %L$q$, current_setting('t.v'))) = 1,
                  'los datos se pueden dejar vacíos (cuenta sin el paso 2)');
reset role;

-- 5. foto_path: solo un objeto propio que existe ---------------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set role authenticated;
-- (0020) El único foto_path nuevo que vale es `<id>/avatar` (con 0019 era cualquier `<id>/<archivo>.<ext>` que existiera).
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = %L where id = %L$q$,
                                       current_setting('t.v') || '/avatar', current_setting('t.v'))) = 1,
                  'foto_path acepta un objeto propio que existe en profile-photos ((0020) su avatar)');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.s') || '/foto-s.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza la foto de otro viajero');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/no-existe.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza un objeto que no existe');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/otro-bucket.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza un objeto de otro bucket');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/vector.svg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza un objeto que no es imagen');
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/../' || current_setting('t.s') || '/foto-s.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza rutas con ..');
select pg_temp.falla_con(format($q$update profiles set foto_path = 'suelta.jpg' where id = %L$q$, current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza una ruta sin la carpeta del viajero');
select pg_temp.falla_con(format($q$update profiles set foto_path = 'https://evil.example/foto.jpg' where id = %L$q$, current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'foto_path rechaza una URL');
select pg_temp.ok((select foto_path = current_setting('t.v') || '/avatar'
                     from profiles where id = current_setting('t.v')::uuid),
                  'los rechazos no cambian el foto_path guardado');
-- Un foto_path que no se toca no se revalida: editar el nombre funciona aunque el archivo ya no esté.
select pg_temp.ok(pg_temp.filas(format($q$delete from storage.objects where bucket_id = 'profile-photos' and name = %L$q$,
                                       current_setting('t.v') || '/avatar')) = 1,
                  'el viajero borra el archivo de su foto');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set nombre = 'Valentina R.' where id = %L$q$, current_setting('t.v'))) = 1,
                  'editar el nombre no revalida un foto_path que no cambió');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set foto_path = null where id = %L$q$, current_setting('t.v'))) = 1,
                  'foto_path acepta null (quitar la foto)');
reset role;
-- Sin sesión (seed, mantenimiento) el guardia también aplica: no hay foto_path ni fecha que valgan sin validar.
select set_config('request.jwt.claim.sub', '', false);
select pg_temp.falla_con(format($q$update profiles set foto_path = %L where id = %L$q$,
                                current_setting('t.v') || '/no-existe.jpg', current_setting('t.v')),
                         'FOTO_PATH_INVALIDO', 'sin sesión tampoco se acepta un foto_path que no existe');
select pg_temp.falla_con(format($q$update profiles set fecha_nacimiento = %L where id = %L$q$,
                                current_setting('t.manana'), current_setting('t.v')),
                         'FECHA_NACIMIENTO_INVALIDA', 'sin sesión tampoco se acepta una fecha futura');

-- 6. Nadie más ve el documento de V ------------------------------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set role authenticated;
update profiles set fecha_nacimiento = '1998-04-17', tipo_documento = 'cc', numero_documento = '1020304050'
 where id = current_setting('t.v')::uuid;
reset role;
select pg_temp.como('santiago@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from profiles where id = current_setting('t.v')::uuid) = 0,
                  'otro viajero no ve la fila de V (ni su documento ni su fecha de nacimiento)');
select pg_temp.ok((select count(*) from profiles where numero_documento = '1020304050') = 0,
                  'otro viajero no encuentra a V buscando por su número de documento');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set numero_documento = '99999999' where id = %L$q$,
                                       current_setting('t.v'))) = 0,
                  'otro viajero no cambia el documento de V (0 filas)');
reset role;
select pg_temp.como('graffiti@demo.com');
set role authenticated;
select pg_temp.ok((select count(*) from profiles where id = current_setting('t.v')::uuid) = 0,
                  'una agencia no ve el documento de un viajero');
reset role;
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select pg_temp.ok((select count(*) from profiles) = 0, 'el anónimo no ve perfiles');
reset role;
select pg_temp.como('admin@demo.com');
set role authenticated;
select pg_temp.ok((select numero_documento = '1020304050' from profiles where id = current_setting('t.v')::uuid),
                  'PRESERVE: el admin sigue viendo los perfiles (profiles_select_own, como antes)');
reset role;

-- 7. El rol sigue sin poder cambiarse -------------------------------------------------------------------------------
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.falla_con(format($q$update profiles set rol = 'admin' where id = %L$q$, current_setting('t.v')),
                         'row-level security', 'el viajero no se hace admin');
select pg_temp.falla_con(format($q$update profiles set rol = 'agencia', numero_documento = '1111' where id = %L$q$,
                                current_setting('t.v')),
                         'row-level security', 'tampoco colando el cambio de rol junto con sus datos');
select pg_temp.ok(pg_temp.filas(format($q$update profiles set nombre = 'Valentina Restrepo', telefono = '3104567890' where id = %L$q$,
                                       current_setting('t.v'))) = 1,
                  'PRESERVE: el viajero sigue editando su nombre y su celular');
reset role;
select pg_temp.ok((select rol = 'viajero' and numero_documento = '1020304050'
                     from profiles where id = current_setting('t.v')::uuid),
                  'el rol y el documento quedan como estaban');
select pg_temp.como('ecoandes@demo.com');
set role authenticated;
select pg_temp.falla_con($q$update profiles set rol = 'viajero' where id = auth.uid()$q$,
                         'row-level security', 'una agencia no cambia su rol');
reset role;

-- 8. Documentos legales v4-2026-12 (0030; OK-9 de 0019 lo subió a v3): todos vuelven a aceptar: todos vuelven a aceptar --------------------------------------------------
select pg_temp.ok(public.version_documentos_legales() = 'v4-2026-12',
                  'versión legal vigente: v4-2026-12 (la política nombra a los acompañantes y a los menores)');
select pg_temp.como('viajero@demo.com');
set role authenticated;
select pg_temp.falla_con($q$select public.registrar_consentimiento('tratamiento_datos', 'v2-2026-10')$q$,
                         'VERSION_DESACTUALIZADA', 'aceptar la política de la versión anterior (v2-2026-10) ya no se admite');
select pg_temp.falla_con($q$select public.registrar_consentimiento('terminos_viajero', 'v2-2026-10')$q$,
                         'VERSION_DESACTUALIZADA', 'aceptar los términos de la versión anterior ya no se admite');
select pg_temp.ok(cardinality(public.consentimientos_pendientes()) = 0,
                  'las cuentas demo del seed quedan al día (el seed usa version_documentos_legales())');
reset role;
-- Cuentas de antes de 0019 (como las de la nube): aceptaron la v2 y ninguna versión más.
insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values (gen_random_uuid(), 'viajero-v2@t19.test', '{"nombre":"Viajero V2","rol":"viajero","consentimiento_version":"v2-2026-10"}', '{}'),
       (gen_random_uuid(), 'agencia-v2@t19.test', '{"nombre":"Agencia V2","rol":"agencia","consentimiento_version":"v2-2026-10"}', '{}'),
       (gen_random_uuid(), 'viajero-v4@t19.test',
        jsonb_build_object('nombre', 'Viajero V4', 'rol', 'viajero', 'consentimiento_version', 'v4-2026-12'), '{}');
select pg_temp.ok((select count(*) from consents c join auth.users u on u.id = c.user_id
                    where u.email in ('viajero-v2@t19.test', 'agencia-v2@t19.test')) = 0,
                  'registrarse con la versión vieja (una app sin actualizar) no guarda consentimientos');
insert into consents (user_id, tipo, version, origen)
select u.id, t.tipo, 'v2-2026-10', 'registro'
  from auth.users u
  cross join lateral unnest(case when u.email like 'agencia%'
                                 then array['tratamiento_datos', 'terminos_agencia']::public.consent_type[]
                                 else array['tratamiento_datos', 'terminos_viajero']::public.consent_type[] end) as t(tipo)
 where u.email in ('viajero-v2@t19.test', 'agencia-v2@t19.test');
select pg_temp.como('viajero-v2@t19.test');
set role authenticated;
select pg_temp.ok(public.consentimientos_pendientes() @> array['tratamiento_datos', 'terminos_viajero']::public.consent_type[]
                  and cardinality(public.consentimientos_pendientes()) = 2,
                  'un viajero que solo aceptó la v2 vuelve a tener pendientes la política y los términos (el guard lo manda a /consentimiento)');
select public.registrar_consentimiento('tratamiento_datos', 'v4-2026-12');
select public.registrar_consentimiento('terminos_viajero', 'v4-2026-12');
select pg_temp.ok(cardinality(public.consentimientos_pendientes()) = 0, 'al aceptar la v4 no le queda nada pendiente');
reset role;
select pg_temp.como('agencia-v2@t19.test');
set role authenticated;
select pg_temp.ok(public.consentimientos_pendientes() @> array['tratamiento_datos', 'terminos_agencia']::public.consent_type[]
                  and cardinality(public.consentimientos_pendientes()) = 2,
                  'una agencia que solo aceptó la v2 también vuelve a aceptar (el panel pide lo mismo)');
reset role;
select pg_temp.ok((select count(*) from consents c join auth.users u on u.id = c.user_id
                    where u.email = 'viajero-v4@t19.test' and c.version = 'v4-2026-12' and c.origen = 'registro') = 2,
                  'registrarse con la versión nueva guarda los dos consentimientos');

\echo 'OK  0019_datos_viajero'
rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0019_datos_viajero'
