-- =====================================================================
-- Diverso App — 0024: reseñas públicas para el viajero, con el nombre corto del autor
-- =====================================================================
-- Hasta 0023 la app del viajero leía `reviews` con el embed `profiles(nombre)`, pero `profiles_select_own` (0001)
-- solo deja ver el perfil propio: para las reseñas de otros el nombre llegaba null y todas firmaban «Viajero». Abrir
-- `profiles` no es opción (tiene teléfono, documento, fecha de nacimiento). Estas dos funciones de solo lectura
-- devuelven lo público de una reseña y nada más:
--
--   1. resenas_publicas(p_agency_id, p_plan_id, p_limite, p_desde) — reseñas de una agencia o de un plan:
--        * solo de planes que el viajero ve en el catálogo: `estado = 'publicado'` y `agencia_habilitada(agency_id)`,
--          la misma regla que `plans_select_published` (0002) aplica al viajero. Un plan en borrador o archivado, o de
--          una agencia pendiente, rechazada o con el RNT vencido, no muestra reseñas;
--        * filtros combinables: `(p_agency_id is null or p.agency_id = p_agency_id) and (p_plan_id is null or
--          r.plan_id = p_plan_id)`. Sin agencia NI plan, ninguna fila: no hay un listado global de reseñas;
--        * el autor solo como `nombre_corto_viajero` (0016) con `left join profiles`: «Laura V.»; si eliminó su cuenta
--          (0022, viajero_id null) o no queda nada publicable del nombre, «Viajero». Nunca viajero_id, booking_id,
--          correo, teléfono ni documento;
--        * `plan_foto` = la primera foto del plan, tal como está guardada (null si no tiene);
--        * la respuesta de la agencia (review_replies, 0023) en `respuesta_texto`, `respuesta_created_at` y
--          `respuesta_editada_at`; null si no hay. Una respuesta por reseña (llave primaria): no duplica filas;
--        * de la más nueva a la más antigua, con `id` como desempate (las páginas no se solapan ni se saltan filas);
--          `p_limite` se acota a 1–50 (por defecto 20) y `p_desde` nunca es negativo, como `resenas_agencia` (0018).
--   2. distribucion_resenas_agencia(p_agency_id) — cuántas reseñas de 5, 4, 3, 2 y 1 estrellas tiene la agencia, con
--      la misma visibilidad. Siempre 5 filas, en ese orden, con 0 donde no hay; una agencia inexistente, nula o no
--      habilitada da 5 filas en 0.
--
-- Las dos: `security definer` (leen profiles y planes sin depender del RLS de quien llama: la visibilidad se decide
-- aquí), `stable`, `search_path` fijo y solo `authenticated`, como el catálogo de planes (anon no lee planes) y como
-- resenas_agencia (0018). Las reseñas ya eran legibles para todo autenticado (reviews_select_all); lo nuevo es el
-- nombre corto, y ese solo pasa por nombre_corto_viajero.
--
-- Segura sobre una BD con 0001–0023: solo crea funciones; no toca tablas, políticas ni datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. resenas_publicas
-- ---------------------------------------------------------------------
create or replace function public.resenas_publicas(
  p_agency_id uuid default null,
  p_plan_id   uuid default null,
  p_limite    int  default 20,
  p_desde     int  default 0
)
returns table (
  id                   uuid,
  plan_id              uuid,
  plan_titulo          text,
  plan_foto            text,
  calificacion         int,
  comentario           text,
  nombre_corto         text,
  created_at           timestamptz,
  respuesta_texto      text,
  respuesta_created_at timestamptz,
  respuesta_editada_at timestamptz
)
language sql stable security definer
set search_path = public
as $$
  select r.id, r.plan_id, p.titulo, p.fotos[1], r.calificacion, r.comentario,
         public.nombre_corto_viajero(pr.nombre), r.created_at,
         rr.texto, rr.created_at, rr.editada_at
    from public.reviews r
    join public.plans p on p.id = r.plan_id
    left join public.profiles pr on pr.id = r.viajero_id
    left join public.review_replies rr on rr.review_id = r.id
   where (p_agency_id is not null or p_plan_id is not null)
     and (p_agency_id is null or p.agency_id = p_agency_id)
     and (p_plan_id is null or r.plan_id = p_plan_id)
     -- Lo que el viajero ve del catálogo (plans_select_published, 0002).
     and p.estado = 'publicado'
     and public.agencia_habilitada(p.agency_id)
   order by r.created_at desc, r.id desc
   limit least(greatest(coalesce(p_limite, 20), 1), 50)
  offset greatest(coalesce(p_desde, 0), 0);
$$;

comment on function public.resenas_publicas(uuid, uuid, int, int) is
  'Reseñas de una agencia o de un plan visibles en el catálogo (publicado y agencia habilitada), con el nombre corto '
  'del autor y la respuesta de la agencia; paginadas (1–50, por defecto 20). Sin agencia ni plan: ninguna fila.';

-- ---------------------------------------------------------------------
-- 2. distribucion_resenas_agencia
-- ---------------------------------------------------------------------
create or replace function public.distribucion_resenas_agencia(p_agency_id uuid)
returns table (calificacion int, total int)
language sql stable security definer
set search_path = public
as $$
  select g.estrellas, coalesce(c.total, 0)
    from generate_series(5, 1, -1) as g(estrellas)
    left join (
      select r.calificacion as estrellas, count(*)::int as total
        from public.reviews r
        join public.plans p on p.id = r.plan_id
       where p.agency_id = p_agency_id
         and p.estado = 'publicado'
         and public.agencia_habilitada(p.agency_id)
       group by r.calificacion
    ) c on c.estrellas = g.estrellas
   order by g.estrellas desc;
$$;

comment on function public.distribucion_resenas_agencia(uuid) is
  'Cuántas reseñas de 5, 4, 3, 2 y 1 estrellas tiene la agencia en sus planes visibles. Siempre 5 filas (0 si no hay).';

-- ---------------------------------------------------------------------
-- 3. Permisos (explícitos: en la nube no hay exposición automática)
-- ---------------------------------------------------------------------
-- Las funciones nuevas en `public` nacen ejecutables por PUBLIC (y Supabase las concede a anon y service_role): se
-- cierra todo y se abre solo a authenticated, como resenas_agencia (0018).
revoke all on function public.resenas_publicas(uuid, uuid, int, int) from public, anon, service_role;
grant execute on function public.resenas_publicas(uuid, uuid, int, int) to authenticated;

revoke all on function public.distribucion_resenas_agencia(uuid) from public, anon, service_role;
grant execute on function public.distribucion_resenas_agencia(uuid) to authenticated;
