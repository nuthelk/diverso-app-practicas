-- =====================================================================
-- Diverso App — 0023: la agencia responde las reseñas de sus planes
-- =====================================================================
-- Hasta 0022 una reseña era un monólogo: la agencia la leía en el panel («Reseñas», 0018) pero no podía contestar,
-- y el viajero que lee la ficha del plan no sabía si la agencia atendió una queja.
--
--   1. review_replies: UNA respuesta por reseña (review_id es la llave primaria: lo garantiza la base, no el
--      cliente), escrita por la agencia dueña del plan reseñado. Texto de 2 a 1000 caracteres, guardado recortado.
--      editada_at queda null hasta que el texto cambia; el mismo texto (aunque llegue con otros espacios) no la toca.
--   2. Disparadores:
--        * fill_review_reply (before insert, security definer): agency_id sale de la reseña → plan → agencia; lo que
--          mande el cliente se pisa. Recorta el texto y deja editada_at en null. Sin reseña: RESENA_NO_EXISTE.
--        * guard_review_reply_update (before update): review_id, agency_id y created_at no cambian nunca
--          (RESPUESTA_INMUTABLE), tampoco para postgres ni service_role. editada_at no se escribe a mano: pasa a now()
--          cuando cambia el texto y si no, conserva su valor.
--   3. RLS: leen todos los autenticados (el mismo público que reviews_select_all: los viajeros ven las respuestas en
--      la app); crea y edita solo la dueña de la agencia del plan reseñado (is_review_agency_owner). Sin política de
--      delete y sin permiso de DELETE: las respuestas se editan, no se borran (solo service_role, para soporte).
--      Por la API, authenticated solo actualiza `texto` e inserta review_id/agency_id/texto (created_at y editada_at
--      los pone la base). anon: nada.
--   4. responder_resena(p_review_id, p_texto) — la RPC de las apps. SECURITY INVOKER a propósito: corre con el RLS de
--      quien llama, así que la política de insert/update es la barrera real; la función solo antepone errores
--      legibles. Crea la respuesta o, si ya existe, reemplaza su texto (insert … on conflict do update) y devuelve la
--      fila. Errores (como mensaje de la excepción, igual que las demás RPC): NO_AUTENTICADO (sin usuario),
--      RESENA_NO_EXISTE, NO_ES_TU_RESENA (quien llama no es la dueña de la agencia del plan reseñado: viajero, otra
--      agencia o admin; un error claro en vez de 0 filas), RESPUESTA_INVALIDA (texto recortado fuera de 2–1000).
--
-- Borrados en cascada (intencionales):
--   * El viajero borra su reseña (reviews_delete_own) → su respuesta cae con ella: no hay respuesta sin reseña. La
--     cascada corre como el dueño de la tabla, así que no necesita que el viajero tenga permiso sobre review_replies.
--   * Se borra la agencia (solo el admin, agencies_delete_admin) → caen sus planes, sus reseñas y sus respuestas.
--   * La cuenta del viajero se elimina (0022) → la reseña queda anónima (viajero_id null) y su respuesta SIGUE: la
--     respuesta cuelga de la reseña, no del viajero. Una reseña anónima se puede responder y editar como cualquiera.
--
-- Segura sobre una BD con 0001–0022: solo crea objetos nuevos; no toca datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tabla
-- ---------------------------------------------------------------------
create table public.review_replies (
  review_id   uuid primary key references public.reviews(id) on delete cascade,
  agency_id   uuid not null references public.agencies(id) on delete cascade,
  texto       text not null
              constraint review_replies_texto_check check (char_length(btrim(texto)) between 2 and 1000),
  created_at  timestamptz not null default now(),
  editada_at  timestamptz
);
-- «Las respuestas de mi agencia» y la acción on delete cascade desde agencies.
create index review_replies_agency_idx on public.review_replies(agency_id);

comment on table public.review_replies is
  'Respuesta pública de la agencia a una reseña de sus planes (0023). Una por reseña; se edita, no se borra.';
comment on column public.review_replies.agency_id is
  'Agencia que responde: la del plan reseñado, la pone el disparador fill_review_reply (lo que mande el cliente se ignora).';
comment on column public.review_replies.texto is
  'Texto de la respuesta, recortado, de 2 a 1000 caracteres. Lo ven los viajeros.';
comment on column public.review_replies.editada_at is
  'Última vez que cambió el texto. Null = nunca se editó. Solo la pone guard_review_reply_update.';

