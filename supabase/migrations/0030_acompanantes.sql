-- =====================================================================
-- Diverso App — 0030: datos de los acompañantes al comprar un plan para varias personas
-- =====================================================================
-- Hasta 0028 la agencia recibe los datos completos solo de quien COMPRA; de los demás viajeros de una reserva de
-- varias personas no sabe ni el nombre, y el seguro de viaje y la lista de la salida los necesitan a todos. Ahora, antes
-- de pagar, quien compra da los datos de cada acompañante (S1), son obligatorios para pagar igual que los suyos (S2),
-- su contacto de emergencia también (S3) y hay menores de edad (S4) con una declaración de autorización (S5).
--
--   1. profiles.celular_emergencia: contacto de emergencia de quien compra (quien compra también viaja). Mismo formato de
--      celular que los acompañantes: colombiano de 10 dígitos o internacional (+ y 8 a 15 dígitos).
--   2. bookings.autorizacion_acompanantes_at: cuándo declaró que sus acompañantes le autorizaron compartir sus datos con
--      Diverso y con la agencia, o que es su madre, padre o representante legal si son menores. Es la prueba de la
--      autorización (Ley 1581, art. 9) y de la representación de los menores (art. 7), por eso la fecha vive en la
--      reserva y se fija en la base, no en el cliente.
--   3. booking_companions: un acompañante por fila (orden 1..pax-1). Nombre completo, nacimiento, documento y celulares
--      con checks de formato. El celular es null solo si es menor, pero ser menor depende de la fecha de la salida y un
--      check no puede mirar otra tabla: eso lo exige guardar_acompanantes. RLS: solo quien reservó lee los suyos y nadie
--      escribe directo (RLS no tiene política de escritura y además se revocan los permisos), todo entra por la función. Se borran
--      con la reserva y cuando la reserva queda anónima (0022): son datos de terceros, algunos de menores, y no hay
--      deber contable que los conserve; la reserva sí se conserva.
--   4. guardar_acompanantes(booking, acompañantes, autorización): la ÚNICA puerta de escritura. Se valida en la base porque
--      la validación de la app es una comodidad, no una garantía (la compuerta de la app deja pasar si falla una consulta),
--      y porque la edad se mide a la fecha de la salida, que solo la base conoce. Reemplaza el conjunto anterior en una
--      sola transacción: guardar de nuevo corrige, no duplica.
--   5. crear_intento_pago (cuerpo de 0022): además exige el perfil completo de quien compra (PERFIL_INCOMPLETO) y, si
--      son varios, todos los acompañantes y la declaración (ACOMPANANTES_INCOMPLETOS). Va aquí y no solo en la app porque
--      es el último paso antes de cobrar: ni una app vieja ni una llamada directa pagan una reserva sin la lista completa.
--      Los dos códigos van DESPUÉS de los de siempre, que conservan su precedencia.
--   6. viajeros_reserva(booking): para «Ver datos» del panel. Misma regla y mismo error que datos_comprador (0028):
--      `comprador_con_datos` (confirmada siempre; completada hasta 30 días después de la salida), solo la agencia dueña
--      de la salida y DATOS_NO_DISPONIBLES igual para todo lo demás, para no revelar si la reserva existe. Minimización
--      (Ley 1581): la agencia ve a los acompañantes solo bajo esa regla y nunca por booking_companions. Sin foto.
--      datos_comprador no cambia (la función vieja sigue sirviendo a un panel viejo).
--   7. Documentos legales v4-2026-12: la política nombra a los acompañantes y a los menores. Debe coincidir con
--      `LEGAL_VERSION` de la app del viajero y `VERSION_LEGAL` del panel; todos vuelven a aceptar. Subirla en la nube
--      antes que la app y el panel que se usan contra ella da «Los documentos legales cambiaron».
--
-- Requiere 0029 (el valor `rc` de document_type; no se puede usar en la misma transacción que lo crea).
-- create_booking (0021) no cambia: los acompañantes se guardan después de reservar y antes de pagar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Celular de emergencia de quien compra
-- ---------------------------------------------------------------------
alter table public.profiles
  add column celular_emergencia text,
  add constraint profiles_celular_emergencia_formato
    check (celular_emergencia ~ '^(3[0-9]{9}|\+[1-9][0-9]{7,14})$');

