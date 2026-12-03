-- Pruebas de la migración 0023 (la agencia responde las reseñas de sus planes):
--   * review_replies: UNA respuesta por reseña (llave primaria review_id, FK a reviews on delete cascade); agency_id
--     lo pone un disparador desde la reseña → plan → agencia (lo que mande el cliente se pisa); texto recortado de 2 a
--     1000 caracteres; editada_at queda null hasta que el texto cambia (el mismo texto no la toca).
--   * review_id, agency_id y created_at no cambian nunca (RESPUESTA_INMUTABLE, también para postgres y service_role);
--     por la API, además, authenticated solo tiene UPDATE sobre texto.
--   * RLS: leen todos los autenticados (como reviews_select_all); crea y edita solo la dueña de la agencia del plan
--     reseñado; nadie de la API borra (solo service_role); anon no ve nada.
--   * responder_resena(reseña, texto) — security invoker, la que usan las apps: crea la respuesta o reemplaza su texto.
--     Errores: NO_AUTENTICADO, RESENA_NO_EXISTE, NO_ES_TU_RESENA (no es la dueña), RESPUESTA_INVALIDA (texto).
--   * Borrar la reseña (reviews_delete_own) borra su respuesta; la reseña de una cuenta eliminada (0022, viajero_id
--     null) conserva su respuesta y se puede seguir respondiendo.
-- Fixtures propios (planes, fechas, reservas, reseñas y una usuaria desechable creados aquí). Uso (sobre la BD local
-- ya migrada; NO requiere db reset ni deja datos):
--   (echo "begin;"; cat supabase/tests/0023_respuestas_resenas.sql; echo "rollback;") | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -q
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
  from unnest(array['ecoandes@demo.com', 'patrimonio@demo.com', 'admin@demo.com',
                    'viajero@demo.com', 'santiago@demo.com', 'camila@demo.com']) e;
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
-- Filas que afectó una sentencia (RLS oculta las ajenas: 0 filas, sin error).
create or replace function pg_temp.affected(p_sql text) returns int language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;
do $$ begin execute format('grant usage on schema %I to authenticated, anon, service_role', pg_my_temp_schema()::regnamespace); end $$;

create or replace function pg_temp.v(p_key text) returns uuid language sql as $$
  select current_setting('test.' || p_key)::uuid $$;
-- Agencia de la que p_owner es dueña.
create or replace function pg_temp.agency_of(p_owner text) returns uuid language sql as $$
  select id from agencies where owner_user_id = pg_temp.uid(p_owner) $$;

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

-- Fecha de un plan (borrador) de la agencia de p_owner. El estado del plan no importa: las reseñas y sus respuestas
-- se leen sin mirar el plan.
create or replace function pg_temp.mk_date(p_owner text, p_title text) returns uuid language plpgsql as $$
declare v_plan uuid; v_pd uuid;
begin
  insert into plans (agency_id, titulo, destino, categoria, precio_cop, estado)
  values (pg_temp.agency_of(p_owner), p_title, 'Jardín', 'naturaleza', 100000, 'borrador')
  returning id into v_plan;
  insert into plan_dates (plan_id, fecha, cupo_total, cupo_disponible)
  values (v_plan, current_date + 30, 20, 20) returning id into v_pd;
  return v_pd;
end $$;

-- Reserva completada de p_traveler en p_pd y su reseña (insertadas directo, como el seed y las demás pruebas). Guarda el
-- id de la reseña en test.<p_key>.
create or replace function pg_temp.mk_review(p_key text, p_pd uuid, p_traveler uuid) returns uuid language plpgsql as $$
declare v_b uuid; v_r uuid;
begin
  insert into bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado)
  values ('T23-' || upper(substr(md5(random()::text), 1, 8)), p_pd, p_traveler, 1, 100000, 'completada')
  returning id into v_b;
  insert into reviews (booking_id, calificacion, comentario) values (v_b, 4, 'T23: reseña ' || p_key)
  returning id into v_r;
  perform set_config('test.' || p_key, v_r::text, false);
  return v_r;
end $$;

