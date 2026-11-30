-- =====================================================================
-- Diverso App — 0022: la cuenta del viajero se puede eliminar
-- (Ley 1581 y tiendas; OK-5 A y reseñas i)
-- =====================================================================
-- Hasta 0021 no se podía borrar a ningún viajero con historial: bookings.viajero_id y reviews.viajero_id
-- referenciaban profiles(id) sin `on delete`, así que la cascada auth.users → profiles chocaba con la FK aunque la
-- única reserva estuviera cancelada. Borrar reservas no es opción: son registros contables.
--
--   1. bookings.viajero_id y reviews.viajero_id aceptan null, con FK `on delete set null`. Borrar el usuario de Auth
--      (API admin, DELETE /auth/v1/admin/users/<uid>) anonimiza reservas y reseñas en la MISMA transacción de GoTrue
--      (cascada auth.users → profiles → set null), sin un paso intermedio que pueda quedar a medias. Pagos,
--      intentos, reembolsos e ítems de liquidación cuelgan de la reserva y no cambian. consents ya cae en cascada.
--      La reseña sigue publicada y cuenta en el promedio; quienes_van, resenas_recientes_agencia, resenas_agencia y
--      vista_previa_cancelar_salida ya hacen `left join profiles` + nombre_corto_viajero(null) = 'Viajero': no
--      cambian.
--   2. cancelar_reserva (cuerpo de 0008), crear_intento_pago (cuerpo de 0013) y vista_previa_cancelacion (cuerpo de
--      0008): con `<>` una reserva sin viajero pasaba como «del dueño» (null <> x es null, no true). Ahora una
--      reserva sin viajero, o un viajero nulo, siempre da NO_ES_DUENO. Las políticas RLS (`viajero_id =
--      auth.uid()`) ya eran seguras: null nunca es igual.
--   3. bloqueos_eliminacion_cuenta(p_user_id) — service_role (Edge Function cuenta-eliminar) o la propia sesión
--      (la app, sin argumentos): { eliminable, rol, reservas_activas: [codigo], reembolsos_en_curso: [codigo] }.
--      No es eliminable con rol distinto de 'viajero' (agencias y admin: fuera de alcance, van por el correo de
--      datos), una confirmada que no ha salido, una pendiente de pago vigente (30 min) o un reembolso pendiente.
--   4. Guardia profiles_proteger_eliminacion (before delete en profiles): con una reserva activa o un reembolso en
--      curso, el borrado falla (CUENTA_CON_RESERVAS_ACTIVAS / CUENTA_CON_REEMBOLSOS_EN_CURSO), también desde el
--      dashboard, con service_role o en cascada desde auth.users (entonces GoTrue revierte todo y responde 500
--      «Database error deleting user»). No mira el rol: el borrado manual de una agencia por el admin sigue como
--      antes (owner_user_id queda null); la app no lo ofrece porque eliminable = false.
--
-- Segura sobre una BD con 0001–0021: no toca datos (solo relaja dos NOT NULL y recrea dos FK con los mismos
-- nombres). Orden de despliegue: 0022 antes que cuenta-eliminar y que la app con «Eliminar cuenta» (R7).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Reservas y reseñas sobreviven anónimas al perfil
-- ---------------------------------------------------------------------
alter table public.bookings alter column viajero_id drop not null;
alter table public.bookings
  drop constraint bookings_viajero_id_fkey,
  add constraint bookings_viajero_id_fkey
    foreign key (viajero_id) references public.profiles(id) on delete set null;

alter table public.reviews alter column viajero_id drop not null;
alter table public.reviews
  drop constraint reviews_viajero_id_fkey,
  add constraint reviews_viajero_id_fkey
    foreign key (viajero_id) references public.profiles(id) on delete set null;
-- La acción `set null` busca las reseñas por viajero_id (bookings ya tiene bookings_viajero_idx desde 0001).
create index if not exists reviews_viajero_idx on public.reviews(viajero_id);

comment on column public.bookings.viajero_id is
  'Quién reservó. Null = la persona eliminó su cuenta (0022): la reserva se conserva anónima por deber contable.';
comment on column public.reviews.viajero_id is
  'Autor de la reseña. Null = eliminó su cuenta (0022): la reseña sigue publicada y se firma «Viajero».';