-- ---------------------------------------------------------------------
-- 2. Declaración de los acompañantes
-- ---------------------------------------------------------------------
alter table public.bookings add column autorizacion_acompanantes_at timestamptz;

comment on column public.bookings.autorizacion_acompanantes_at is
  'Cuándo quien reservó declaró tener la autorización de sus acompañantes (o ser el representante de los menores) para compartir sus datos. Null en reservas de 1 persona.';

-- ---------------------------------------------------------------------
-- 3. Acompañantes
-- ---------------------------------------------------------------------
create table public.booking_companions (
  id                  uuid primary key default gen_random_uuid(),
  booking_id          uuid not null references public.bookings(id) on delete cascade,
  orden               smallint not null check (orden between 1 and 19),
  nombre              text not null,
  fecha_nacimiento    date not null,
  tipo_documento      public.document_type not null,
  numero_documento    text not null,
  celular             text,
  celular_emergencia  text not null,
  created_at          timestamptz not null default now(),
  constraint booking_companions_booking_id_orden_key unique (booking_id, orden),
  -- Nombre completo: al menos dos palabras separadas por un espacio, 3 a 120 caracteres.
  constraint booking_companions_nombre
    check (char_length(nombre) between 3 and 120 and nombre ~ '^[^[:space:]]+( [^[:space:]]+)+$'),
  constraint booking_companions_fecha_nacimiento
    check (fecha_nacimiento >= date '1900-01-01'),
  -- Mismo formato que profiles_numero_documento_formato (0019): sin puntos, espacios ni guiones y en mayúsculas.
  constraint booking_companions_numero_documento
    check (numero_documento ~ '^[A-Z0-9]{4,20}$'),
  constraint booking_companions_celular
    check (celular ~ '^(3[0-9]{9}|\+[1-9][0-9]{7,14})$'),
  constraint booking_companions_celular_emergencia
    check (celular_emergencia ~ '^(3[0-9]{9}|\+[1-9][0-9]{7,14})$')
);

alter table public.booking_companions enable row level security;

-- Solo quien reservó lee a sus acompañantes. La agencia los ve únicamente con viajeros_reserva.
create policy booking_companions_select_buyer on public.booking_companions
  for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = booking_id and b.viajero_id = auth.uid()));

-- Sin política de escritura RLS ya lo niega; además se quitan los permisos (defensa en profundidad).
revoke all on public.booking_companions from public, anon, authenticated;
grant select on public.booking_companions to authenticated;

-- Una reserva que queda sin dueño (cuenta eliminada, 0022) no conserva datos de terceros.
create or replace function public.borrar_acompanantes_de_reserva_anonima()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.booking_companions where booking_id = new.id;
  return null;
end;
$$;

create trigger bookings_borrar_acompanantes
  after update of viajero_id on public.bookings
  for each row
  when (new.viajero_id is null and old.viajero_id is not null)
  execute function public.borrar_acompanantes_de_reserva_anonima();

-- ---------------------------------------------------------------------
-- 4. guardar_acompanantes
-- ---------------------------------------------------------------------
-- Celular normalizado, o null si no sirve: colombiano `3` + 9 dígitos (se acepta con 57 o +57 delante y se guarda en
-- 10 dígitos) o internacional `+` y 8 a 15 dígitos. Sin espacios. Interna: solo la invoca guardar_acompanantes.
create or replace function public.normalizar_celular(p_celular text)
returns text
language sql immutable
set search_path = public
as $$
  select case when t.n ~ '^3[0-9]{9}$' or t.n ~ '^\+[1-9][0-9]{7,14}$' then t.n end
    from (select case when s.c ~ '^\+?573[0-9]{9}$' then right(s.c, 10) else s.c end as n
            from (select regexp_replace(coalesce(p_celular, ''), '[[:space:]]', '', 'g') as c) s) t;
$$;

revoke all on function public.normalizar_celular(text) from public, anon, authenticated, service_role;

