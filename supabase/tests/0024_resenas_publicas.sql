-- Pruebas de la migración 0024 (reseñas públicas para el viajero, con el nombre corto del autor):
--   * resenas_publicas(p_agency_id, p_plan_id, p_limite, p_desde): reseñas de una agencia o de un plan, solo de planes
--     que el viajero ve en el catálogo (publicado y agencia habilitada: la regla de plans_select_published). Sin
--     agencia ni plan, ninguna fila. El autor solo como nombre_corto_viajero («Laura V.»; «Viajero» si eliminó su
--     cuenta); nunca viajero_id, booking_id ni correo. plan_foto = primera foto del plan. La respuesta de la agencia
--     (review_replies, 0023) viene en respuesta_texto/respuesta_created_at/respuesta_editada_at (null si no hay).
--     De la más nueva a la más antigua con id de desempate; p_limite 1–50 (por defecto 20); p_desde nunca negativo.
--   * distribucion_resenas_agencia(p_agency_id): siempre 5 filas (5, 4, 3, 2, 1) con el total de cada calificación,
--     con las mismas reglas de visibilidad; 0 cuando no hay.
--   * Las dos son sql, stable, security definer, search_path fijo y solo de authenticated (ni anon ni service_role).
-- Fixtures propios (agencias, planes, fechas, reservas, reseñas, respuestas y una usuaria desechable creados aquí;
-- nombres de viajeros fijados dentro de la transacción). Uso (sobre la BD local ya migrada; NO requiere db reset ni
-- deja datos):
--   (echo "begin;"; cat supabase/tests/0024_resenas_publicas.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
-- o todas juntas con `supabase test db`. Todo corre dentro de una transacción que termina en ROLLBACK.
\set ON_ERROR_STOP 1
begin;

-- Sesión de la API como el usuario de ese correo ('' = un JWT sin sub).
create or replace function pg_temp.act_as(p_email text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',
    coalesce((select id::text from auth.users where email = p_email), ''), false);
end $$;
select set_config('test.uid_' || md5(e), (select id::text from auth.users where email = e), false)
  from unnest(array['viajero@demo.com', 'laura@demo.com', 'andres@demo.com', 'camila@demo.com',
                    'santiago@demo.com']) e;
create or replace function pg_temp.uid(p_email text) returns uuid language sql as $$
  select current_setting('test.uid_' || md5(p_email))::uuid $$;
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
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

create or replace function pg_temp.v(p_key text) returns uuid language sql as $$
  select current_setting('test.' || p_key)::uuid $$;
-- Lista de ids guardada en test.<p_key>.
create or replace function pg_temp.ids(p_key text) returns uuid[] language sql as $$
  select current_setting('test.' || p_key)::uuid[] $$;

-- Agencia habilitada (verificada y con RNT vigente), creada como postgres: sin auth.uid() los guardias no intervienen.
create or replace function pg_temp.mk_agency(p_key text, p_rnt text) returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into agencies (nombre, numero_rnt, matricula_camara_comercio, estado_verificacion, rnt_vigente_hasta)
  values ('TEST Públicas ' || p_key, p_rnt, '240024', 'verificado', current_date + 100)
  returning id into v;
  perform set_config('test.' || p_key, v::text, false);
  return v;
end $$;

-- Plan de la agencia p_agency con una fecha ya viajada. Guarda el plan en test.<p_key> y la fecha en test.pd_<p_key>.
create or replace function pg_temp.mk_plan(p_key text, p_agency text, p_status plan_status, p_photos text[])
returns uuid language plpgsql as $$
declare v_plan uuid; v_pd uuid;
begin
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado, fotos)
  values (pg_temp.v(p_agency), 'TEST Públicas ' || p_key, 'Jardín', 'naturaleza', 100000, p_status, p_photos)
  returning id into v_plan;
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (v_plan, current_date - 10, 100, 100) returning id into v_pd;
  perform set_config('test.' || p_key, v_plan::text, false);
  perform set_config('test.pd_' || p_key, v_pd::text, false);
  return v_plan;
end $$;

