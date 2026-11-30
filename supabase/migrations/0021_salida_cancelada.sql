-- =====================================================================
-- Diverso App — 0021: la agencia cancela una salida
-- («si el plan no sale, te devolvemos tu dinero»)
-- =====================================================================
-- Hasta 0020 una salida (`plan_dates`) no tenía estado: una salida vendida que no iba a salir no tenía camino
-- (borrarla lo impide `plan_dates_proteger_fecha` con reservas vivas, y la FK de `bookings` con canceladas).
--
--   1. plan_dates: cancelada_at, cancelada_por, motivo_cancelacion (check: cancelación completa, motivo de 10 a
--      300 caracteres). bookings: cancelacion_origen y motivo_cancelacion, para que el viajero conserve el motivo
--      aunque la agencia despublique el plan o se le venza el RNT (como la política congelada de 0005).
--      En esta entrega solo cancelar_salida escribe cancelacion_origen ('salida_cancelada'); null = anterior a
--      0021, o cancelada por el viajero o vencida. El check ya admite 'viajero' y 'vencimiento'.
--   2. Guardia plan_dates_proteger_cancelacion (before insert or update), SECURITY INVOKER a propósito: en una
--      escritura directa por PostgREST ve current_user = 'authenticated' (la política plan_dates_write_agency de
--      0001 deja a la agencia escribir cualquier columna de sus fechas); dentro de las funciones security definer
--      ve al dueño (postgres) y no estorba. Con authenticated (o anon):
--        * no se ponen, cambian ni quitan las columnas de cancelación (NO_AUTORIZADO);
--        * una fecha ya cancelada no se modifica más (FECHA_CANCELADA).
--   3. cancelar_salida(fecha, actor, motivo) — solo service_role (la llama la Edge Function salidas-cancelar tras
--      validar el JWT, igual que cancelar_reserva). Autoriza al admin o a la dueña de la agencia del plan (aunque
--      la agencia ya no esté habilitada). Cancela todas las reservas vivas: las pagadas con un reembolso del
--      100 % de lo cobrado de origen 'cancelacion' (el motor de liquidaciones de 0005 ya revierte el anticipo de
--      esos reembolsos: OK-4 A), las pendientes sin cobro (un pago que llegue tarde ya se devuelve completo con
--      aplicar_resultado_pago: 'pago_tardio'). Devuelve los cupos con tope. Idempotente; la fecha no se reactiva.
--   4. vista_previa_cancelar_salida(fecha) — la dueña o el admin (authenticated): lo que el diálogo del panel
--      muestra antes de confirmar. Nombre corto (0016), nunca teléfono, correo, documento ni id de usuario.
--   5. create_booking (cuerpo de 0012) rechaza una fecha cancelada con FECHA_CANCELADA.
--
-- Lectura del catálogo: la política plan_dates_select_visible NO cambia. El viajero con una reserva en una fecha
-- cancelada tiene que seguir viéndola; el catálogo y «Elige la fecha» filtran `cancelada_at is null` en la
-- consulta y en el modelo (T5), y create_booking es la barrera del servidor.
-- Orden de bloqueo de cancelar_salida: reservas (por id) → fecha, el mismo de cancelar_reserva,
-- aplicar_resultado_pago y expire_stale_bookings (sin deadlocks entre ellas).
-- Segura sobre una BD con 0001–0020 (columnas nuevas nulas; no toca datos).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Columnas
-- ---------------------------------------------------------------------
alter table public.plan_dates
  add column cancelada_at       timestamptz,
  add column cancelada_por      uuid references public.profiles(id) on delete set null,
  add column motivo_cancelacion text,
  -- Cancelada ⇔ con motivo, y el motivo (recortado) de 10 a 300 caracteres. cancelada_por puede quedar null si
  -- después se elimina el perfil de quien canceló.
  add constraint plan_dates_cancelacion_completa check (
    (cancelada_at is null) = (motivo_cancelacion is null)
    and char_length(btrim(motivo_cancelacion)) between 10 and 300
  );

comment on column public.plan_dates.cancelada_at is
  'Cuándo la agencia (o el admin) canceló la salida con cancelar_salida. Null = salida vigente. No se reactiva.';