-- La respuesta de una reseña (null si no tiene).
create or replace function pg_temp.reply(p_review uuid) returns review_replies language sql as $$
  select * from review_replies where review_id = p_review $$;

-- 0. Estructura y permisos ------------------------------------------------------------------------------------------
select pg_temp.ok((select string_agg(concat_ws(':', column_name, data_type, is_nullable, coalesce(column_default, '-')), ', '
                                     order by ordinal_position)
                     from information_schema.columns where table_schema = 'public' and table_name = 'review_replies')
                  = 'review_id:uuid:NO:-, agency_id:uuid:NO:-, texto:text:NO:-, '
                    'created_at:timestamp with time zone:NO:now(), editada_at:timestamp with time zone:YES:-',
                  'review_replies tiene review_id, agency_id, texto, created_at (default now()) y editada_at (nullable)');
select pg_temp.ok((select array_agg(a.attname::text) from pg_constraint c
                     join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
                    where c.conrelid = 'public.review_replies'::regclass and c.contype = 'p') = array['review_id'],
                  'la llave primaria es review_id: una sola respuesta por reseña');
select pg_temp.ok((select count(*) = 1 from pg_constraint c
                    where c.conrelid = 'public.review_replies'::regclass and c.contype = 'f'
                      and c.confrelid = 'public.reviews'::regclass and c.confdeltype = 'c'
                      and c.conkey = array[(select attnum from pg_attribute
                                             where attrelid = c.conrelid and attname = 'review_id')])
                  and (select count(*) = 1 from pg_constraint c
                        where c.conrelid = 'public.review_replies'::regclass and c.contype = 'f'
                          and c.confrelid = 'public.agencies'::regclass and c.confdeltype = 'c'
                          and c.conkey = array[(select attnum from pg_attribute
                                                 where attrelid = c.conrelid and attname = 'agency_id')]),
                  'review_id → reviews y agency_id → agencies, ambas on delete cascade');
select pg_temp.ok((select pg_get_constraintdef(oid) ~ 'btrim\(texto\)' and pg_get_constraintdef(oid) ~ '2'
                          and pg_get_constraintdef(oid) ~ '1000'
                     from pg_constraint
                    where conrelid = 'public.review_replies'::regclass and conname = 'review_replies_texto_check'),
                  'el check review_replies_texto_check acota btrim(texto) a 2–1000 caracteres');
select pg_temp.ok((select relrowsecurity from pg_class where oid = 'public.review_replies'::regclass),
                  'review_replies tiene RLS');
select pg_temp.ok((select string_agg(policyname || ':' || cmd || ':' || array_to_string(roles, ','), ' ' order by cmd)
                     from pg_policies where schemaname = 'public' and tablename = 'review_replies')
                  = 'review_replies_insert_agency:INSERT:authenticated review_replies_select_all:SELECT:authenticated '
                    'review_replies_update_agency:UPDATE:authenticated',
                  'políticas: select, insert y update para authenticated; ninguna de delete');