-- Reserva completada de p_traveler en la fecha del plan p_plan y su reseña. Guarda la reseña en test.<p_key>.
create or replace function pg_temp.mk_review(p_key text, p_plan text, p_traveler uuid, p_rating int, p_comment text,
                                             p_created timestamptz) returns uuid language plpgsql as $$
declare v_b uuid; v_r uuid;
begin
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado)
  values ('T24-' || upper(substr(md5(random()::text), 1, 8)), pg_temp.v('pd_' || p_plan), p_traveler, 1, 100000,
          'completada')
  returning id into v_b;
  insert into reviews (booking_id, calificacion, comentario, created_at)
  values (v_b, p_rating, p_comment, p_created)
  returning id into v_r;
  perform set_config('test.' || p_key, v_r::text, false);
  return v_r;
end $$;

-- Usuaria desechable registrada con la versión legal vigente (handle_new_user crea el perfil y los consentimientos).
create or replace function pg_temp.mk_user(p_email text, p_name text) returns uuid language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
  values (v, p_email, jsonb_build_object('nombre', p_name, 'rol', 'viajero',
                                         'consentimiento_version', public.version_documentos_legales()), '{}');
  perform set_config('test.uid_' || md5(p_email), v::text, false);
  return v;
end $$;

-- 0. Contrato y permisos ---------------------------------------------------------------------------------------------
select pg_temp.ok((select p.prosecdef and p.provolatile = 's' and l.lanname = 'sql'
                          and p.proconfig @> array['search_path=public']
                     from pg_proc p join pg_language l on l.oid = p.prolang
                    where p.oid = 'public.resenas_publicas(uuid,uuid,int,int)'::regprocedure),
                  'resenas_publicas es sql, stable, security definer y con search_path fijo');
select pg_temp.ok(pg_get_function_arguments('public.resenas_publicas(uuid,uuid,int,int)'::regprocedure)
                  = 'p_agency_id uuid DEFAULT NULL::uuid, p_plan_id uuid DEFAULT NULL::uuid, '
                    'p_limite integer DEFAULT 20, p_desde integer DEFAULT 0',
                  'resenas_publicas(p_agency_id, p_plan_id, p_limite = 20, p_desde = 0)');
select pg_temp.ok(pg_get_function_result('public.resenas_publicas(uuid,uuid,int,int)'::regprocedure)
                  = 'TABLE(id uuid, plan_id uuid, plan_titulo text, plan_foto text, calificacion integer, '
                    'comentario text, nombre_corto text, created_at timestamp with time zone, respuesta_texto text, '
                    'respuesta_created_at timestamp with time zone, respuesta_editada_at timestamp with time zone)',
                  'resenas_publicas devuelve exactamente las 11 columnas del contrato con la app');
select pg_temp.ok((select p.prosecdef and p.provolatile = 's' and l.lanname = 'sql'
                          and p.proconfig @> array['search_path=public']
                     from pg_proc p join pg_language l on l.oid = p.prolang
                    where p.oid = 'public.distribucion_resenas_agencia(uuid)'::regprocedure),
                  'distribucion_resenas_agencia es sql, stable, security definer y con search_path fijo');
select pg_temp.ok(pg_get_function_arguments('public.distribucion_resenas_agencia(uuid)'::regprocedure) = 'p_agency_id uuid'
                  and pg_get_function_result('public.distribucion_resenas_agencia(uuid)'::regprocedure)
                      = 'TABLE(calificacion integer, total integer)',
                  'distribucion_resenas_agencia(p_agency_id) devuelve (calificacion, total)');
select pg_temp.ok(has_function_privilege('authenticated', 'public.resenas_publicas(uuid,uuid,int,int)', 'execute')
                  and has_function_privilege('authenticated', 'public.distribucion_resenas_agencia(uuid)', 'execute'),
                  'authenticated ejecuta las dos');
select pg_temp.ok(not has_function_privilege('anon', 'public.resenas_publicas(uuid,uuid,int,int)', 'execute')
                  and not has_function_privilege('anon', 'public.distribucion_resenas_agencia(uuid)', 'execute')
                  and not has_function_privilege('service_role', 'public.resenas_publicas(uuid,uuid,int,int)', 'execute')
                  and not has_function_privilege('service_role', 'public.distribucion_resenas_agencia(uuid)', 'execute'),
                  'ni anon ni service_role las ejecutan (el catálogo es solo de authenticated)');