-- ---------------------------------------------------------------------
-- 2. Comprobaciones de dueño que no dejan pasar a un viajero nulo
-- ---------------------------------------------------------------------
-- Cuerpo de 0008; solo cambia la comprobación de dueño.
create or replace function public.vista_previa_cancelacion(p_booking_id uuid)
returns json
language plpgsql stable security definer
set search_path = public
as $$
declare
  b public.bookings;
  r record;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  -- Sin sesión (o sobre una reserva anónima, 0022) nadie es el dueño.
  if auth.uid() is null or b.viajero_id is distinct from auth.uid() then
    raise exception 'NO_ES_DUENO';
  end if;
  -- Una reserva viva cuyo viaje ya salió no se cancela: no hay nada que previsualizar.
  if b.estado in ('pendiente_pago', 'confirmada') and b.salida_at <= now() then
    raise exception 'RESERVA_YA_SALIO';
  end if;
  select * into r from public.reembolso_por_politica(p_booking_id);
  return json_build_object(
    'booking_id', p_booking_id,
    'horas_antes', r.horas_antes,
    'aplica', r.aplica,
    'porcentaje', r.porcentaje,
    'monto', r.monto,
    'motivo', r.motivo
  );
end;
$$;

-- Cuerpo de 0008; solo cambia la comprobación de dueño.
create or replace function public.cancelar_reserva(p_booking_id uuid, p_viajero_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  d record;
  v_pago public.payments;
  v_refund public.refunds;
  v_ya boolean := false;
  v_horas numeric;
  v_motivo text;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  -- `<>` dejaba pasar una reserva anónima (0022) o un p_viajero_id nulo: null <> x es null, no true.
  if p_viajero_id is null or b.viajero_id is distinct from p_viajero_id then
    raise exception 'NO_ES_DUENO';
  end if;

  if b.estado = 'cancelada' then
    -- Reintento tras una cancelación ya hecha: solo si dejó un reembolso (para poder reanudarlo).
    select * into v_refund from public.refunds where booking_id = b.id and origen = 'cancelacion';
    if v_refund.id is null then
      raise exception 'ESTADO_INVALIDO';
    end if;
    v_ya := true;
    v_motivo := v_refund.motivo;
  elsif b.estado not in ('pendiente_pago', 'confirmada') then
    raise exception 'ESTADO_INVALIDO';
  else
    -- Cancelar solo tiene sentido antes de la salida (después se perdería la plaza y el cupo ya no sirve).
    if b.salida_at <= now() then
      raise exception 'RESERVA_YA_SALIO';
    end if;
    -- La decisión se toma ANTES de cambiar el estado (depende de b.estado y del pago).
    select * into d from public.reembolso_por_politica(b.id);
    v_horas := d.horas_antes;
    v_motivo := d.motivo;

    update public.bookings set estado = 'cancelada', cancelled_at = now() where id = b.id;
    -- Liberar cupos (con tope para nunca exceder cupo_total)
    update public.plan_dates
       set cupo_disponible = least(cupo_total, cupo_disponible + b.pax)
     where id = b.plan_date_id;
    update public.payment_attempts set estado = 'expirado', updated_at = now()
     where booking_id = b.id and estado = 'pendiente';

    if d.aplica then
      select * into v_pago from public.payments
       where booking_id = b.id and estado = 'aprobado' order by created_at limit 1;
      insert into public.refunds (booking_id, payment_id, referencia, wompi_transaction_id, monto, porcentaje,
                                  estado, origen, simulado, motivo)
      values (b.id, v_pago.id, 'RF-' || b.codigo, v_pago.provider_transaction_id, d.monto, d.porcentaje,
              case when v_pago.provider = 'wompi' and not v_pago.simulated then 'pendiente' else 'aprobado' end,
              'cancelacion', not (v_pago.provider = 'wompi' and not v_pago.simulated), d.motivo)
      returning * into v_refund;
      -- Pago heredado del modo simulado: no hay pasarela a la que pedir nada.
      if v_refund.simulado then
        update public.payments set estado = 'reembolsado' where id = v_pago.id;
      end if;
    end if;
  end if;

  return json_build_object(
    'booking_id', b.id,
    'estado', 'cancelada',
    'ya_cancelada', v_ya,
    'horas_antes', v_horas,
    'reembolso', json_build_object(
      'aplica', v_refund.id is not null,
      'porcentaje', coalesce(v_refund.porcentaje, 0),
      'monto', coalesce(v_refund.monto, 0),
      'estado', coalesce(v_refund.estado, 'no_aplica'),
      'motivo', v_motivo,
      'refund_id', v_refund.id,
      'wompi_refund_id', v_refund.wompi_refund_id,
      'wompi_transaction_id', v_refund.wompi_transaction_id,
      'simulado', coalesce(v_refund.simulado, false)
    )
  );
end;
$$;

-- Cuerpo de 0013; solo cambia la comprobación de dueño.
create or replace function public.crear_intento_pago(p_booking_id uuid, p_viajero_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  v_expira timestamptz;
  v_n int;
  v_ref text;
  v_cents bigint;
  v_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if b.id is null then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  -- `<>` dejaba pasar una reserva anónima (0022) o un p_viajero_id nulo: null <> x es null, no true.
  if p_viajero_id is null or b.viajero_id is distinct from p_viajero_id then
    raise exception 'NO_ES_DUENO';
  end if;
  if b.estado <> 'pendiente_pago' then
    raise exception 'ESTADO_INVALIDO';
  end if;
  if b.created_at + interval '30 minutes' <= now() then
    raise exception 'RESERVA_VENCIDA';
  end if;
  -- Un viaje que ya salió no se paga (tampoco se podría cancelar: 0008).
  if b.salida_at <= now() then
    raise exception 'RESERVA_YA_SALIO';
  end if;

  -- El checkout firmado (pagos-iniciar) vence con la retención o en la salida, lo que ocurra primero:
  -- una reserva hecha minutos antes de partir no se puede pagar después de que el viaje salió.
  v_expira := least(b.created_at + interval '30 minutes', b.salida_at);

  select count(*) + 1 into v_n from public.payment_attempts where booking_id = b.id;
  v_ref := b.codigo || '-' || v_n;
  v_cents := round(b.monto_total * 100)::bigint;

  insert into public.payment_attempts (booking_id, referencia, amount_in_cents, expira_at)
  values (b.id, v_ref, v_cents, v_expira)
  returning id into v_id;

  return json_build_object(
    'attempt_id', v_id,
    'booking_codigo', b.codigo,
    'referencia', v_ref,
    'amount_in_cents', v_cents,
    'moneda', 'COP',
    'expira_at', v_expira
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Bloqueos: una sola definición para la función pública y la guardia
-- ---------------------------------------------------------------------
-- Interna (sin EXECUTE para la API): la usan bloqueos_eliminacion_cuenta y profiles_proteger_eliminacion, que son
-- security definer. Reglas de OK-5 (A):
--   * reservas_activas: confirmadas que no han salido (salida_at > now()) y pendientes de pago cuya retención de
--     30 minutos sigue vigente (la misma de crear_intento_pago: a los 30 minutos justos ya venció);
--   * reembolsos_en_curso: reservas con algún reembolso 'pendiente' (cualquier origen). Uno 'rechazado' no está en
--     curso: lo resuelve una persona (R3).
create or replace function public.bloqueos_cuenta_interno(p_user_id uuid,
                                                          out reservas_activas text[],
                                                          out reembolsos_en_curso text[])
language sql
stable
set search_path = public
as $$
  select
    coalesce((select array_agg(b.codigo order by b.salida_at, b.created_at, b.codigo)
                from public.bookings b
               where b.viajero_id = p_user_id
                 and ((b.estado = 'confirmada' and b.salida_at > now())
                      or (b.estado = 'pendiente_pago' and b.created_at + interval '30 minutes' > now()))),
             '{}'::text[]),
    coalesce((select array_agg(b.codigo order by b.created_at, b.codigo)
                from public.bookings b
               where b.viajero_id = p_user_id
                 and exists (select 1 from public.refunds r where r.booking_id = b.id and r.estado = 'pendiente')),
             '{}'::text[]);
$$;

-- ---------------------------------------------------------------------
-- 4. bloqueos_eliminacion_cuenta (service_role o la propia sesión)
-- ---------------------------------------------------------------------
-- Devuelve { eliminable, rol, reservas_activas: [codigo], reembolsos_en_curso: [codigo] }.
--   * Con sesión (la app, authenticated): evalúa auth.uid(); p_user_id se omite o es el propio id (si no,
--     NO_AUTORIZADO).
--   * Sin sesión (service_role desde cuenta-eliminar, o postgres): evalúa p_user_id (null → NO_AUTENTICADO).
--   * Sin perfil: CUENTA_NO_EXISTE.
-- Solo lectura. La decisión final la toma la guardia de profiles dentro del borrado.
create or replace function public.bloqueos_eliminacion_cuenta(p_user_id uuid default null)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_sesion uuid := auth.uid();
  v_user uuid;
  v_rol public.user_role;
  v_bloqueos record;
begin
  if v_sesion is not null then
    if p_user_id is not null and p_user_id <> v_sesion then
      raise exception 'NO_AUTORIZADO';
    end if;
    v_user := v_sesion;
  elsif current_setting('role', true) in ('authenticated', 'anon') then
    -- Un JWT de la API sin sub no es de nadie: no puede pedir la cuenta de otro.
    raise exception 'NO_AUTENTICADO';
  else
    v_user := p_user_id;
  end if;
  if v_user is null then
    raise exception 'NO_AUTENTICADO';
  end if;

  select rol into v_rol from public.profiles where id = v_user;
  if not found then
    raise exception 'CUENTA_NO_EXISTE';
  end if;

  select * into v_bloqueos from public.bloqueos_cuenta_interno(v_user);
  return json_build_object(
    'eliminable', v_rol = 'viajero'
                  and cardinality(v_bloqueos.reservas_activas) = 0
                  and cardinality(v_bloqueos.reembolsos_en_curso) = 0,
    'rol', v_rol,
    'reservas_activas', to_json(v_bloqueos.reservas_activas),
    'reembolsos_en_curso', to_json(v_bloqueos.reembolsos_en_curso)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 5. Guardia: un perfil con reservas activas o reembolsos en curso no se borra
-- ---------------------------------------------------------------------
-- Se dispara con cualquier borrado del perfil: la cascada desde auth.users (la API admin de Auth; corre como el
-- dueño de profiles), el dashboard o service_role. Si lanza, el DELETE de auth.users se revierte entero.
-- Primero bloquea la fila del perfil (FOR UPDATE): una reserva que se está creando en paralelo para esta persona
-- tiene la fila tomada con FOR KEY SHARE (la FK de bookings), así que se espera a que confirme y la consulta
-- siguiente, con una instantánea nueva, la ve. Al revés, una reserva que llega después espera el borrado y falla
-- por la FK. Sin ese bloqueo, la acción `set null` podía anonimizar una reserva activa recién creada (R7).
create or replace function public.profiles_proteger_eliminacion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bloqueos record;
begin
  perform 1 from public.profiles where id = old.id for update;
  select * into v_bloqueos from public.bloqueos_cuenta_interno(old.id);
  if cardinality(v_bloqueos.reservas_activas) > 0 then
    raise exception 'CUENTA_CON_RESERVAS_ACTIVAS'
      using detail = array_to_string(v_bloqueos.reservas_activas, ', '),
            hint = 'Se elimina cuando esas reservas se cancelen, venzan o salgan.';
  end if;
  if cardinality(v_bloqueos.reembolsos_en_curso) > 0 then
    raise exception 'CUENTA_CON_REEMBOLSOS_EN_CURSO'
      using detail = array_to_string(v_bloqueos.reembolsos_en_curso, ', '),
            hint = 'Se elimina cuando Wompi apruebe o rechace esos reembolsos.';
  end if;
  return old;
end;
$$;

create trigger profiles_eliminacion_protegida
  before delete
  on public.profiles
  for each row execute function public.profiles_proteger_eliminacion();

-- ---------------------------------------------------------------------
-- 6. Permisos (explícitos: en la nube no hay exposición automática)
-- ---------------------------------------------------------------------
-- Supabase concede EXECUTE a anon/authenticated/service_role por defecto en public: se revoca explícitamente.
-- Los disparadores no necesitan EXECUTE para dispararse.
revoke all on function public.profiles_proteger_eliminacion() from public, anon, authenticated, service_role;
revoke all on function public.bloqueos_cuenta_interno(uuid) from public, anon, authenticated, service_role;

revoke all on function public.bloqueos_eliminacion_cuenta(uuid) from public, anon;
grant execute on function public.bloqueos_eliminacion_cuenta(uuid) to authenticated, service_role;

-- Los de 0003, 0008 y 0013 (create or replace los conserva; se repiten por si acaso).
revoke all on function public.cancelar_reserva(uuid, uuid) from public, anon, authenticated;
grant execute on function public.cancelar_reserva(uuid, uuid) to service_role;
revoke all on function public.crear_intento_pago(uuid, uuid) from public, anon, authenticated;
grant execute on function public.crear_intento_pago(uuid, uuid) to service_role;
revoke all on function public.vista_previa_cancelacion(uuid) from public, anon;
grant execute on function public.vista_previa_cancelacion(uuid) to authenticated, service_role;