select pg_temp.ok(has_table_privilege('authenticated', 'public.review_replies', 'SELECT')
                  and has_column_privilege('authenticated', 'public.review_replies', 'review_id', 'INSERT')
                  and has_column_privilege('authenticated', 'public.review_replies', 'texto', 'INSERT')
                  and has_column_privilege('authenticated', 'public.review_replies', 'texto', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'review_id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'agency_id', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'created_at', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'editada_at', 'UPDATE')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'created_at', 'INSERT')
                  and not has_column_privilege('authenticated', 'public.review_replies', 'editada_at', 'INSERT')
                  and not has_table_privilege('authenticated', 'public.review_replies', 'DELETE')
                  and not has_table_privilege('authenticated', 'public.review_replies', 'TRUNCATE'),
                  'authenticated: lee, inserta review_id/agency_id/texto, actualiza solo texto y no borra');
select pg_temp.ok(not has_any_column_privilege('anon', 'public.review_replies', 'SELECT')
                  and not has_any_column_privilege('anon', 'public.review_replies', 'INSERT')
                  and not has_any_column_privilege('anon', 'public.review_replies', 'UPDATE')
                  and not has_table_privilege('anon', 'public.review_replies', 'DELETE'),
                  'anon no tiene ningún permiso sobre review_replies');
select pg_temp.ok(has_table_privilege('service_role', 'public.review_replies', 'SELECT, INSERT, UPDATE, DELETE'),
                  'service_role (soporte) lee, escribe y es el único que borra');
select pg_temp.ok((select p.prosecdef and p.proconfig @> array['search_path=public'] from pg_proc p
                    where p.oid = 'public.fill_review_reply()'::regprocedure)
                  and exists (select 1 from pg_trigger
                               where tgrelid = 'public.review_replies'::regclass and not tgisinternal
                                 and tgfoid = 'public.fill_review_reply()'::regprocedure
                                 and tgtype & 2 = 2 and tgtype & 4 = 4 and tgtype & 16 = 0),
                  'fill_review_reply (security definer, search_path fijo) es un disparador before insert');
select pg_temp.ok(exists (select 1 from pg_trigger
                           where tgrelid = 'public.review_replies'::regclass and not tgisinternal
                             and tgfoid = 'public.guard_review_reply_update()'::regprocedure
                             and tgtype & 2 = 2 and tgtype & 16 = 16 and tgtype & 4 = 0),
                  'guard_review_reply_update es un disparador before update');
select pg_temp.ok((select not p.prosecdef and l.lanname = 'plpgsql' and not p.proretset
                          and p.prorettype = 'public.review_replies'::regtype
                          and p.proargnames = array['p_review_id', 'p_texto']
                          and p.proconfig @> array['search_path=public']
                     from pg_proc p join pg_language l on l.oid = p.prolang
                    where p.oid = 'public.responder_resena(uuid,text)'::regprocedure),
                  'responder_resena(p_review_id, p_texto) es plpgsql, security invoker (aplica el RLS) y devuelve la fila');
select pg_temp.ok(has_function_privilege('authenticated', 'public.responder_resena(uuid,text)', 'execute')
                  and not has_function_privilege('anon', 'public.responder_resena(uuid,text)', 'execute')
                  and not exists (select 1 from pg_proc p, aclexplode(p.proacl) a
                                   where p.oid = 'public.responder_resena(uuid,text)'::regprocedure and a.grantee = 0),
                  'responder_resena la ejecuta authenticated; ni anon ni PUBLIC');
select pg_temp.ok((select p.prosecdef and p.provolatile = 's' and p.proconfig @> array['search_path=public'] from pg_proc p
                    where p.oid = 'public.is_review_agency_owner(uuid)'::regprocedure)
                  and has_function_privilege('authenticated', 'public.is_review_agency_owner(uuid)', 'execute')
                  and not has_function_privilege('anon', 'public.is_review_agency_owner(uuid)', 'execute'),
                  'is_review_agency_owner (la usan las políticas) es stable, security definer y solo de authenticated');
select pg_temp.ok(not has_function_privilege('authenticated', 'public.fill_review_reply()', 'execute')
                  and not has_function_privilege('anon', 'public.fill_review_reply()', 'execute')
                  and not has_function_privilege('authenticated', 'public.guard_review_reply_update()', 'execute')
                  and not has_function_privilege('anon', 'public.guard_review_reply_update()', 'execute'),
                  'nadie de la API ejecuta los disparadores a mano');

-- 1. Fixtures: reseñas de planes de ecoandes (A) y una de patrimonio (B) ----------------------------------------------
do $$
declare pd_a uuid := pg_temp.mk_date('ecoandes@demo.com', 'TEST Respuestas A');
        pd_b uuid := pg_temp.mk_date('patrimonio@demo.com', 'TEST Respuestas B');
begin
  perform set_config('test.pd_a', pd_a::text, false);
  perform pg_temp.mk_review('r_rpc', pd_a, pg_temp.uid('santiago@demo.com'));    -- la dueña responde con la RPC
  perform pg_temp.mk_review('r_insert', pd_a, pg_temp.uid('camila@demo.com'));   -- la dueña responde con un INSERT
  perform pg_temp.mk_review('r_forced', pd_a, pg_temp.uid('viajero@demo.com'));  -- el cliente manda otro agency_id
  perform pg_temp.mk_review('r_free', pd_a, pg_temp.uid('santiago@demo.com'));   -- nadie de afuera logra responderla
  perform pg_temp.mk_review('r_length', pd_a, pg_temp.uid('camila@demo.com'));   -- límites del texto
  perform pg_temp.mk_review('r_old', pd_a, pg_temp.uid('viajero@demo.com'));     -- respuesta con fecha vieja (seed)
  perform pg_temp.mk_review('r_b', pd_b, pg_temp.uid('santiago@demo.com'));      -- reseña de la otra agencia
end $$;

-- 2. La dueña responde con responder_resena; repetirla reemplaza el texto ---------------------------------------------
do $$
declare v review_replies;
begin
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  v := public.responder_resena(pg_temp.v('r_rpc'), '  ¡Gracias por venir, Santiago!  ');
  reset role;
  perform pg_temp.ok(v.review_id = pg_temp.v('r_rpc') and v.agency_id = pg_temp.agency_of('ecoandes@demo.com')
                     and v.texto = '¡Gracias por venir, Santiago!' and v.created_at = now() and v.editada_at is null,
                     'la dueña responde con responder_resena: devuelve la fila, con su agencia y el texto recortado');
  perform pg_temp.ok((select count(*) = 1 from review_replies where review_id = pg_temp.v('r_rpc')),
                     'queda guardada una respuesta');

  set local role authenticated;
  v := public.responder_resena(pg_temp.v('r_rpc'), '¡Gracias por venir, Santiago!');
  reset role;
  perform pg_temp.ok(v.editada_at is null, 'el mismo texto otra vez (sin los espacios) no la marca como editada');

  set local role authenticated;
  v := public.responder_resena(pg_temp.v('r_rpc'), 'Gracias, Santiago. ¡Te esperamos en la próxima salida!');
  reset role;
  perform pg_temp.ok(v.texto = 'Gracias, Santiago. ¡Te esperamos en la próxima salida!' and v.editada_at = now()
                     and v.created_at = now()
                     and (select count(*) = 1 from review_replies where review_id = pg_temp.v('r_rpc')),
                     'con otro texto la RPC actualiza la misma respuesta (no falla ni duplica) y marca editada_at');

  -- Como el seed (postgres): una respuesta de hace dos días. editada_at se ignora al crear.
  insert into review_replies (review_id, texto, created_at, editada_at)
  values (pg_temp.v('r_old'), 'Gracias por tu reseña', now() - interval '2 days', now() - interval '1 day');
  perform pg_temp.ok((pg_temp.reply(pg_temp.v('r_old'))).editada_at is null
                     and (pg_temp.reply(pg_temp.v('r_old'))).created_at = now() - interval '2 days',
                     'al crear, editada_at siempre queda null (lo que se mande se ignora)');
  set local role authenticated;
  v := public.responder_resena(pg_temp.v('r_old'), 'Gracias por tu reseña, ¡vuelve pronto!');
  reset role;
  perform pg_temp.ok(v.editada_at = now() and v.created_at = now() - interval '2 days' and v.editada_at > v.created_at,
                     'editar marca editada_at = now() y conserva created_at');
end $$;

-- 3. La dueña también responde con un INSERT directo; un segundo INSERT choca con la llave primaria ------------------
do $$
declare v review_replies;
begin
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format($q$insert into review_replies (review_id, texto) values (%L, '  Gracias, Camila  ')$q$,
                                             pg_temp.v('r_insert'))) = 1,
                     'la dueña responde con un INSERT directo');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, 'Otra respuesta')$q$,
                                    pg_temp.v('r_insert')),
                             'review_replies_pkey', 'un segundo INSERT para la misma reseña falla: una respuesta por reseña');
  v := public.responder_resena(pg_temp.v('r_insert'), 'Gracias, Camila ');
  perform pg_temp.ok(v.texto = 'Gracias, Camila' and v.editada_at is null
                     and v.agency_id = pg_temp.agency_of('ecoandes@demo.com'),
                     'el INSERT guardó el texto recortado y la RPC con el mismo texto no lo marca editado');
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set texto = '  Gracias, Camila ' where review_id = %L$q$,
                                             pg_temp.v('r_insert'))) = 1
                     and (pg_temp.reply(pg_temp.v('r_insert'))).editada_at is null,
                     'un UPDATE directo con el mismo texto recortado tampoco');
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set texto = 'Gracias, Camila. ¡Buen viaje!' where review_id = %L$q$,
                                             pg_temp.v('r_insert'))) = 1
                     and (pg_temp.reply(pg_temp.v('r_insert'))).editada_at = now()
                     and (pg_temp.reply(pg_temp.v('r_insert'))).texto = 'Gracias, Camila. ¡Buen viaje!',
                     'un UPDATE directo con otro texto sí marca editada_at');
  reset role;