select pg_temp.ok(not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                               where p.oid in ('public.resenas_publicas(uuid,uuid,int,int)'::regprocedure,
                                               'public.distribucion_resenas_agencia(uuid)'::regprocedure)
                                 and a.grantee = 0),
                  'ninguna está concedida a PUBLIC');
select pg_temp.ok(not exists (select 1 from pg_proc p, unnest(p.proargnames) n
                               where p.oid = 'public.resenas_publicas(uuid,uuid,int,int)'::regprocedure
                                 and n ~* 'viajero|booking|reserva|mail|correo|tel|docu|user|whatsapp'),
                  'ninguna columna es de autor, reserva, contacto ni documento');

-- 1. Fixtures ---------------------------------------------------------------------------------------------------------
-- Agencia X (habilitada): X1 y X2 publicados (X2 sin fotos), X3 en borrador y X4 archivado.
-- Agencia Y: publicó y luego quedó pendiente de verificación. Agencia W: verificada pero con el RNT vencido.
update profiles set nombre = 'Laura Vélez' where id = pg_temp.uid('laura@demo.com');
update profiles set nombre = 'Andrés Felipe Muñoz' where id = pg_temp.uid('andres@demo.com');
update profiles set nombre = 'Camila Ospina' where id = pg_temp.uid('camila@demo.com');
update profiles set nombre = 'Santiago Gaviria' where id = pg_temp.uid('santiago@demo.com');
select pg_temp.mk_agency('ag_x', '24001');
select pg_temp.mk_agency('ag_y', '24002');
select pg_temp.mk_agency('ag_w', '24003');
select pg_temp.mk_plan('x1', 'ag_x', 'publicado',
                       array['https://fotos.test/x1-portada.jpg', 'https://fotos.test/x1-2.jpg']);
select pg_temp.mk_plan('x2', 'ag_x', 'publicado', '{}');
select pg_temp.mk_plan('x3', 'ag_x', 'borrador', array['https://fotos.test/x3.jpg']);
select pg_temp.mk_plan('x4', 'ag_x', 'archivado', array['https://fotos.test/x4.jpg']);
select pg_temp.mk_plan('y1', 'ag_y', 'publicado', array['https://fotos.test/y1.jpg']);
select pg_temp.mk_plan('w1', 'ag_w', 'publicado', array['https://fotos.test/w1.jpg']);

do $$
declare w uuid := pg_temp.mk_user('borrable@t24.test', 'Wendy Borrable');
begin
  perform pg_temp.mk_review('rx1', 'x1', pg_temp.uid('laura@demo.com'), 5, 'Excelente', now() - interval '1 day');
  perform pg_temp.mk_review('rx2', 'x1', pg_temp.uid('andres@demo.com'), 4, 'Muy bien', now() - interval '2 days');
  perform pg_temp.mk_review('rx3', 'x1', w, 2, 'Regular', now() - interval '3 days');
  perform pg_temp.mk_review('rx4', 'x2', pg_temp.uid('camila@demo.com'), 3, null, now() - interval '36 hours');
  -- Calificación 1 solo en reseñas que el viajero no debe ver: si alguna se colara, la distribución lo delataría.
  perform pg_temp.mk_review('rx5', 'x3', pg_temp.uid('laura@demo.com'), 1, 'Del borrador', now());
  perform pg_temp.mk_review('rx6', 'x4', pg_temp.uid('laura@demo.com'), 1, 'Del archivado', now());
  perform pg_temp.mk_review('ry1', 'y1', pg_temp.uid('laura@demo.com'), 1, 'De la pendiente', now());
  perform pg_temp.mk_review('rw1', 'w1', pg_temp.uid('laura@demo.com'), 1, 'De la vencida', now());
  -- La autora de rx3 elimina su cuenta (0022): la reseña queda anónima.
  delete from auth.users where id = w;
end $$;