comment on column public.plan_dates.motivo_cancelacion is
  'Motivo de la cancelación de la salida (10 a 300 caracteres). Lo ven los viajeros.';

alter table public.bookings
  add column cancelacion_origen text
    constraint bookings_cancelacion_origen_check
    check (cancelacion_origen in ('viajero', 'vencimiento', 'salida_cancelada')),
  add column motivo_cancelacion text;

comment on column public.bookings.cancelacion_origen is
  'Quién canceló: salida_cancelada (la agencia canceló la salida, 0021). Null = anterior a 0021, o cancelada por el viajero o vencida.';
comment on column public.bookings.motivo_cancelacion is
  'Motivo congelado de la salida cancelada, para que el viajero lo vea aunque la fecha o el plan dejen de ser visibles.';

-- ---------------------------------------------------------------------
-- 2. Guardia de las columnas de cancelación (security invoker a propósito)
-- ---------------------------------------------------------------------
create or replace function public.plan_dates_proteger_cancelacion()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Solo las escrituras directas de la API. Las funciones security definer (cancelar_salida, create_booking,
  -- cancelar_reserva…) corren como su dueño y no pasan por aquí.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.cancelada_at is not null or new.cancelada_por is not null or new.motivo_cancelacion is not null then
      raise exception 'NO_AUTORIZADO';
    end if;
    return new;
  end if;

  if (new.cancelada_at, new.cancelada_por, new.motivo_cancelacion)
     is distinct from (old.cancelada_at, old.cancelada_por, old.motivo_cancelacion) then
    raise exception 'NO_AUTORIZADO';
  end if;
  if old.cancelada_at is not null then
    raise exception 'FECHA_CANCELADA';
  end if;
  return new;
end;
$$;

create trigger plan_dates_cancelacion_protegida
  before insert or update
  on public.plan_dates
  for each row execute function public.plan_dates_proteger_cancelacion();