end $$;

-- 4. agency_id lo decide la base, no el cliente --------------------------------------------------------------------
do $$
declare v_a uuid := pg_temp.agency_of('ecoandes@demo.com'); v_b uuid := pg_temp.agency_of('patrimonio@demo.com');
begin
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.affected(format($q$insert into review_replies (review_id, agency_id, texto) values (%L, %L, 'Gracias por elegirnos')$q$,
                                  pg_temp.v('r_forced'), v_b));
  reset role;
  perform pg_temp.ok((pg_temp.reply(pg_temp.v('r_forced'))).agency_id = v_a,
                     'agency_id sale de la reseña → plan → agencia: el que manda el cliente se pisa');

  perform pg_temp.act_as('patrimonio@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, agency_id, texto) values (%L, %L, 'Respuesta ajena')$q$,
                                    pg_temp.v('r_free'), v_b),
                             'row-level security', 'otra agencia no responde una reseña ajena mandando su propio agency_id');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, agency_id, texto) values (%L, %L, 'Respuesta ajena')$q$,
                                    pg_temp.v('r_free'), v_a),
                             'row-level security', 'ni mandando el agency_id de la agencia dueña');
  reset role;
end $$;

-- 5. Otra agencia: no edita ni responde lo ajeno; sí lo suyo -------------------------------------------------------
do $$
declare v review_replies; v_before text := (pg_temp.reply(pg_temp.v('r_rpc'))).texto;
begin
  perform pg_temp.act_as('patrimonio@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set texto = 'Texto de otra agencia' where review_id = %L$q$,
                                             pg_temp.v('r_rpc'))) = 0,
                     'otra agencia no edita una respuesta ajena (RLS: 0 filas)');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Texto de otra agencia')$q$, pg_temp.v('r_rpc')),
                             'NO_ES_TU_RESENA', 'responder_resena: otra agencia recibe NO_ES_TU_RESENA sobre una reseña ya respondida');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Texto de otra agencia')$q$, pg_temp.v('r_free')),
                             'NO_ES_TU_RESENA', 'y sobre una sin responder');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'x')$q$, pg_temp.v('r_free')),
                             'NO_ES_TU_RESENA', 'la autorización va antes que el texto (un texto inválido no cambia el error)');
  v := public.responder_resena(pg_temp.v('r_b'), 'Gracias por visitarnos');
  reset role;
  perform pg_temp.ok(v.review_id = pg_temp.v('r_b') and v.agency_id = pg_temp.agency_of('patrimonio@demo.com'),
                     'la otra agencia sí responde las reseñas de sus propios planes');
  perform pg_temp.ok((pg_temp.reply(pg_temp.v('r_rpc'))).texto = v_before and pg_temp.reply(pg_temp.v('r_free')) is null,
                     'los rechazos no cambian ni crean respuestas');