-- 55 reseñas de X2 con el MISMO created_at (el orden depende del desempate por id): 40 de 4 estrellas y 15 de 5.
insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado)
select 'T24-bulk' || g, pg_temp.v('pd_x2'), pg_temp.uid('santiago@demo.com'), 1, 100000, 'completada'
  from generate_series(1, 55) g;
insert into reviews (booking_id, calificacion, comentario, created_at)
select b.id, case when substr(b.codigo, 9)::int <= 40 then 4 else 5 end, 'T24 bulk', now() - interval '10 days'
  from bookings b where b.codigo like 'T24-bulk%';

-- Respuestas de la agencia: la de rx1 se editó después (editada_at = now()); la de rx2 no.
insert into review_replies (review_id, texto, created_at)
values (pg_temp.v('rx1'), 'Gracias, Laura', now() - interval '12 hours'),
       (pg_temp.v('rx2'), 'Gracias, Andrés', now() - interval '6 hours');
update review_replies set texto = 'Gracias, Laura. ¡Vuelve pronto!' where review_id = pg_temp.v('rx1');

-- Lo que debe salir para la agencia X, calculado sin pasar por la función: las reseñas de X1 y X2, en orden.
select set_config('test.expected_x',
  (select array_agg(r.id order by r.created_at desc, r.id desc)::text
     from reviews r where r.plan_id in (pg_temp.v('x1'), pg_temp.v('x2'))), false);
select set_config('test.expected_x2',
  (select array_agg(r.id order by r.created_at desc, r.id desc)::text
     from reviews r where r.plan_id = pg_temp.v('x2')), false);
select set_config('test.hidden',
  array[pg_temp.v('rx5'), pg_temp.v('rx6'), pg_temp.v('ry1'), pg_temp.v('rw1')]::text, false);
select pg_temp.ok(cardinality(pg_temp.ids('expected_x')) = 59
                  and (select viajero_id is null from reviews where id = pg_temp.v('rx3')),
                  'fixtures: 59 reseñas visibles de X (más de 50, para el tope) y la de rx3 quedó anónima');

-- Y queda pendiente de verificación y W con el RNT vencido (con planes publicados de antes). Como en 0009, el guardia
-- de verificación se apaga dentro de la transacción para poder fechar el RNT en el pasado.
alter table agencies disable trigger agencies_guard_verification;
update agencies set estado_verificacion = 'pendiente', rnt_vigente_hasta = null where id = pg_temp.v('ag_y');
update agencies set rnt_vigente_hasta = current_date - 1 where id = pg_temp.v('ag_w');
alter table agencies enable trigger agencies_guard_verification;
select pg_temp.ok(public.agencia_habilitada(pg_temp.v('ag_x')) and not public.agencia_habilitada(pg_temp.v('ag_y'))
                  and not public.agencia_habilitada(pg_temp.v('ag_w'))
                  and (select bool_and(estado = 'publicado') from plans where id in (pg_temp.v('y1'), pg_temp.v('w1'))),
                  'fixtures: X habilitada; Y (pendiente) y W (RNT vencido) no, aunque sus planes sigan publicados');

-- 2. Por agencia, como un viajero que no escribió ninguna ---------------------------------------------------------------
select pg_temp.act_as('viajero@demo.com');
set local role authenticated;
select pg_temp.ok(not exists (select 1 from profiles
                               where id in (pg_temp.uid('laura@demo.com'), pg_temp.uid('andres@demo.com'),
                                            pg_temp.uid('camila@demo.com'))),
                  'contexto: el viajero no lee el perfil de otros (profiles_select_own), por eso el embed daba «Viajero»');
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_x'))) = 20,
                  'por agencia, sin más argumentos, la primera página trae 20');
select pg_temp.ok((select array_agg(id order by ordinality) from public.resenas_publicas(pg_temp.v('ag_x')) with ordinality)
                  = (pg_temp.ids('expected_x'))[1:20],
                  'son las 20 más nuevas de los planes publicados de la agencia, en orden');