-- ---------------------------------------------------------------------
-- 2. ¿Quien llama es dueña de la agencia del plan reseñado?
-- ---------------------------------------------------------------------
-- security definer (como is_agency_owner e is_plan_agency_booking_owner de 0001): las políticas la evalúan con el
-- usuario de la API y no deben depender de si ese usuario ve el plan (un plan archivado no es visible para otros).
create or replace function public.is_review_agency_owner(p_review_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.reviews r
      join public.plans p on p.id = r.plan_id
      join public.agencies a on a.id = p.agency_id
     where r.id = p_review_id and a.owner_user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- 3. Disparadores
-- ---------------------------------------------------------------------
-- Antes de insertar: la agencia sale de la reseña (como fill_review_from_booking deriva plan y viajero de la reserva).
-- security definer: lee la reseña y el plan aunque quien llama no los vea. Corre antes del RLS (WITH CHECK) y de los
-- checks, así que la política y el check ven la fila ya completa y recortada. En un upsert (responder_resena),
-- `excluded` ya trae el texto recortado.
create or replace function public.fill_review_reply()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency uuid;
begin
  select p.agency_id into v_agency
    from public.reviews r
    join public.plans p on p.id = r.plan_id
   where r.id = new.review_id;
  if not found then
    raise exception 'RESENA_NO_EXISTE';
  end if;
  new.agency_id := v_agency;
  new.texto := btrim(new.texto);
  -- Una respuesta nueva nunca nace editada. created_at sí se respeta: por la API no hay permiso para mandarlo
  -- (default now()); el seed o soporte pueden fecharla en el pasado.
  new.editada_at := null;
  return new;
end;
$$;

create trigger review_replies_fill
  before insert
  on public.review_replies
  for each row execute function public.fill_review_reply();

-- Antes de actualizar: la identidad de la respuesta no cambia y editada_at la decide el texto. Aplica a todos los
-- roles (también postgres y service_role): por la API ya no hay permiso de columna, esto cubre el dashboard y soporte.
create or replace function public.guard_review_reply_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.review_id is distinct from old.review_id
     or new.agency_id is distinct from old.agency_id
     or new.created_at is distinct from old.created_at then
    raise exception 'RESPUESTA_INMUTABLE'
      using detail = 'review_id, agency_id y created_at de una respuesta no cambian; solo se edita el texto.';
  end if;
  new.texto := btrim(new.texto);
  if new.texto is distinct from old.texto then
    new.editada_at := now();
  else
    new.editada_at := old.editada_at;
  end if;
  return new;
end;
$$;

create trigger review_replies_guard_update
  before update
  on public.review_replies
  for each row execute function public.guard_review_reply_update();

-- ---------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------
alter table public.review_replies enable row level security;

-- Mismo público que reviews_select_all: quien ve la reseña ve su respuesta.
create policy review_replies_select_all on public.review_replies
  for select to authenticated using (true);
-- WITH CHECK se evalúa después de fill_review_reply: agency_id ya es el del plan, pero la regla mira la reseña.
create policy review_replies_insert_agency on public.review_replies
  for insert to authenticated
  with check (public.is_review_agency_owner(review_id));
create policy review_replies_update_agency on public.review_replies
  for update to authenticated
  using (public.is_review_agency_owner(review_id))
  with check (public.is_review_agency_owner(review_id));
-- Sin política de delete: las respuestas se editan, no se borran.

-- ---------------------------------------------------------------------
-- 5. responder_resena (la RPC de las apps)
-- ---------------------------------------------------------------------
-- Devuelve la fila de review_replies (creada o actualizada). Las validaciones solo dan errores legibles; la barrera
-- es el RLS (security invoker) y el check de la tabla.
create or replace function public.responder_resena(p_review_id uuid, p_texto text)
returns public.review_replies
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_texto text := btrim(p_texto);
  v_reply public.review_replies;
begin
  if auth.uid() is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if p_review_id is null or not exists (select 1 from public.reviews where id = p_review_id) then
    raise exception 'RESENA_NO_EXISTE';
  end if;
  -- La autorización va antes que el texto: a quien no es la dueña no se le dice nada más.
  if not public.is_review_agency_owner(p_review_id) then
    raise exception 'NO_ES_TU_RESENA';
  end if;
  if v_texto is null or char_length(v_texto) not between 2 and 1000 then
    raise exception 'RESPUESTA_INVALIDA';
  end if;

  -- Una sola respuesta por reseña: si ya existe, se reemplaza su texto (guard_review_reply_update marca editada_at
  -- solo si cambió). Dos llamadas simultáneas no duplican: la llave primaria resuelve el conflicto.
  insert into public.review_replies (review_id, texto)
  values (p_review_id, v_texto)
  on conflict (review_id) do update set texto = excluded.texto
  returning * into v_reply;
  return v_reply;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Permisos (explícitos: en la nube no hay exposición automática)
-- ---------------------------------------------------------------------
-- Supabase concede todo a anon/authenticated/service_role por defecto en public: se revoca y se concede lo justo.
revoke all on public.review_replies from anon, authenticated;
grant select on public.review_replies to authenticated;
grant insert (review_id, agency_id, texto) on public.review_replies to authenticated;
grant update (texto) on public.review_replies to authenticated;
grant select, insert, update, delete on public.review_replies to service_role;

-- Los disparadores no necesitan EXECUTE para dispararse.
revoke all on function public.fill_review_reply() from public, anon, authenticated, service_role;
revoke all on function public.guard_review_reply_update() from public, anon, authenticated, service_role;

-- Las políticas la evalúan con el usuario de la API: authenticated necesita EXECUTE.
revoke all on function public.is_review_agency_owner(uuid) from public, anon, service_role;
grant execute on function public.is_review_agency_owner(uuid) to authenticated;

-- Como resenas_agencia (0018): sin sesión (service_role) no hay agencia dueña que autorizar.
revoke all on function public.responder_resena(uuid, text) from public, anon, service_role;
grant execute on function public.responder_resena(uuid, text) to authenticated;