end $$;

-- 6. Viajeros y admin no responden ----------------------------------------------------------------------------------
do $$
begin
  perform pg_temp.act_as('santiago@demo.com');  -- autor de r_rpc y de r_free
  set local role authenticated;
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, 'Respondo mi reseña')$q$,
                                    pg_temp.v('r_free')),
                             'row-level security', 'un viajero no responde reseñas, ni la suya');
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set texto = 'Cambio la respuesta' where review_id = %L$q$,
                                             pg_temp.v('r_rpc'))) = 0,
                     'el viajero no edita la respuesta a su reseña (RLS: 0 filas)');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Respondo mi reseña')$q$, pg_temp.v('r_free')),
                             'NO_ES_TU_RESENA', 'responder_resena: un viajero recibe NO_ES_TU_RESENA');
  reset role;
  perform pg_temp.act_as('admin@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Respuesta del admin')$q$, pg_temp.v('r_free')),
                             'NO_ES_TU_RESENA', 'el admin tampoco responde en nombre de la agencia');
  reset role;
  perform pg_temp.ok(pg_temp.reply(pg_temp.v('r_free')) is null, 'r_free sigue sin respuesta');
end $$;

-- 7. Nadie de la API borra una respuesta ----------------------------------------------------------------------------
do $$
declare e text;
begin
  foreach e in array array['ecoandes@demo.com', 'santiago@demo.com', 'patrimonio@demo.com'] loop
    perform pg_temp.act_as(e);
    set local role authenticated;
    perform pg_temp.fails_with(format('delete from review_replies where review_id = %L', pg_temp.v('r_rpc')),
                               'permission denied', format('%s no puede borrar respuestas (se editan, no se borran)', e));
    reset role;
  end loop;
  perform pg_temp.ok(pg_temp.reply(pg_temp.v('r_rpc')) is not null, 'la respuesta sigue ahí');
