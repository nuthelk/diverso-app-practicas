-- =====================================================================
-- Diverso App — 0020: una sola foto de perfil por viajero (`profile-photos/<uid>/avatar`)
-- =====================================================================
-- Por qué: con 0019 la app subía cada foto con un nombre nuevo (`<uid>/<timestamp>.<ext>`), guardaba
-- `foto_path` y recién entonces borraba la anterior, a mano y sin garantía. Quedaban fotos huérfanas
-- cuando ese borrado fallaba, cuando fallaba el borrado de rescate (guardar la ruta falló) o cuando la
-- app se cerraba entre los pasos. Y las políticas dejaban subir CUALQUIER `<uid>/<nombre>.(png|jpg|jpeg|
-- webp)`: quien llamara a la API directo podía llenar su carpeta de archivos de 5 MB (no había cuota).
--
-- Ahora cada viajero tiene UN objeto, `<uid>/avatar`, sin extensión (el nombre no depende del
-- formato), que la app pisa en cada cambio (`upsert`). La cuota por usuario es ese objeto. El tipo
-- real lo sigue exigiendo el bucket (`allowed_mime_types` png/jpeg/webp y 5 MB, de 0019) y Storage
-- sirve el objeto con el Content-Type con que se subió.
--
-- Cambios:
--   1. `es_avatar_de_mi_perfil(name)`: ¿es exactamente `<uid de quien llama>/avatar`?
--   2. Políticas de `profile-photos`, recreadas: `insert` y `update` solo para el avatar; `select` y
--      `delete` para el avatar y para los nombres de 0019 (`es_foto_de_mi_perfil`, sin cambios).
--   3. Guardia `guard_profile_datos`: un `foto_path` NUEVO solo puede ser `<id del perfil>/avatar`, y el
--      objeto debe existir (FOTO_PATH_INVALIDO). Un valor que no cambia sigue sin revalidarse.
--
-- Fotos de 0019 (compatibilidad): los objetos `<uid>/<archivo>.<ext>` que ya existen se siguen
-- LEYENDO (la URL firmada de quien todavía los tiene en `foto_path` sigue andando) y BORRANDO (la app
-- los limpia), pero ya no se pueden crear, pisar ni renombrar. Un `foto_path` viejo se conserva
-- mientras no cambie; cuando ese viajero sube una foto, la app escribe `<uid>/avatar`, pasa
-- `foto_path` a `<uid>/avatar` y borra el objeto viejo (si ese borrado falla, el objeto queda: se
-- puede borrar después, pero ya no crece).
--
-- Limpieza: un DELETE directo en `storage.objects` falla aunque sea postgres (`storage.protect_delete()`
-- lo bloquea salvo que la sesión marque `storage.allow_delete_query`, que es lo que hace la API de
-- Storage). Además borrar la fila no borra el archivo del almacenamiento. Por eso la limpieza de fotos
-- (las viejas que queden, las de una cuenta borrada) se hace por la API de Storage (dashboard,
-- `storage.from('profile-photos').remove([...])` con la service role), NUNCA con SQL.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ¿El objeto es el avatar de quien llama?
-- ---------------------------------------------------------------------
-- Comparación exacta: ni extensión, ni mayúsculas, ni subcarpetas. `es_foto_de_mi_perfil` (0019) queda
-- para los nombres viejos (`<uid>/<archivo>.<ext>`, un solo nivel), que solo se leen y se borran.
create or replace function public.es_avatar_de_mi_perfil(p_name text)
returns boolean
language sql stable
set search_path = public
as $$
  select auth.uid() is not null
     and p_name = auth.uid()::text || '/avatar';
$$;

revoke all on function public.es_avatar_de_mi_perfil(text) from public, anon;
grant execute on function public.es_avatar_de_mi_perfil(text) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Políticas de `profile-photos`
-- ---------------------------------------------------------------------
-- El `upsert` de Storage (pisar el avatar) necesita insert, update y select sobre el mismo objeto.
drop policy if exists profile_photos_select on storage.objects;
drop policy if exists profile_photos_insert on storage.objects;
drop policy if exists profile_photos_update on storage.objects;
drop policy if exists profile_photos_delete on storage.objects;

create policy profile_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos'
         and (public.es_avatar_de_mi_perfil(name) or public.es_foto_de_mi_perfil(name)));

create policy profile_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos' and public.es_avatar_de_mi_perfil(name));

-- `using` y `with check` solo con el avatar: una foto vieja no se pisa ni se renombra a avatar, y el
-- avatar no se renombra a otro nombre (sería un segundo objeto).
create policy profile_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos' and public.es_avatar_de_mi_perfil(name))
  with check (bucket_id = 'profile-photos' and public.es_avatar_de_mi_perfil(name));

create policy profile_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos'
         and (public.es_avatar_de_mi_perfil(name) or public.es_foto_de_mi_perfil(name)));

-- ---------------------------------------------------------------------
-- 3. Guardia de la fecha de nacimiento y de la foto
-- ---------------------------------------------------------------------
-- La fecha no cambia respecto de 0019; la foto pasa a aceptar solo `<id>/avatar`. El trigger
-- `profiles_guard_datos` (0019) sigue apuntando a esta función.
create or replace function public.guard_profile_datos()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Un valor que no cambia (p. ej. al editar el nombre) no se revalida: la foto pudo borrarse del
  -- bucket después de guardarla, y un `foto_path` de 0019 (`<id>/<archivo>.<ext>`) sigue valiendo
  -- hasta que la persona suba otra foto. Nada de eso debe trabar el resto del perfil.
  if new.fecha_nacimiento is not null
     and (tg_op = 'INSERT' or new.fecha_nacimiento is distinct from old.fecha_nacimiento)
     -- «Hoy» es el de Bogotá, no el del servidor (UTC) ni el de la sesión.
     and new.fecha_nacimiento > (now() at time zone 'America/Bogota')::date then
    raise exception 'FECHA_NACIMIENTO_INVALIDA';
  end if;

  if new.foto_path is not null
     and (tg_op = 'INSERT' or new.foto_path is distinct from old.foto_path) then
    if new.foto_path <> new.id::text || '/avatar'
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
