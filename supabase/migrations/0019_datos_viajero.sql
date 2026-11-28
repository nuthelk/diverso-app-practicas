-- =====================================================================
-- Diverso App — 0019: datos del viajero (fecha de nacimiento, documento y foto de perfil)
-- =====================================================================
-- Rediseño «Niebla» (D-f, T19). Las agencias necesitan la fecha de nacimiento y el documento de
-- quien viaja para el seguro y la lista de viajeros de la salida; la app los pide en «Completa tus
-- datos» (se puede saltar al registrarse, pero son obligatorios para pagar) y deja poner una foto de
-- perfil.
--
-- Cambios:
--   1. Tipo `document_type` (cc, ce, ti, pasaporte, ppt).
--   2. Columnas nuevas en `profiles`: fecha_nacimiento, tipo_documento, numero_documento, foto_path,
--      todas opcionales, con checks: tipo y número van juntos, el número se guarda sin puntos y en
--      mayúsculas (4 a 20 letras o dígitos) y la fecha es desde 1900.
--   3. Guardia `guard_profile_datos`: la fecha de nacimiento no puede ser futura en hora de Bogotá
--      (FECHA_NACIMIENTO_INVALIDA) y `foto_path` solo puede ser null o un objeto que existe en
--      `profile-photos/<id del perfil>/<archivo>.(png|jpg|jpeg|webp)` (FOTO_PATH_INVALIDO). Mismo
--      patrón que `guard_agency_logo_url` (0010), pero también aplica sin sesión: ningún proceso
--      necesita guardar una fecha futura o una foto que no existe.
--   4. Bucket PRIVADO `profile-photos` (5 MB; png, jpeg y webp) con políticas select/insert/update/
--      delete para `<uid>/<archivo>`: cada viajero lee y escribe solo lo suyo. Privado porque la foto
--      es un dato personal (Ley 1581) y nadie más la necesita hoy: la app la muestra con una URL
--      firmada de una hora.
--   5. Versión de los documentos legales v3-2026-11 (OK-9): la política de datos ahora nombra la
--      fecha de nacimiento, el documento y la foto. Debe coincidir con `LEGAL_VERSION` de la app del
--      viajero y `VERSION_LEGAL` del panel. Todos (viajeros y agencias) vuelven a aceptar:
--      `consentimientos_pendientes()` compara contra esta versión, y un cliente que todavía mande la
--      v2 recibe VERSION_DESACTUALIZADA en `registrar_consentimiento`.
--
-- Sin cambios de políticas en `profiles`: `profiles_select_own` (0001) ya deja ver la fila solo al
-- titular y al admin, y `profiles_update_own` ya permite editar las columnas nuevas sin cambiar el
-- `rol`. Los datos del paso 2 se escriben con `update` de `profiles` después del registro, NUNCA en
-- los metadatos de auth: `user_metadata` viaja dentro de cada JWT.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tipo de documento (tipo en inglés y valores en español, como payment_status)
-- ---------------------------------------------------------------------
create type public.document_type as enum ('cc', 'ce', 'ti', 'pasaporte', 'ppt');

-- ---------------------------------------------------------------------
-- 2. Columnas y checks
-- ---------------------------------------------------------------------
alter table public.profiles
  add column fecha_nacimiento date,
  add column tipo_documento   public.document_type,
  add column numero_documento text,
  add column foto_path        text;

alter table public.profiles
  add constraint profiles_documento_completo
    check ((tipo_documento is null) = (numero_documento is null)),
  -- Sin puntos, espacios ni guiones y en mayúsculas (la app lo normaliza antes de guardar). No se fija
  -- un largo por tipo para no rechazar documentos válidos; la app además exige solo dígitos salvo en
  -- el pasaporte.
  add constraint profiles_numero_documento_formato
    check (numero_documento ~ '^[A-Z0-9]{4,20}$'),
  add constraint profiles_fecha_nacimiento_minima
    check (fecha_nacimiento >= date '1900-01-01');

-- ---------------------------------------------------------------------
-- 3. Guardia de la fecha de nacimiento y de la foto
-- ---------------------------------------------------------------------
create or replace function public.guard_profile_datos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Un valor que no cambia (p. ej. al editar el nombre) no se revalida: la foto pudo borrarse del
  -- bucket después de guardarla, y eso no debe trabar el resto del perfil.
  if new.fecha_nacimiento is not null
     and (tg_op = 'INSERT' or new.fecha_nacimiento is distinct from old.fecha_nacimiento)
     -- «Hoy» es el de Bogotá, no el del servidor (UTC) ni el de la sesión.
     and new.fecha_nacimiento > (now() at time zone 'America/Bogota')::date then
    raise exception 'FECHA_NACIMIENTO_INVALIDA';
  end if;

  if new.foto_path is not null
     and (tg_op = 'INSERT' or new.foto_path is distinct from old.foto_path) then
    if new.foto_path !~* ('^' || new.id::text || '/[a-z0-9._-]+\.(png|jpe?g|webp)$')
       or not exists (
         select 1 from storage.objects o
          where o.bucket_id = 'profile-photos'
            and o.name = new.foto_path
       ) then
      raise exception 'FOTO_PATH_INVALIDO';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_datos
  before insert or update of fecha_nacimiento, foto_path on public.profiles
  for each row execute function public.guard_profile_datos();

-- ---------------------------------------------------------------------
-- 4. Bucket privado de fotos de perfil y sus políticas
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 5242880, -- 5 MB
        array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
   set public             = excluded.public,
       file_size_limit    = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- ¿El objeto es una imagen directamente dentro de la carpeta `<uid>/` de quien llama?
-- Exactamente un nivel (`<uid>/<archivo>`): la app sube `<uid>/<timestamp>.<ext>`.
create or replace function public.es_foto_de_mi_perfil(p_name text)
returns boolean
language sql stable
set search_path = public
as $$
  select auth.uid() is not null
     and array_length(storage.foldername(p_name), 1) = 1
     and (storage.foldername(p_name))[1] = auth.uid()::text
     and lower(storage.extension(p_name)) in ('png', 'jpg', 'jpeg', 'webp');
$$;

revoke all on function public.es_foto_de_mi_perfil(text) from public, anon;
grant execute on function public.es_foto_de_mi_perfil(text) to authenticated;

create policy profile_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos' and public.es_foto_de_mi_perfil(name));

create policy profile_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and public.es_foto_de_mi_perfil(name));

create policy profile_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and public.es_foto_de_mi_perfil(name))
  with check (bucket_id = 'profile-photos' and public.es_foto_de_mi_perfil(name));

create policy profile_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos' and public.es_foto_de_mi_perfil(name));

-- ---------------------------------------------------------------------
-- 5. Versión vigente de los documentos legales (OK-9)
-- ---------------------------------------------------------------------
create or replace function public.version_documentos_legales()
returns text language sql immutable as $$ select 'v3-2026-11'::text $$;