create or replace function public.guardar_acompanantes(p_booking_id uuid, p_acompanantes jsonb, p_autorizacion boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  v_fecha date;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  a jsonb;
  v_orden int;
  v_nombre text;
  v_nac_txt text;
  v_nac date;
  v_tipo text;
  v_doc text;
  v_cel_txt text;
  v_cel text;
  v_emerg text;
  v_menor boolean;
begin
  -- Solo quien reservó; una reserva ajena, inexistente o anónima responde igual.
  select * into b from public.bookings where id = p_booking_id and viajero_id = auth.uid() for update;
  if b.id is null then
    raise exception 'RESERVA_NO_EXISTE';
  end if;
  -- Editable mientras se pueda pagar: pendiente y dentro de la retención (30 minutos o la salida, 0013).
  if b.estado <> 'pendiente_pago' or least(b.created_at + interval '30 minutes', b.salida_at) <= now() then
    raise exception 'RESERVA_NO_EDITABLE';
  end if;
  if jsonb_typeof(p_acompanantes) is distinct from 'array' or jsonb_array_length(p_acompanantes) <> b.pax - 1 then
    raise exception 'ACOMPANANTES_CANTIDAD';
  end if;

  -- La mayoría de edad se mide a la fecha de la salida: quien cumple 18 ese día ya es adulto.
  select pd.fecha into v_fecha from public.plan_dates pd where pd.id = b.plan_date_id;

  delete from public.booking_companions where booking_id = b.id;

  for a, v_orden in
    select e.value, e.ordinality::int from jsonb_array_elements(p_acompanantes) with ordinality as e(value, ordinality)
  loop
    if jsonb_typeof(a) is distinct from 'object' then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: no es un objeto', v_orden);
    end if;

    v_nombre := regexp_replace(btrim(a->>'nombre'), '[[:space:]]+', ' ', 'g');
    if v_nombre is null or char_length(v_nombre) not between 3 and 120
       or v_nombre !~ '^[^[:space:]]+( [^[:space:]]+)+$' then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: nombre', v_orden);
    end if;

    v_nac_txt := btrim(a->>'fecha_nacimiento');
    if v_nac_txt is null or v_nac_txt !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: fecha_nacimiento', v_orden);
    end if;
    begin
      v_nac := v_nac_txt::date;
    exception when invalid_datetime_format or datetime_field_overflow then
      v_nac := null;
    end;
    -- «Hoy» es el de Bogotá, como en guard_profile_datos (0019).
    if v_nac is null or v_nac < date '1900-01-01' or v_nac > v_hoy then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: fecha_nacimiento', v_orden);
    end if;
    v_menor := extract(year from age(v_fecha, v_nac)) < 18;

    v_tipo := a->>'tipo_documento';
    if v_tipo is null or not (v_tipo = any (enum_range(null::public.document_type)::text[]))
       -- `cc` solo para mayores de edad y `rc` solo para menores.
       or (v_tipo = 'cc' and v_menor) or (v_tipo = 'rc' and not v_menor) then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: tipo_documento', v_orden);
    end if;

    -- Igual que documentNumberProblem de la app: sin espacios, puntos ni guiones y en mayúsculas; solo dígitos salvo el
    -- pasaporte.
    v_doc := upper(regexp_replace(coalesce(a->>'numero_documento', ''), '[[:space:].-]', '', 'g'));
    if v_doc !~ '^[A-Z0-9]{4,20}$' or (v_tipo <> 'pasaporte' and v_doc !~ '^[0-9]+$') then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: numero_documento', v_orden);
    end if;

    -- El celular propio es obligatorio para adultos y opcional para menores (pero si se da, debe servir).
    v_cel_txt := btrim(coalesce(a->>'celular', ''));
    if v_cel_txt = '' then
      v_cel := null;
    else
      v_cel := public.normalizar_celular(v_cel_txt);
    end if;
    if v_cel is null and (v_cel_txt <> '' or not v_menor) then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: celular', v_orden);
    end if;

    v_emerg := public.normalizar_celular(a->>'celular_emergencia');
    if v_emerg is null then
      raise exception 'ACOMPANANTE_INVALIDO' using detail = format('acompañante %s: celular_emergencia', v_orden);
    end if;

    insert into public.booking_companions (booking_id, orden, nombre, fecha_nacimiento, tipo_documento,
                                           numero_documento, celular, celular_emergencia)
    values (b.id, v_orden, v_nombre, v_nac, v_tipo::public.document_type, v_doc, v_cel, v_emerg);
  end loop;

  -- Con una sola persona no hay a quién declarar: no se registra una declaración que no se hizo.
  if b.pax > 1 and p_autorizacion is not true then
    raise exception 'AUTORIZACION_REQUERIDA';
  end if;
  update public.bookings
     set autorizacion_acompanantes_at = case when b.pax > 1 then now() end
   where id = b.id;
end;
$$;

revoke all on function public.guardar_acompanantes(uuid, jsonb, boolean) from public, anon, service_role;
grant execute on function public.guardar_acompanantes(uuid, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 5. crear_intento_pago: perfil y acompañantes completos antes de cobrar
-- ---------------------------------------------------------------------
-- Cuerpo de 0022; se agregan las dos comprobaciones después de las de siempre, antes de crear el intento.
create or replace function public.crear_intento_pago(p_booking_id uuid, p_viajero_id uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  b public.bookings;
  p public.profiles;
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

  -- Quien compra también viaja: sus datos de viajero (0019) y su contacto de emergencia son obligatorios para pagar.
  select * into p from public.profiles where id = b.viajero_id;
  if p.fecha_nacimiento is null or p.tipo_documento is null or p.numero_documento is null
     or btrim(coalesce(p.telefono, '')) = '' or p.celular_emergencia is null then
    raise exception 'PERFIL_INCOMPLETO';
  end if;
  -- Y los de cada acompañante, con la declaración de que puede compartirlos.
  if b.pax > 1
     and (b.autorizacion_acompanantes_at is null
          or (select count(*) from public.booking_companions c where c.booking_id = b.id) < b.pax - 1) then
    raise exception 'ACOMPANANTES_INCOMPLETOS';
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
-- 6. viajeros_reserva: lo que ve la agencia en «Ver datos»
-- ---------------------------------------------------------------------
-- orden 0 = quien compra (con el correo de auth.users); 1..n = los acompañantes (sin correo: no se pide). Nunca la foto.
create or replace function public.viajeros_reserva(p_booking_id uuid)
returns table (orden int, rol text, nombre text, tipo_documento public.document_type, numero_documento text,
               fecha_nacimiento date, celular text, celular_emergencia text, correo text)
language plpgsql stable security definer
set search_path = public
as $$
begin
  -- La misma condición de datos_comprador (0028): la lista y el detalle no pueden discrepar.
  perform 1
    from public.bookings b
    join public.plan_dates pd on pd.id = b.plan_date_id
    join public.plans p on p.id = pd.plan_id
    join public.agencies a on a.id = p.agency_id and a.owner_user_id = auth.uid()
    join public.profiles pr on pr.id = b.viajero_id
   where b.id = p_booking_id
     and public.comprador_con_datos(b.estado, pd.fecha);
  if not found then
    raise exception 'DATOS_NO_DISPONIBLES';
  end if;

  return query
  select 0, 'comprador'::text, pr.nombre, pr.tipo_documento, pr.numero_documento, pr.fecha_nacimiento, pr.telefono,
         pr.celular_emergencia, u.email::text
    from public.bookings b
    join public.profiles pr on pr.id = b.viajero_id
    left join auth.users u on u.id = b.viajero_id
   where b.id = p_booking_id
  union all
  select c.orden::int, 'acompanante'::text, c.nombre, c.tipo_documento, c.numero_documento, c.fecha_nacimiento,
         c.celular, c.celular_emergencia, null::text
    from public.booking_companions c
   where c.booking_id = p_booking_id
  order by 1;
end;
$$;

revoke all on function public.viajeros_reserva(uuid) from public, anon, service_role;
grant execute on function public.viajeros_reserva(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Versión vigente de los documentos legales
-- ---------------------------------------------------------------------
create or replace function public.version_documentos_legales()
returns text language sql immutable as $$ select 'v4-2026-12'::text $$;