end $$;

-- 8. Lectura: viajeros y agencias sí; anon no; un JWT sin usuario no responde ---------------------------------------
do $$
declare v_ids uuid[] := array[pg_temp.v('r_rpc'), pg_temp.v('r_insert'), pg_temp.v('r_forced'), pg_temp.v('r_old'),
                              pg_temp.v('r_b')];
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.ok((select texto from review_replies where review_id = pg_temp.v('r_rpc'))
                     = 'Gracias, Santiago. ¡Te esperamos en la próxima salida!',
                     'el autor de la reseña lee la respuesta');
  reset role;
  perform pg_temp.act_as('camila@demo.com');
  set local role authenticated;
  perform pg_temp.ok((select count(*) = 5 from review_replies where review_id = any (v_ids)),
                     'otro viajero lee todas las respuestas (como las reseñas: reviews_select_all)');
  reset role;
  perform pg_temp.act_as('patrimonio@demo.com');
  set local role authenticated;
  perform pg_temp.ok((select count(*) = 5 from review_replies where review_id = any (v_ids)),
                     'otra agencia también las lee');
  reset role;
  perform pg_temp.act_as('');
  set local role authenticated;
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Sin usuario')$q$, pg_temp.v('r_free')),
                             'NO_AUTENTICADO', 'authenticated sin usuario en el token: NO_AUTENTICADO');
  reset role;
  set local role anon;
  perform pg_temp.fails_with('select count(*) from review_replies', 'permission denied', 'anon no lee respuestas');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, 'Anónimo')$q$,
                                    pg_temp.v('r_free')),
                             'permission denied', 'anon no escribe respuestas');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Anónimo')$q$, pg_temp.v('r_free')),
                             'permission denied', 'anon no ejecuta responder_resena');
  reset role;
end $$;

