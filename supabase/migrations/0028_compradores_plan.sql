-- =====================================================================
-- Diverso App — 0028: compradores de un plan para la página del plan del panel
--
-- La agencia no puede leer `profiles` (RLS: solo la fila propia), y la 0015 le dio solo el nombre corto de quienes
-- van («Laura V.»), «nunca teléfono, correo, documento». La política de privacidad v3 cambia eso para las reservas
-- pagadas: se comparte con la agencia que presta el servicio nombre, contacto, fecha de nacimiento y documento de los
-- viajeros de SUS propias salidas, solo para operar el viaje, el seguro y la lista de viajeros. La foto de perfil
-- no se comparte nunca. Esta migración reemplaza la regla de la 0015 únicamente para las reservas pagadas de las
-- salidas de la propia agencia; en todo lo demás sigue el nombre corto (minimización, Ley 1581).
--
-- Plazo: los datos completos se necesitan para operar el viaje, el seguro y la lista de viajeros, y esa necesidad
-- termina poco después del viaje. Por eso una reserva `confirmada` (el viaje aún no termina) tiene datos disponibles
-- siempre, y una `completada` solo hasta 30 días después de la fecha de la salida (fecha de Bogotá: exactamente
-- 30 días atrás aún cuenta, 31 no). Pasado el plazo la agencia sigue viendo la reserva con el nombre corto.
--
--   * comprador_con_datos(estado, fecha) — la regla anterior, en un solo lugar; interna, nadie la ejecuta directo.
--   * compradores_plan(uuid)  — todas las reservas del plan, en cualquier estado, solo con nombre corto; marca cuáles
--                               tienen datos completos disponibles. Comisión y saldo son los de `agency_sales`
--                               (una sola fuente de la fórmula).
--   * datos_comprador(uuid)   — datos completos de UNA reserva con datos disponibles, pedidos uno a uno; sin
--                               `foto_path`. Usa la misma regla, así que la lista y el detalle no pueden discrepar.
--
-- Ambas son `security definer` y la agencia es la de quien llama (`agencies.owner_user_id = auth.uid()`, la misma
-- regla de `is_agency_owner`). Cualquier otra persona recibe cero filas en la primera y `DATOS_NO_DISPONIBLES`
-- en la segunda, el mismo error para otra agencia, reserva inexistente, pendiente de pago o cancelada, para no
-- revelar si la reserva existe.
-- =====================================================================

-- ¿Se comparten los datos completos del comprador? `confirmada`: sí; `completada`: hasta 30 días después de la salida.
-- Interna: solo la invocan las dos funciones de abajo (corren con los permisos de su dueño).
create or replace function public.comprador_con_datos(p_estado public.booking_status, p_fecha date)
returns boolean
language sql stable
set search_path = public
as $$
  select p_estado = 'confirmada'
      or (p_estado = 'completada' and p_fecha >= (now() at time zone 'America/Bogota')::date - 30);
$$;

revoke all on function public.comprador_con_datos(public.booking_status, date)
  from public, anon, authenticated, service_role;

create or replace function public.compradores_plan(p_plan_id uuid)
returns table (booking_id uuid, codigo text, plan_date_id uuid, fecha date, nombre_corto text, pax int,
               monto_total numeric, comision numeric, saldo_agencia numeric, estado public.booking_status,
               metodo public.payment_method, created_at timestamptz, datos_disponibles boolean)
language sql stable security definer
set search_path = public
as $$
  select s.booking_id, s.codigo, b.plan_date_id, s.fecha, public.nombre_corto_viajero(pr.nombre), s.pax,
         s.monto_total, s.comision, s.saldo_agencia, s.booking_estado, s.metodo, s.created_at,
         public.comprador_con_datos(s.booking_estado, s.fecha)
    from public.agency_sales s
    join public.bookings b on b.id = s.booking_id
    join public.plan_dates pd on pd.id = b.plan_date_id
    join public.agencies a on a.id = s.agency_id and a.owner_user_id = auth.uid()
    left join public.profiles pr on pr.id = b.viajero_id
   where pd.plan_id = p_plan_id
   order by s.fecha desc, s.created_at desc, s.booking_id;
$$;

create or replace function public.datos_comprador(p_booking_id uuid)
returns table (booking_id uuid, nombre text, tipo_documento public.document_type, numero_documento text,
               fecha_nacimiento date, telefono text, correo text)
language plpgsql stable security definer
set search_path = public
as $$
begin
  return query
  select b.id, pr.nombre, pr.tipo_documento, pr.numero_documento, pr.fecha_nacimiento, pr.telefono, u.email::text
    from public.bookings b
    join public.plan_dates pd on pd.id = b.plan_date_id
    join public.plans p on p.id = pd.plan_id
    join public.agencies a on a.id = p.agency_id and a.owner_user_id = auth.uid()
    join public.profiles pr on pr.id = b.viajero_id
    left join auth.users u on u.id = b.viajero_id
   where b.id = p_booking_id
     and public.comprador_con_datos(b.estado, pd.fecha);
  if not found then
    raise exception 'DATOS_NO_DISPONIBLES';
  end if;
end;
$$;

revoke all on function public.compradores_plan(uuid) from public, anon, service_role;
grant execute on function public.compradores_plan(uuid) to authenticated;
revoke all on function public.datos_comprador(uuid) from public, anon, service_role;
grant execute on function public.datos_comprador(uuid) to authenticated;
