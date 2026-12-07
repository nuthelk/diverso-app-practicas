-- =====================================================================
-- Diverso App — 0031: lista de viajeros de una salida y check-in
-- =====================================================================
-- El seguro de viaje y el guía necesitan, el día de la salida, una sola lista con todos los viajeros de la salida: quien
-- compra y sus acompañantes, de todas las reservas. Hasta 0030 la agencia solo puede abrir «Ver datos» reserva por reserva
-- (`viajeros_reserva`) y no hay dónde anotar quién llegó. Esta migración da las dos cosas a la página de la salida del
-- panel (S2), con las mismas reglas de datos de 0028 y 0030 (S4).
--
--   1. bookings.llegaron / checkin_at: cuántas de las personas de la reserva llegaron y cuándo se anotó. `llegaron` null =
--      sin registrar; 0 = no se presentó; 1..pax = llegaron. Va en la reserva y no en una tabla aparte porque es un solo
--      número por reserva (no por persona) y se corrige sobreescribiéndolo. El check `llegaron between 0 and pax` rige
--      también para escrituras directas.
--   2. lista_viajeros_salida(plan_date): una fila por viajero de cada reserva NO cancelada de la salida, por reserva
--      (`created_at`) y luego `orden`. Misma regla que `compradores_plan` y `viajeros_reserva`: los datos completos
--      salen solo si `comprador_con_datos(estado, fecha)` (confirmada; completada hasta 30 días después de la salida).
--      Si no, la reserva trae UNA sola fila con el nombre corto de quien compró y todo dato personal en null, de modo
--      que la agencia ve cuánta gente falta por pagar sin conocer a quien aún no pagó (minimización, Ley 1581). Nunca la
--      foto. Solo la agencia dueña de la salida; fecha ajena, inexistente o nula dan el mismo `DATOS_NO_DISPONIBLES`
--      para no revelar si existe. No reemplaza a `viajeros_reserva` (un panel viejo lo sigue usando) ni a
--      `compradores_plan`.
--   3. registrar_asistencia(reserva, llegaron): la ÚNICA puerta de escritura del check-in (la agencia no puede actualizar
--      `bookings` directo: RLS solo deja leer). Se valida en la base porque la ventana depende de la fecha de la salida
--      y de «hoy» en Bogotá, que el cliente no puede dar por buena: se anota desde el día de la salida y hasta 2 días
--      después (para corregir o completar lo del día) y no antes, ni más tarde. Solo reservas pagadas (confirmada o
--      completada: un viaje se completa después de salir y la ventana sigue abierta). El orden de los errores es
--      el de la regla: propiedad (RESERVA_NO_EXISTE, igual para ajena, inexistente o nula), estado
--      (CHECKIN_NO_PERMITIDO), rango (LLEGADAS_INVALIDAS) y fecha (CHECKIN_FUERA_DE_FECHA). `null` borra el registro.
--
-- Ambas son `security definer` con `search_path` fijo y solo las ejecuta `authenticated`; la agencia es la de quien
-- llama (`agencies.owner_user_id = auth.uid()`, la misma regla de `is_agency_owner`).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Llegada de los viajeros
-- ---------------------------------------------------------------------
alter table public.bookings
  add column llegaron smallint,
  add column checkin_at timestamptz,
  add constraint bookings_llegaron_rango check (llegaron between 0 and pax);

comment on column public.bookings.llegaron is
  'Personas de la reserva que llegaron a la salida: null = sin registrar, 0 = no se presentó, 1..pax = llegaron.';
comment on column public.bookings.checkin_at is
  'Cuándo se anotó `llegaron`. Null cuando está sin registrar.';

-- ---------------------------------------------------------------------
-- 2. lista_viajeros_salida
-- ---------------------------------------------------------------------
-- orden 0 = quien compra (con el correo de auth.users); 1..n = los acompañantes (sin correo: no se pide). Con
-- datos_disponibles = false la reserva trae solo la fila 0, con el nombre corto y lo demás en null. Si quien compró
-- eliminó su cuenta (0022 deja viajero_id en null y 0030 borra a los acompañantes) la fila 0 queda con el nombre
-- «Viajero» de nombre_corto_viajero(null) y todo lo demás en null: `nombre` nunca es null.
create or replace function public.lista_viajeros_salida(p_plan_date_id uuid)
returns table (booking_id uuid, codigo text, estado public.booking_status, pax int, llegaron smallint,
               checkin_at timestamptz, datos_disponibles boolean, orden int, rol text, nombre text,
               tipo_documento public.document_type, numero_documento text, fecha_nacimiento date, celular text,
               celular_emergencia text, correo text)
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
         r.nombre, r.tipo_documento, r.numero_documento, r.fecha_nacimiento, r.celular, r.celular_emergencia, r.correo
    from (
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
             case when public.comprador_con_datos(b.estado, pd.fecha) then u.email::text end as correo
        from public.bookings b
        join public.plan_dates pd on pd.id = b.plan_date_id
        left join public.profiles pr on pr.id = b.viajero_id
        left join auth.users u on u.id = b.viajero_id
       where b.plan_date_id = p_plan_date_id and b.estado <> 'cancelada'
      union all
      select b.id, b.codigo, b.estado, b.pax, b.llegaron, b.checkin_at, b.created_at, true,
             c.orden::int, 'acompanante'::text, c.nombre, c.tipo_documento, c.numero_documento, c.fecha_nacimiento,
             c.celular, c.celular_emergencia, null::text
        from public.bookings b
        join public.plan_dates pd on pd.id = b.plan_date_id
        join public.booking_companions c on c.booking_id = b.id
       where b.plan_date_id = p_plan_date_id and b.estado <> 'cancelada'
         and public.comprador_con_datos(b.estado, pd.fecha)
    ) r
   order by r.created_at, r.booking_id, r.orden;
end;
$$;

revoke all on function public.lista_viajeros_salida(uuid) from public, anon, service_role;
grant execute on function public.lista_viajeros_salida(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 3. registrar_asistencia
-- ---------------------------------------------------------------------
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

  update public.bookings
     set llegaron = p_llegaron,
         checkin_at = case when p_llegaron is null then null else now() end
   where id = b.id;
end;
$$;

revoke all on function public.registrar_asistencia(uuid, int) from public, anon, service_role;
grant execute on function public.registrar_asistencia(uuid, int) to authenticated;