-- 9. Texto: recortado, de 2 a 1000 caracteres -----------------------------------------------------------------------
do $$
declare v review_replies; r uuid := pg_temp.v('r_length');
begin
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'a')$q$, r),
                             'RESPUESTA_INVALIDA', 'responder_resena con 1 carácter: RESPUESTA_INVALIDA');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, '   a   ')$q$, r),
                             'RESPUESTA_INVALIDA', '1 carácter rodeado de espacios también (se cuenta recortado)');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, '      ')$q$, r),
                             'RESPUESTA_INVALIDA', 'solo espacios: RESPUESTA_INVALIDA');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, null)$q$, r),
                             'RESPUESTA_INVALIDA', 'sin texto (null): RESPUESTA_INVALIDA');
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, %L)$q$, r, repeat('x', 1001)),
                             'RESPUESTA_INVALIDA', '1001 caracteres: RESPUESTA_INVALIDA');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, '  a ')$q$, r),
                             'review_replies_texto_check', 'un INSERT directo de 1 carácter lo frena el check');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, %L)$q$, r, repeat('x', 1001)),
                             'review_replies_texto_check', 'un INSERT directo de 1001 caracteres también');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, null)$q$, r),
                             'not-null', 'un INSERT directo sin texto: not null');
  perform pg_temp.ok(pg_temp.reply(r) is null, 'ningún rechazo dejó una respuesta');

  v := public.responder_resena(r, ' ok ');
  perform pg_temp.ok(v.texto = 'ok', '2 caracteres se aceptan');
  v := public.responder_resena(r, '  ' || repeat('x', 1000) || '  ');
  perform pg_temp.ok(v.texto = repeat('x', 1000) and v.editada_at = now(),
                     '1000 caracteres (más espacios que se recortan) se aceptan');
  perform pg_temp.fails_with(format($q$update review_replies set texto = 'b' where review_id = %L$q$, r),
                             'review_replies_texto_check', 'un UPDATE directo a 1 carácter lo frena el check');
  perform pg_temp.fails_with(format($q$update review_replies set texto = %L where review_id = %L$q$, repeat('y', 1001), r),
                             'review_replies_texto_check', 'un UPDATE directo a 1001 caracteres también');
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set texto = 'no' where review_id = %L$q$, r)) = 1
                     and (pg_temp.reply(r)).texto = 'no',
                     'un UPDATE directo a 2 caracteres se acepta');
  reset role;
end $$;

-- 10. review_id, agency_id y created_at no cambian; editada_at no se escribe a mano --------------------------------
do $$
declare r uuid := pg_temp.v('r_rpc'); v_before text := pg_temp.reply(pg_temp.v('r_rpc'))::text;
        v_b uuid := pg_temp.agency_of('patrimonio@demo.com');
begin
  -- Por la API, sin permiso de columna (authenticated solo actualiza texto).
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format('update review_replies set agency_id = %L where review_id = %L', v_b, r),
                             'permission denied', 'la dueña no cambia agency_id (sin permiso de columna)');
  perform pg_temp.fails_with(format($q$update review_replies set created_at = now() - interval '1 year' where review_id = %L$q$, r),
                             'permission denied', 'ni created_at');
  perform pg_temp.fails_with(format('update review_replies set review_id = %L where review_id = %L', pg_temp.v('r_free'), r),
                             'permission denied', 'ni review_id');
  perform pg_temp.fails_with(format('update review_replies set editada_at = null where review_id = %L', r),
                             'permission denied', 'ni editada_at');
  reset role;

  -- Con todos los permisos (postgres: dashboard, migraciones; service_role: soporte), la guardia.
  perform pg_temp.fails_with(format('update review_replies set review_id = %L where review_id = %L', pg_temp.v('r_free'), r),
                             'RESPUESTA_INMUTABLE', 'postgres: review_id no cambia (RESPUESTA_INMUTABLE)');
  perform pg_temp.fails_with(format('update review_replies set agency_id = %L where review_id = %L', v_b, r),
                             'RESPUESTA_INMUTABLE', 'postgres: agency_id no cambia');
  perform pg_temp.fails_with(format($q$update review_replies set created_at = now() - interval '1 year' where review_id = %L$q$, r),
                             'RESPUESTA_INMUTABLE', 'postgres: created_at no cambia');
  set local role service_role;
  perform pg_temp.fails_with(format('update review_replies set agency_id = %L where review_id = %L', v_b, r),
                             'RESPUESTA_INMUTABLE', 'service_role: agency_id tampoco');
  perform pg_temp.ok(pg_temp.affected(format($q$update review_replies set editada_at = now() - interval '1 day' where review_id = %L$q$,
                                             pg_temp.v('r_forced'))) = 1
                     and (pg_temp.reply(pg_temp.v('r_forced'))).editada_at is null,
                     'editada_at no se escribe a mano: solo cambia cuando cambia el texto');
  reset role;
  perform pg_temp.ok(pg_temp.reply(r)::text = v_before, 'los rechazos no cambian la respuesta');
end $$;

