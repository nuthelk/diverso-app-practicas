-- =====================================================================
-- Diverso App — 0033: check-in por persona en la página de la salida
-- =====================================================================
-- Hasta 0031 la llegada se anotaba por reserva (`bookings.llegaron` = cuántas personas llegaron): no se podía decir QUIÉN
-- llegó, y un acompañante no se podía marcar sin quien compró. La agencia pide marcar a cada persona, sea quien compra o
-- un acompañante.
--
--   1. booking_checkins(booking_id, orden, llego, checkin_at): un registro por CUPO de la reserva. `orden` 0 = quien
--      compra; 1..pax-1 = los acompañantes, con el mismo `orden` de `booking_companions`. `llego` true = llegó, false = no
--      se presentó; sin fila = sin registrar. Va en una tabla aparte y no en columnas de `bookings` y de
--      `booking_companions` porque así también cubre los cupos pagados que no tienen acompañante registrado (reservas
--      anteriores a 0030, las de la demo, o las de una cuenta eliminada, a las que 0030 les borra los acompañantes). No
--      guarda ningún dato personal, por eso se conserva cuando la reserva queda anónima. RLS activo y sin políticas, y
--      además sin permisos: nadie la lee ni la escribe directo; todo pasa por las funciones de abajo.
--   2. bookings.llegaron / checkin_at (0031) quedan como el TOTAL que se mantiene, para que lo que ya los lee siga
--      igual: llegaron = cupos con llego = true, o null si ningún cupo de la reserva está registrado; checkin_at = la
--      última escritura, o null. Lo calcula `recalcular_llegadas` dentro de la misma transacción de cada escritura (no un
--      trigger: las dos únicas puertas de escritura son las funciones de aquí y así el orden «bloquear la reserva,
--      escribir, recalcular» queda a la vista). No hay escritura por otro lado: RLS no deja a la agencia actualizar
--      `bookings` ni tocar `booking_checkins`.
--   3. registrar_asistencia_persona(reserva, orden, llego): la puerta nueva. Mismas compuertas, mismos códigos y mismo
--      orden que registrar_asistencia: propiedad (RESERVA_NO_EXISTE), estado (CHECKIN_NO_PERMITIDO), cupo entre 0 y
--      pax-1 (LLEGADAS_INVALIDAS, el mismo código del rango de 0031) y fecha (CHECKIN_FUERA_DE_FECHA). `p_llego` null
--      borra el registro de ese cupo. Bloquea la fila de la reserva (`for update`) antes de escribir: dos pestañas que
--      marcan cupos distintos de la misma reserva se ponen en fila y el total no se corrompe.
--   4. registrar_asistencia(reserva, llegaron) (0031) se conserva (un panel viejo lo usa, y el nuevo para «Marcar todos»)
--      pero ya no escribe solo el total: reescribe los cupos de forma determinista —los primeros N llegaron, los demás
--      no; null los borra todos— y el total sale de ahí. Así las dos representaciones no pueden discrepar.
--   5. Lo ya registrado no se pierde: cada `llegaron` existente se convierte en sus cupos con la misma regla.
--   6. lista_viajeros_salida suma al final `llego`, `llego_at` (lo de esa persona) y `registrado`. Una reserva con datos
--      trae ahora SIEMPRE pax filas: un cupo sin acompañante registrado sale con `registrado = false`, rol
--      `acompanante` y todos los datos personales en null (también `nombre`), para que cada persona pagada se pueda
--      marcar. Sin datos (sin pagar, o completada hace más de 30 días) sigue la única fila de nombre corto con el total y
--      sin detalle por persona. Cambiar las columnas que devuelve obliga a borrarla y crearla de nuevo; nada depende de
--      ella en la base (solo la llama el panel).
--
-- Orden de despliegue: esta migración ANTES que el panel nuevo. Un panel viejo sigue funcionando contra ella (ignora las
-- columnas nuevas y su `registrar_asistencia` sigue respondiendo; un cupo sin datos le llega como un acompañante sin
-- nombre). Segura sobre una BD con 0001–0032 y re-ejecutable (`if not exists`, `or replace`; la copia de 5 solo toca
-- reservas sin ningún cupo).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Llegada de cada cupo
-- ---------------------------------------------------------------------
-- La clave foránea toma un bloqueo breve sobre `bookings` que frena sus escrituras hasta el final de esta migración: por
-- eso ningún check-in puede entrar entre la copia de lo ya registrado (5) y el cambio de las funciones.
create table if not exists public.booking_checkins (
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  -- Mismo tope que booking_companions (pax <= 20); que no pase de pax-1 lo exigen las funciones (un check no mira otra tabla).
  orden       smallint not null check (orden between 0 and 19),
  llego       boolean not null,
  checkin_at  timestamptz not null default now(),
  primary key (booking_id, orden)
);