-- ---------------------------------------------------------------------
-- 3. cancelar_salida (solo service_role)
-- ---------------------------------------------------------------------
-- Devuelve { plan_date_id, ya_cancelada, motivo, reservas, personas, total_reembolso,
--            reembolsos: [{ refund_id, booking_codigo, monto, estado }] }
-- calculado sobre TODAS las reservas que canceló la salida (también en un reintento): la Edge Function procesa
-- los de estado 'pendiente' con procesarReembolso y cuenta los demás.
create or replace function public.cancelar_salida(p_plan_date_id uuid, p_actor_id uuid, p_motivo text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agency_id uuid;
  v_pd public.plan_dates;
  v_salida timestamptz;
  v_motivo text := btrim(p_motivo);
  v_ya boolean := false;
  b public.bookings;
  v_pago public.payments;
  v_simulado boolean;
  v_pax int := 0;
  v_reservas int;
  v_personas int;
  v_total numeric;
  v_reembolsos json;
begin
  select pl.agency_id into v_agency_id
    from public.plan_dates pd
    join public.plans pl on pl.id = pd.plan_id
   where pd.id = p_plan_date_id;
  if not found then
    raise exception 'FECHA_NO_EXISTE';
  end if;
  -- La llama service_role: no hay auth.uid(). El actor es el usuario del JWT que validó la Edge Function.
  if p_actor_id is null
     or not (exists (select 1 from public.profiles where id = p_actor_id and rol = 'admin')
             or exists (select 1 from public.agencies where id = v_agency_id and owner_user_id = p_actor_id)) then
    raise exception 'NO_AUTORIZADO';
  end if;

  -- Bloqueo en el orden de las demás funciones: reservas vivas (por id) → fecha.
  perform 1 from public.bookings
    where plan_date_id = p_plan_date_id and estado in ('pendiente_pago', 'confirmada')
    order by id
    for update;
  select * into v_pd from public.plan_dates where id = p_plan_date_id for update;
  if v_pd.id is null then
    raise exception 'FECHA_NO_EXISTE';
  end if;

  if v_pd.cancelada_at is not null then
    -- Reintento: no cambia nada (el motivo nuevo se ignora; tampoco importa si la salida ya pasó) y devuelve los
    -- reembolsos para que la Edge Function reanude los pendientes.
    v_ya := true;
  else
    if v_motivo is null or char_length(v_motivo) not between 10 and 300 then
      raise exception 'MOTIVO_INVALIDO';
    end if;
    select (v_pd.fecha + pl.hora_salida) at time zone 'America/Bogota' into v_salida
      from public.plans pl where pl.id = v_pd.plan_id;
    if v_salida <= now()
       or exists (select 1 from public.bookings
                   where plan_date_id = v_pd.id and estado in ('pendiente_pago', 'confirmada')
                     and salida_at <= now()) then
      raise exception 'FECHA_YA_SALIO';
    end if;

    -- Con la fecha bloqueada se vuelven a leer las reservas vivas: una creada entre medio también entra. Desde
    -- aquí create_booking espera la fila de la fecha y, al seguir, la ve cancelada (FECHA_CANCELADA).
    for b in select * from public.bookings
              where plan_date_id = v_pd.id and estado in ('pendiente_pago', 'confirmada')
              order by id
              for update
    loop
      select * into v_pago from public.payments
       where booking_id = b.id and estado = 'aprobado'
       order by created_at limit 1;
      if v_pago.id is not null and v_pago.monto > 0 then
        -- Mismo registro que cancelar_reserva con un 100 %: origen 'cancelacion', referencia RF-<código>.
        v_simulado := not (v_pago.provider = 'wompi' and not v_pago.simulated);
        insert into public.refunds (booking_id, payment_id, referencia, wompi_transaction_id, monto, porcentaje,
                                    estado, origen, simulado, motivo)
        values (b.id, v_pago.id, 'RF-' || b.codigo, v_pago.provider_transaction_id, v_pago.monto, 100,
                case when v_simulado then 'aprobado' else 'pendiente' end, 'cancelacion', v_simulado,
                'La agencia canceló la salida: reembolso del 100 %');
        -- Pago heredado del modo simulado: no hay pasarela a la que pedir nada.
        if v_simulado then
          update public.payments set estado = 'reembolsado' where id = v_pago.id;
        end if;
      end if;

      update public.bookings
         set estado = 'cancelada', cancelled_at = now(),
             cancelacion_origen = 'salida_cancelada', motivo_cancelacion = v_motivo
       where id = b.id;
      update public.payment_attempts set estado = 'expirado', updated_at = now()
       where booking_id = b.id and estado = 'pendiente';
      v_pax := v_pax + b.pax;
    end loop;

    update public.plan_dates
       set cancelada_at = now(), cancelada_por = p_actor_id, motivo_cancelacion = v_motivo,
           cupo_disponible = least(cupo_total, cupo_disponible + v_pax)
     where id = v_pd.id;
  end if;

  select count(*)::int, coalesce(sum(pax), 0)::int into v_reservas, v_personas
    from public.bookings
   where plan_date_id = v_pd.id and cancelacion_origen = 'salida_cancelada';
  select coalesce(sum(r.monto), 0),
         coalesce(json_agg(json_build_object('refund_id', r.id, 'booking_codigo', bk.codigo,
                                             'monto', r.monto, 'estado', r.estado)
                           order by bk.codigo), '[]'::json)
    into v_total, v_reembolsos
    from public.refunds r
    join public.bookings bk on bk.id = r.booking_id
   where bk.plan_date_id = v_pd.id and bk.cancelacion_origen = 'salida_cancelada' and r.origen = 'cancelacion';

  return json_build_object(
    'plan_date_id', v_pd.id,
    'ya_cancelada', v_ya,
    'motivo', (select motivo_cancelacion from public.plan_dates where id = v_pd.id),
    'reservas', v_reservas,
    'personas', v_personas,
    'total_reembolso', v_total,
    'reembolsos', v_reembolsos
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 4. vista_previa_cancelar_salida (la dueña o el admin, solo lectura)
-- ---------------------------------------------------------------------
-- Devuelve { plan_date_id, fecha, hora_salida, ya_partio, cancelada, cancelada_at, motivo,
--            viajeros: [{ codigo, nombre_corto, pax, estado, monto_pagado, reembolso_estado }],
--            personas, total_reembolso, anticipo_entregado }.
-- Antes de cancelar lista las reservas vivas; después, las que canceló la salida (reembolso_estado alimenta
-- «Reintentar reembolsos» del panel). anticipo_entregado = Σ monto_neto de los ítems 'anticipo' de esas reservas en
-- liquidaciones no anuladas: lo que la siguiente semanal descontará con un 'ajuste'.
create or replace function public.vista_previa_cancelar_salida(p_plan_date_id uuid)
returns json
language plpgsql stable security definer
set search_path = public
as $$
declare
  v record;
  v_ya_partio boolean;
  v_resultado json;
begin
  select pd.id, pd.fecha, pd.cancelada_at, pd.motivo_cancelacion, pl.hora_salida, pl.agency_id,
         (pd.fecha + pl.hora_salida) at time zone 'America/Bogota' as salida
    into v
    from public.plan_dates pd
    join public.plans pl on pl.id = pd.plan_id
   where pd.id = p_plan_date_id;
  if not found then
    raise exception 'FECHA_NO_EXISTE';
  end if;
  if not (public.is_agency_owner(v.agency_id) or public.is_admin()) then
    raise exception 'NO_AUTORIZADO';
  end if;

  -- Misma regla que cancelar_salida (FECHA_YA_SALIO).
  v_ya_partio := v.salida <= now()
                 or exists (select 1 from public.bookings
                             where plan_date_id = v.id and estado in ('pendiente_pago', 'confirmada')
                               and salida_at <= now());

  with afectadas as (
    select b.id, b.codigo, b.pax, b.estado, b.created_at, pr.nombre,
           coalesce(pay.monto, 0) as monto_pagado, r.estado as reembolso_estado
      from public.bookings b
      left join public.profiles pr on pr.id = b.viajero_id
      left join lateral (select p.monto from public.payments p
                          where p.booking_id = b.id and p.estado in ('aprobado', 'reembolsado')
                          order by p.created_at limit 1) pay on true
      left join public.refunds r on r.booking_id = b.id and r.origen = 'cancelacion'
     where b.plan_date_id = v.id
       and (b.estado in ('pendiente_pago', 'confirmada') or b.cancelacion_origen = 'salida_cancelada')
  )
  select json_build_object(
           'plan_date_id', v.id,
           'fecha', v.fecha,
           'hora_salida', v.hora_salida,
           'ya_partio', v_ya_partio,
           'cancelada', v.cancelada_at is not null,
           'cancelada_at', v.cancelada_at,
           'motivo', v.motivo_cancelacion,
           'viajeros', coalesce((select json_agg(json_build_object(
                                          'codigo', a.codigo,
                                          'nombre_corto', public.nombre_corto_viajero(a.nombre),
                                          'pax', a.pax,
                                          'estado', a.estado,
                                          'monto_pagado', a.monto_pagado,
                                          'reembolso_estado', a.reembolso_estado)
                                        order by a.created_at, a.id)
                                   from afectadas a), '[]'::json),
           'personas', (select coalesce(sum(a.pax), 0)::int from afectadas a),
           'total_reembolso', (select coalesce(sum(a.monto_pagado), 0) from afectadas a),
           'anticipo_entregado', (select coalesce(sum(i.monto_neto), 0)
                                    from public.liquidacion_items i
                                    join public.liquidaciones l on l.id = i.liquidacion_id and l.estado <> 'anulada'
                                   where i.tipo = 'anticipo' and i.booking_id in (select a.id from afectadas a)))
    into v_resultado;
  return v_resultado;
end;
$$;

-- ---------------------------------------------------------------------
-- 5. create_booking: cuerpo de 0012 + la fecha no puede estar cancelada
-- ---------------------------------------------------------------------
create or replace function public.create_booking(p_plan_date_id uuid, p_pax int)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_viajero uuid := auth.uid();
  v_fecha date;
  v_cupo int;
  v_plan record;
  v_booking_id uuid;
  v_codigo text;
  v_pendiente uuid;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
begin
  if v_viajero is null then
    raise exception 'NO_AUTENTICADO';
  end if;
  if p_pax is null or p_pax < 1 or p_pax > 20 then
    raise exception 'PAX_INVALIDO';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('diverso.reserva:' || v_viajero::text || ':' || coalesce(p_plan_date_id::text, ''), 0));
  select b.id into v_pendiente
    from public.bookings b
   where b.viajero_id = v_viajero
     and b.plan_date_id = p_plan_date_id
     and b.estado = 'pendiente_pago'
     and b.created_at + interval '30 minutes' > now()
   order by b.created_at desc
   limit 1;
  if v_pendiente is not null then
    raise exception 'RESERVA_PENDIENTE_EXISTENTE' using detail = v_pendiente::text;
  end if;

  -- Decremento atómico condicional: la fila solo se actualiza si hay cupo, la fecha no está cancelada, el plan es
  -- vendible y la salida (fecha + hora_salida, Bogotá) aún no ocurrió; dos reservas simultáneas no pueden
  -- sobrevender. Si cancelar_salida tiene la fila bloqueada, este update espera y, al seguir, la ve cancelada.
  update public.plan_dates pd
     set cupo_disponible = pd.cupo_disponible - p_pax
   where pd.id = p_plan_date_id
     and pd.cupo_disponible >= p_pax
     and pd.fecha >= v_hoy
     and pd.cancelada_at is null
     and exists (select 1 from public.plans p
                  where p.id = pd.plan_id
                    and p.estado = 'publicado'
                    and public.agencia_habilitada(p.agency_id)
                    and ((pd.fecha + p.hora_salida) at time zone 'America/Bogota') > now())
  returning pd.fecha, pd.cupo_disponible into v_fecha, v_cupo;

  if not found then
    select pd.fecha, pd.cancelada_at, p.id, p.estado, p.agency_id,
           ((pd.fecha + p.hora_salida) at time zone 'America/Bogota') as salida
      into v_plan
      from public.plan_dates pd
      join public.plans p on p.id = pd.plan_id
     where pd.id = p_plan_date_id;
    if v_plan.id is null then
      raise exception 'FECHA_NO_EXISTE';
    elsif v_plan.estado <> 'publicado' then
      raise exception 'PLAN_NO_PUBLICADO';
    elsif not public.agencia_habilitada(v_plan.agency_id) then
      raise exception 'AGENCIA_NO_HABILITADA';
    elsif v_plan.cancelada_at is not null then
      raise exception 'FECHA_CANCELADA';
    elsif v_plan.fecha < v_hoy then
      raise exception 'FECHA_PASADA';
    elsif v_plan.salida <= now() then
      raise exception 'FECHA_YA_SALIO';
    else
      raise exception 'SIN_CUPO';
    end if;
  end if;

  select p.id, p.titulo, p.precio_cop into v_plan
    from public.plan_dates pd
    join public.plans p on p.id = pd.plan_id
   where pd.id = p_plan_date_id;

  v_codigo := 'DIV-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));

  -- La política y la salida del plan se congelan en la reserva (disparador bookings_politica_congelada).
  insert into public.bookings (codigo, plan_date_id, viajero_id, pax, monto_total, estado)
  values (v_codigo, p_plan_date_id, v_viajero, p_pax, v_plan.precio_cop * p_pax, 'pendiente_pago')
  returning id into v_booking_id;

  return json_build_object(
    'booking_id', v_booking_id,
    'codigo', v_codigo,
    'monto_total', v_plan.precio_cop * p_pax,
    'plan_titulo', v_plan.titulo,
    'fecha', v_fecha,
    'cupos_restantes', v_cupo
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Permisos (explícitos: en la nube no hay exposición automática)
-- ---------------------------------------------------------------------
-- Supabase concede EXECUTE a anon/authenticated por defecto en public: se revoca explícitamente además de PUBLIC.
-- Los disparadores no necesitan EXECUTE para dispararse.
revoke all on function public.plan_dates_proteger_cancelacion() from public, anon, authenticated;

revoke all on function public.cancelar_salida(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.cancelar_salida(uuid, uuid, text) to service_role;

-- Como quienes_van (0015): sin sesión (service_role) no hay dueña ni admin que autorizar.
revoke all on function public.vista_previa_cancelar_salida(uuid) from public, anon, service_role;
grant execute on function public.vista_previa_cancelar_salida(uuid) to authenticated;

-- Los de 0012 (create or replace los conserva; se repiten por si acaso).
revoke all on function public.create_booking(uuid, int) from public, anon;
grant execute on function public.create_booking(uuid, int) to authenticated, service_role;