-- 11. Reseña que no existe ------------------------------------------------------------------------------------------
do $$
begin
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  perform pg_temp.fails_with(format($q$select public.responder_resena(%L, 'Hola')$q$, gen_random_uuid()),
                             'RESENA_NO_EXISTE', 'responder_resena sobre una reseña que no existe: RESENA_NO_EXISTE');
  perform pg_temp.fails_with($q$select public.responder_resena(null, 'Hola')$q$,
                             'RESENA_NO_EXISTE', 'sin reseña (null): RESENA_NO_EXISTE');
  perform pg_temp.fails_with(format($q$insert into review_replies (review_id, texto) values (%L, 'Hola')$q$, gen_random_uuid()),
                             'RESENA_NO_EXISTE', 'un INSERT directo sobre una reseña que no existe: RESENA_NO_EXISTE (disparador)');
  reset role;
end $$;

-- 12. Borrar la reseña borra su respuesta (intencional) -------------------------------------------------------------
do $$
begin
  perform pg_temp.act_as('santiago@demo.com');
  set local role authenticated;
  perform pg_temp.ok(pg_temp.affected(format('delete from reviews where id = %L', pg_temp.v('r_rpc'))) = 1,
                     'el viajero borra su reseña (reviews_delete_own), aunque no tenga permiso sobre review_replies');
  reset role;
  perform pg_temp.ok(not exists (select 1 from review_replies where review_id = pg_temp.v('r_rpc')),
                     'la respuesta cae en cascada con la reseña');
end $$;

-- 13. Cuenta eliminada (0022): la reseña anónima conserva su respuesta y se puede responder -------------------------
do $$
declare w uuid; v review_replies; pd uuid := pg_temp.v('pd_a');
begin
  w := pg_temp.mk_user('borrable@t23.test', 'Wendy Borrable');
  perform pg_temp.mk_review('rw1', pd, w);
  perform pg_temp.mk_review('rw2', pd, w);
  perform pg_temp.act_as('ecoandes@demo.com');
  set local role authenticated;
  v := public.responder_resena(pg_temp.v('rw1'), 'Gracias, Wendy');
  reset role;

  perform pg_temp.ok(pg_temp.affected(format('delete from auth.users where id = %L', w)) = 1,
                     'la viajera elimina su cuenta (cascada de 0022) con una reseña respondida');
  perform pg_temp.ok((select viajero_id is null from reviews where id = pg_temp.v('rw1'))
                     and (pg_temp.reply(pg_temp.v('rw1'))).texto = 'Gracias, Wendy',
                     'la reseña queda anónima y su respuesta sigue (cuelga de la reseña, no de la viajera)');

  set local role authenticated;
  v := public.responder_resena(pg_temp.v('rw2'), 'Gracias por tu reseña');
  perform pg_temp.ok(v.review_id = pg_temp.v('rw2') and v.agency_id = pg_temp.agency_of('ecoandes@demo.com')
                     and (select viajero_id is null from reviews where id = pg_temp.v('rw2')),
                     'una reseña anónima (viajero_id null) se puede responder');
  v := public.responder_resena(pg_temp.v('rw1'), 'Gracias, Wendy. ¡Te extrañaremos!');
  perform pg_temp.ok(v.editada_at = now(), 'y la respuesta de antes se puede editar');
  reset role;

  perform pg_temp.act_as('camila@demo.com');
  set local role authenticated;
  perform pg_temp.ok((select count(*) = 2 from review_replies where review_id in (pg_temp.v('rw1'), pg_temp.v('rw2'))),
                     'los viajeros leen las respuestas de reseñas anónimas');
  reset role;
end $$;

-- 14. Solo service_role borra ---------------------------------------------------------------------------------------
set local role service_role;
select pg_temp.ok(pg_temp.affected(format('delete from review_replies where review_id = %L', pg_temp.v('r_insert'))) = 1,
                  'service_role (soporte) sí puede borrar una respuesta');
reset role;

rollback;

-- `supabase test db` (pg_prove) lee TAP: llegar hasta aquí sin error es la prueba del archivo.
\echo '1..1'
\echo 'ok 1 - 0023_respuestas_resenas'