comment on table public.booking_checkins is
  'Llegada de cada persona de una reserva a la salida: una fila por cupo registrado (orden 0 = quien compra, 1..pax-1 = acompañantes). Sin fila = sin registrar.';
comment on column public.booking_checkins.llego is 'true = llegó; false = no se presentó.';
comment on column public.booking_checkins.checkin_at is 'Cuándo se anotó `llego` por última vez con ese valor.';
comment on column public.bookings.llegaron is
  'Total que se mantiene desde booking_checkins: cupos con llego = true; null si ningún cupo está registrado (0 = nadie se presentó).';
comment on column public.bookings.checkin_at is
  'Cuándo se escribió por última vez la llegada de algún cupo de la reserva. Null cuando ninguno está registrado.';

alter table public.booking_checkins enable row level security;

-- Sin políticas RLS ya lo niega todo; además se quitan los permisos (defensa en profundidad, como en booking_companions).
revoke all on public.booking_checkins from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. El total de la reserva
-- ---------------------------------------------------------------------
-- Interna: solo la invocan las dos funciones de registro, con la fila de la reserva ya bloqueada.
create or replace function public.recalcular_llegadas(p_booking_id uuid)
returns void
language sql
set search_path = public
as $$
  update public.bookings b
     set llegaron = case when k.cupos > 0 then k.llegaron end,
         checkin_at = case when k.cupos > 0 then now() end
    from (select count(*) as cupos, count(*) filter (where c.llego) as llegaron
            from public.booking_checkins c
           where c.booking_id = p_booking_id) k
   where b.id = p_booking_id;
$$;