select pg_temp.ok((select array_agg(id order by ordinality) from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                  = array[pg_temp.v('rx1'), pg_temp.v('rx4'), pg_temp.v('rx2'), pg_temp.v('rx3')],
                  'de la más nueva a la más antigua, mezclando los planes de la agencia');
select pg_temp.ok((select array_agg(nombre_corto order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                  = array['Laura V.', 'Camila O.', 'Andrés M.', 'Viajero'],
                  'el autor sale con su nombre corto («Laura V.») y «Viajero» si eliminó su cuenta');
select pg_temp.ok((select array_agg(calificacion order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality) = array[5, 3, 4, 2]
                  and (select array_agg(comentario order by ordinality)
                         from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                      is not distinct from array['Excelente', null, 'Muy bien', 'Regular']::text[]
                  and (select array_agg(created_at order by ordinality)
                         from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                      = array[now() - interval '1 day', now() - interval '36 hours', now() - interval '2 days',
                              now() - interval '3 days'],
                  'calificacion, comentario (null si no hay) y created_at de cada reseña');
select pg_temp.ok((select array_agg(plan_id order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                  = array[pg_temp.v('x1'), pg_temp.v('x2'), pg_temp.v('x1'), pg_temp.v('x1')]
                  and (select array_agg(plan_titulo order by ordinality)
                         from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                      = array['TEST Públicas x1', 'TEST Públicas x2', 'TEST Públicas x1', 'TEST Públicas x1'],
                  'plan_id y plan_titulo del plan reseñado');
select pg_temp.ok((select array_agg(plan_foto order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 4) with ordinality)
                  is not distinct from array['https://fotos.test/x1-portada.jpg', null,
                                             'https://fotos.test/x1-portada.jpg', 'https://fotos.test/x1-portada.jpg'],
                  'plan_foto es la primera foto del plan tal como está guardada; null si el plan no tiene fotos');
select pg_temp.ok((select bool_and(nombre_corto = 'Santiago G.' and plan_foto is null and comentario = 'T24 bulk')
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 50, 4)),
                  'las demás (de X2) firman «Santiago G.» y sin foto');
select pg_temp.ok(not exists (select 1 from generate_series(0, 70, 50) o
                               cross join lateral public.resenas_publicas(pg_temp.v('ag_x'), null, 50, o) q
                               where q.id = any (pg_temp.ids('hidden'))),
                  'ni el borrador ni el archivado de la agencia aparecen');

-- 3. Por plan, y combinaciones ------------------------------------------------------------------------------------------
select pg_temp.ok((select array_agg(id order by ordinality)
                     from public.resenas_publicas(p_plan_id => pg_temp.v('x1')) with ordinality)
                  = array[pg_temp.v('rx1'), pg_temp.v('rx2'), pg_temp.v('rx3')],
                  'por plan: solo las de ese plan, en orden');
select pg_temp.ok((select array_agg(id order by ordinality)
                     from public.resenas_publicas(p_plan_id => pg_temp.v('x2'), p_limite => 50) with ordinality)
                  = (pg_temp.ids('expected_x2'))[1:50]
                  and (pg_temp.ids('expected_x2'))[1] = pg_temp.v('rx4'),
                  'por plan con 56 reseñas: las 50 más nuevas');
select pg_temp.ok((select count(*) from public.resenas_publicas(p_plan_id => pg_temp.v('x3'))) = 0
                  and (select count(*) from public.resenas_publicas(p_plan_id => pg_temp.v('x4'))) = 0,
                  'un plan en borrador o archivado no muestra reseñas');
select pg_temp.ok((select count(*) from public.resenas_publicas(p_plan_id => pg_temp.v('y1'))) = 0
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_y'))) = 0,
                  'agencia pendiente de verificación: ni por plan ni por agencia');
select pg_temp.ok((select count(*) from public.resenas_publicas(p_plan_id => pg_temp.v('w1'))) = 0
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_w'))) = 0,
                  'agencia con el RNT vencido: tampoco (la regla es agencia_habilitada, no solo «verificada»)');
select pg_temp.ok((select array_agg(id order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), pg_temp.v('x1')) with ordinality)
                  = array[pg_temp.v('rx1'), pg_temp.v('rx2'), pg_temp.v('rx3')],
                  'agencia y plan juntos: el plan de esa agencia');
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_y'), pg_temp.v('x1'))) = 0
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), pg_temp.v('y1'))) = 0,
                  'un plan de otra agencia no sale aunque se pida junto con una agencia');
select pg_temp.ok((select count(*) from public.resenas_publicas()) = 0
                  and (select count(*) from public.resenas_publicas(null, null, 50, 0)) = 0,
                  'sin agencia ni plan: ninguna fila (no hay listado global)');
select pg_temp.ok((select count(*) from public.resenas_publicas(gen_random_uuid())) = 0
                  and (select count(*) from public.resenas_publicas(p_plan_id => gen_random_uuid())) = 0,
                  'agencia o plan inexistentes: ninguna fila');

-- 4. Paginación: topes, páginas disjuntas y recorrido completo ----------------------------------------------------------
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, 0)) = 1
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, -5)) = 1,
                  'p_limite 0 o negativo se sube a 1');
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, 100)) = 50
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, 50)) = 50,
                  'p_limite mayor que 50 se acota a 50');
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, null)) = 20,
                  'p_limite nulo usa el valor por defecto (20)');
select pg_temp.ok((select array_agg(id order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 5, -3) with ordinality)
                  = (pg_temp.ids('expected_x'))[1:5]
                  and (select array_agg(id order by ordinality)
                         from public.resenas_publicas(pg_temp.v('ag_x'), null, 5, null) with ordinality)
                      = (pg_temp.ids('expected_x'))[1:5],
                  'p_desde negativo o nulo cuenta como 0');
select pg_temp.ok((select array_agg(id order by ordinality)
                     from public.resenas_publicas(pg_temp.v('ag_x'), null, 20, 20) with ordinality)
                  = (pg_temp.ids('expected_x'))[21:40],
                  'la página 2 (desde 20) son las reseñas 21 a 40');
select pg_temp.ok(not exists (select 1 from public.resenas_publicas(pg_temp.v('ag_x'), null, 20, 0) a
                                join public.resenas_publicas(pg_temp.v('ag_x'), null, 20, 20) b using (id)),
                  'las páginas 1 y 2 no comparten ninguna reseña');
select pg_temp.ok((select array_agg(t.id order by o, t.ordinality)
                     from generate_series(0, 70, 7) o
                    cross join lateral public.resenas_publicas(pg_temp.v('ag_x'), null, 7, o) with ordinality as t)
                  = pg_temp.ids('expected_x'),
                  'recorrer de a 7 reconstruye la lista completa, sin duplicados ni saltos (con created_at empatado)');
select pg_temp.ok((select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, 50, 57)) = 2
                  and (select count(*) from public.resenas_publicas(pg_temp.v('ag_x'), null, 20, 59)) = 0,
                  'la última página trae lo que queda y pasado el final no hay filas');

-- 5. Respuesta de la agencia -------------------------------------------------------------------------------------------
select pg_temp.ok((select respuesta_texto = 'Gracias, Laura. ¡Vuelve pronto!'
                          and respuesta_created_at = now() - interval '12 hours' and respuesta_editada_at = now()
                     from public.resenas_publicas(p_plan_id => pg_temp.v('x1')) where id = pg_temp.v('rx1')),
                  'con respuesta editada: texto, created_at y editada_at de la respuesta');
select pg_temp.ok((select respuesta_texto = 'Gracias, Andrés' and respuesta_created_at = now() - interval '6 hours'
                          and respuesta_editada_at is null
                     from public.resenas_publicas(p_plan_id => pg_temp.v('x1')) where id = pg_temp.v('rx2')),
                  'con respuesta sin editar: respuesta_editada_at es null');
select pg_temp.ok((select respuesta_texto is null and respuesta_created_at is null and respuesta_editada_at is null
                     from public.resenas_publicas(p_plan_id => pg_temp.v('x1')) where id = pg_temp.v('rx3'))
                  and (select respuesta_texto is null and respuesta_created_at is null and respuesta_editada_at is null
                         from public.resenas_publicas(p_plan_id => pg_temp.v('x2'), p_limite => 1)),
                  'sin respuesta: las tres columnas de la respuesta son null');
select pg_temp.ok((select count(*) from generate_series(0, 70, 50) o
                    cross join lateral public.resenas_publicas(pg_temp.v('ag_x'), null, 50, o) q
                   where q.respuesta_texto is not null) = 2,
                  'una fila por reseña: las respuestas no duplican ni quitan filas');