revoke all on function public.recalcular_llegadas(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. registrar_asistencia_persona
-- ---------------------------------------------------------------------
create or replace function public.registrar_asistencia_persona(p_booking_id uuid, p_orden int, p_llego boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
begin
  -- Las mismas compuertas de registrar_asistencia, en el mismo orden. Solo la agencia dueña de la salida; una reserva
  -- ajena, inexistente o nula responde igual. El `for update` pone en fila a quien marque otro cupo de la misma reserva.
  select bk.id, bk.estado, bk.pax, pd.fecha
    into b
    from public.bookings bk
    join public.plan_dates pd on pd.id = bk.plan_date_id
    join public.plans p on p.id = pd.plan_id
    join public.agencies a on a.id = p.agency_id and a.owner_user_id = auth.uid()
   where bk.id = p_booking_id
     for update of bk;
  if b.id is null then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  if b.estado not in ('confirmada', 'completada') then
    raise exception 'CHECKIN_NO_PERMITIDO';
  end if;
  -- `is null or`: un `not between` con null no es true y dejaría pasar un cupo nulo.
  if p_orden is null or p_orden not between 0 and b.pax - 1 then
    raise exception 'LLEGADAS_INVALIDAS';
  end if;
  if v_hoy not between b.fecha and b.fecha + 2 then
    raise exception 'CHECKIN_FUERA_DE_FECHA';
  end if;

  if p_llego is null then
    delete from public.booking_checkins where booking_id = b.id and orden = p_orden;
  else
    -- Repetir el mismo valor no mueve la hora en que esa persona quedó marcada.
    insert into public.booking_checkins as c (booking_id, orden, llego)
    values (b.id, p_orden, p_llego)
    on conflict (booking_id, orden) do update
      set llego = excluded.llego, checkin_at = excluded.checkin_at
      where c.llego is distinct from excluded.llego;
  end if;
  perform public.recalcular_llegadas(b.id);
end;
$$;

revoke all on function public.registrar_asistencia_persona(uuid, int, boolean) from public, anon, service_role;
grant execute on function public.registrar_asistencia_persona(uuid, int, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 4. registrar_asistencia: reescribe los cupos
-- ---------------------------------------------------------------------
-- Compuertas de 0031 sin cambios; solo cambia lo que guarda.
create or replace function public.registrar_asistencia(p_booking_id uuid, p_llegaron int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b record;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
begin
  -- Solo la agencia dueña de la salida; una reserva ajena, inexistente o nula responde igual.
  select bk.id, bk.estado, bk.pax, pd.fecha
    into b
    from public.bookings bk
    join public.plan_dates pd on pd.id = bk.plan_date_id
    join public.plans p on p.id = pd.plan_id
    join public.agencies a on a.id = p.agency_id and a.owner_user_id = auth.uid()
   where bk.id = p_booking_id
     for update of bk;
  if b.id is null then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  if b.estado not in ('confirmada', 'completada') then
    raise exception 'CHECKIN_NO_PERMITIDO';
  end if;
  if p_llegaron is not null and p_llegaron not between 0 and b.pax then
    raise exception 'LLEGADAS_INVALIDAS';
  end if;
  -- «Hoy» es el de Bogotá: desde el día de la salida y hasta 2 días después.
  if v_hoy not between b.fecha and b.fecha + 2 then
    raise exception 'CHECKIN_FUERA_DE_FECHA';
  end if;

  if p_llegaron is null then
    delete from public.booking_checkins where booking_id = b.id;
  else
    -- Los primeros p_llegaron cupos llegaron y los demás no. Quien ya estaba con ese valor conserva su hora.
    insert into public.booking_checkins as c (booking_id, orden, llego)
    select b.id, s.orden, s.orden < p_llegaron
      from generate_series(0, b.pax - 1) as s(orden)
    on conflict (booking_id, orden) do update
      set llego = excluded.llego, checkin_at = excluded.checkin_at
      where c.llego is distinct from excluded.llego;
  end if;
  perform public.recalcular_llegadas(b.id);
end;
$$;

revoke all on function public.registrar_asistencia(uuid, int) from public, anon, service_role;
grant execute on function public.registrar_asistencia(uuid, int) to authenticated;

-- ---------------------------------------------------------------------
-- 5. Lo ya registrado pasa a cupos
-- ---------------------------------------------------------------------
-- La misma regla de registrar_asistencia: los primeros `llegaron` cupos llegaron y los demás no, con la hora que tenía la
-- reserva. No toca `bookings`: el total ya coincide. Solo reservas que aún no tienen NINGÚN cupo: sin registros previos no
-- inserta nada y repetirla tampoco, ni completa una reserva ya marcada por persona (le cambiaría el total).
insert into public.booking_checkins (booking_id, orden, llego, checkin_at)
select b.id, s.orden, s.orden < b.llegaron, coalesce(b.checkin_at, now())
  from public.bookings b
 cross join lateral generate_series(0, b.pax - 1) as s(orden)
 where b.llegaron is not null
   and not exists (select 1 from public.booking_checkins c where c.booking_id = b.id)
on conflict (booking_id, orden) do nothing;

-- ---------------------------------------------------------------------
-- 6. lista_viajeros_salida: lo de cada persona y un cupo por persona pagada
-- ---------------------------------------------------------------------
-- Las 16 columnas de 0031, en su orden, y al final: `llego` y `llego_at` (lo registrado de ESA persona; null sin
-- registrar) y `registrado` (false = cupo pagado sin acompañante registrado: sin nombre ni ningún dato personal).
-- `nombre` nunca es null en una fila con `registrado = true`. Con datos_disponibles = false la reserva trae solo la
-- fila 0, con el nombre corto, el total (`llegaron`, `checkin_at`) y `llego` / `llego_at` en null.
drop function if exists public.lista_viajeros_salida(uuid);

create function public.lista_viajeros_salida(p_plan_date_id uuid)
returns table (booking_id uuid, codigo text, estado public.booking_status, pax int, llegaron smallint,
               checkin_at timestamptz, datos_disponibles boolean, orden int, rol text, nombre text,
               tipo_documento public.document_type, numero_documento text, fecha_nacimiento date, celular text,
               celular_emergencia text, correo text, llego boolean, llego_at timestamptz, registrado boolean)
language plpgsql stable security definer
set search_path = public
as $$
begin
  -- La salida tiene que ser de un plan de la agencia de quien llama; todo lo demás responde igual.
  perform 1
    from public.plan_dates pd
    join public.plans p on p.id = pd.plan_id
    join public.agencies a on a.id = p.agency_id and a.owner_user_id = auth.uid()
   where pd.id = p_plan_date_id;
  if not found then
    raise exception 'DATOS_NO_DISPONIBLES';
  end if;

  return query
  select r.booking_id, r.codigo, r.estado, r.pax, r.llegaron, r.checkin_at, r.datos_disponibles, r.orden, r.rol,
         r.nombre, r.tipo_documento, r.numero_documento, r.fecha_nacimiento, r.celular, r.celular_emergencia, r.correo,
         r.llego, r.llego_at, r.registrado
    from (
      -- Quien compra (cupo 0): con sus datos si la reserva los comparte; si no, solo el nombre corto.
      select b.id as booking_id, b.codigo, b.estado, b.pax, b.llegaron, b.checkin_at, b.created_at,
             public.comprador_con_datos(b.estado, pd.fecha) as datos_disponibles,
             0 as orden, 'comprador'::text as rol,
             case when public.comprador_con_datos(b.estado, pd.fecha) then coalesce(pr.nombre, public.nombre_corto_viajero(null))
                  else public.nombre_corto_viajero(pr.nombre) end as nombre,
             case when public.comprador_con_datos(b.estado, pd.fecha) then pr.tipo_documento end as tipo_documento,
             case when public.comprador_con_datos(b.estado, pd.fecha) then pr.numero_documento end as numero_documento,
             case when public.comprador_con_datos(b.estado, pd.fecha) then pr.fecha_nacimiento end as fecha_nacimiento,
             case when public.comprador_con_datos(b.estado, pd.fecha) then pr.telefono end as celular,
             case when public.comprador_con_datos(b.estado, pd.fecha) then pr.celular_emergencia end as celular_emergencia,
             case when public.comprador_con_datos(b.estado, pd.fecha) then u.email::text end as correo,
             case when public.comprador_con_datos(b.estado, pd.fecha) then k.llego end as llego,
             case when public.comprador_con_datos(b.estado, pd.fecha) then k.checkin_at end as llego_at,
             true as registrado
        from public.bookings b
        join public.plan_dates pd on pd.id = b.plan_date_id
        left join public.profiles pr on pr.id = b.viajero_id
        left join auth.users u on u.id = b.viajero_id
        left join public.booking_checkins k on k.booking_id = b.id and k.orden = 0
       where b.plan_date_id = p_plan_date_id and b.estado <> 'cancelada'
      union all
      -- Un cupo por cada acompañante pagado (1..pax-1), solo en reservas con datos: con el acompañante registrado en ese
      -- `orden`, o sin nadie (registrado = false) si la reserva no lo tiene.
      select b.id, b.codigo, b.estado, b.pax, b.llegaron, b.checkin_at, b.created_at, true,
             s.orden, 'acompanante'::text, c.nombre, c.tipo_documento, c.numero_documento, c.fecha_nacimiento,
             c.celular, c.celular_emergencia, null::text,
             k.llego, k.checkin_at, c.id is not null
        from public.bookings b
        join public.plan_dates pd on pd.id = b.plan_date_id
       cross join lateral generate_series(1, b.pax - 1) as s(orden)
        left join public.booking_companions c on c.booking_id = b.id and c.orden = s.orden
        left join public.booking_checkins k on k.booking_id = b.id and k.orden = s.orden
       where b.plan_date_id = p_plan_date_id and b.estado <> 'cancelada'
         and public.comprador_con_datos(b.estado, pd.fecha)
    ) r
   order by r.created_at, r.booking_id, r.orden;
end;
$$;

revoke all on function public.lista_viajeros_salida(uuid) from public, anon, service_role;
grant execute on function public.lista_viajeros_salida(uuid) to authenticated;