-- 6. Nada sensible en el resultado -------------------------------------------------------------------------------------
select pg_temp.ok(not exists (select 1 from public.resenas_publicas(pg_temp.v('ag_x'), null, 50) q,
                                     jsonb_object_keys(to_jsonb(q)) k
                               where k not in ('id', 'plan_id', 'plan_titulo', 'plan_foto', 'calificacion', 'comentario',
                                               'nombre_corto', 'created_at', 'respuesta_texto', 'respuesta_created_at',
                                               'respuesta_editada_at')),
                  'la fila serializada solo trae las 11 columnas del contrato');
reset role;
-- Los ids de autores y reservas se leen como postgres (el viajero no los ve), y se buscan en lo que recibió el viajero.
select set_config('test.secrets',
  (select array_agg(distinct s)::text
     from reviews r, lateral (values (r.booking_id::text), (r.viajero_id::text)) x(s)
    where r.plan_id in (pg_temp.v('x1'), pg_temp.v('x2')) and s is not null), false);
select pg_temp.act_as('viajero@demo.com');
set local role authenticated;
select pg_temp.ok(not exists (select 1 from generate_series(0, 70, 50) o
                               cross join lateral public.resenas_publicas(pg_temp.v('ag_x'), null, 50, o) q,
                                     unnest(current_setting('test.secrets')::text[]) s
                               where to_jsonb(q)::text like '%' || s || '%'
                                  or to_jsonb(q)::text ~* '@|demo\.com|t24\.test'),
                  'ningún id de autor ni de reserva, ni un correo, en ninguna fila');
reset role;

-- 7. Distribución de calificaciones ------------------------------------------------------------------------------------
select pg_temp.act_as('viajero@demo.com');
set local role authenticated;
select pg_temp.ok((select array_agg(calificacion || ':' || total order by ordinality)
                     from public.distribucion_resenas_agencia(pg_temp.v('ag_x')) with ordinality)
                  = array['5:16', '4:41', '3:1', '2:1', '1:0'],
                  'distribución de X: 5 filas de 5 a 1, con 0 donde no hay (las de 1 estrella están en planes ocultos)');
select pg_temp.ok((select sum(total) from public.distribucion_resenas_agencia(pg_temp.v('ag_x')))
                  = cardinality(pg_temp.ids('expected_x')),
                  'la suma de la distribución es el total de reseñas que lista resenas_publicas');
select pg_temp.ok((select array_agg(calificacion || ':' || total order by ordinality)
                     from public.distribucion_resenas_agencia(pg_temp.v('ag_y')) with ordinality)
                  = array['5:0', '4:0', '3:0', '2:0', '1:0']
                  and (select array_agg(calificacion || ':' || total order by ordinality)
                         from public.distribucion_resenas_agencia(pg_temp.v('ag_w')) with ordinality)
                      = array['5:0', '4:0', '3:0', '2:0', '1:0'],
                  'agencia pendiente o con el RNT vencido: 5 filas en 0');
select pg_temp.ok((select array_agg(calificacion || ':' || total order by ordinality)
                     from public.distribucion_resenas_agencia(gen_random_uuid()) with ordinality)
                  = array['5:0', '4:0', '3:0', '2:0', '1:0']
                  and (select array_agg(calificacion || ':' || total order by ordinality)
                         from public.distribucion_resenas_agencia(null) with ordinality)
                      = array['5:0', '4:0', '3:0', '2:0', '1:0'],
                  'agencia inexistente o nula: 5 filas en 0');
reset role;

-- 8. Anon no ejecuta ninguna ----------------------------------------------------------------------------------------------
set local role anon;
select pg_temp.fails_with(format('select * from public.resenas_publicas(%L)', pg_temp.v('ag_x')), 'permission denied',
                          'anon no ejecuta resenas_publicas');
select pg_temp.fails_with(format('select * from public.distribucion_resenas_agencia(%L)', pg_temp.v('ag_x')),
                          'permission denied', 'anon no ejecuta distribucion_resenas_agencia');
reset role;

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0024_resenas_publicas'
