-- =====================================================================
-- Diverso App — 0026: fotos de los planes (bucket `plan-photos` + plans.fotos)
-- =====================================================================
-- La agencia sube las fotos de sus planes desde el panel. El bucket público `plan-photos` y la columna
-- `plans.fotos` (text[]) ya existían (0001), pero el bucket aceptaba cualquier archivo de cualquier tamaño (se podía
-- subir un html o un svg con scripts a un bucket público), las políticas de 0001 dejaban a la dueña escribir
-- CUALQUIER nombre en su carpeta (subcarpetas incluidas) y no había política de borrado: una foto reemplazada o
-- quitada quedaba huérfana para siempre. `plans.fotos` no tenía tope.
--
-- Contrato de nombres (el panel y la app del viajero lo usan tal cual):
--   <agency_id>/<uuid>.<ext>       foto principal (su URL pública es la que se guarda en plans.fotos)
--   <agency_id>/<uuid>-640.<ext>   copia para tarjetas, mismo uuid
-- con <ext> ∈ {webp, jpg} y <uuid> un UUID v4 en minúsculas con guiones. Exactamente un nivel de carpeta.
--
-- Cambios:
--   1. El bucket limita cada archivo a 2 MB y admite solo image/webp e image/jpeg (lo exige la API de Storage).
--   2. es_foto_de_mi_agencia(name): el nombre cumple el contrato exacto y su carpeta es una agencia de quien llama.
--   3. Políticas de escritura de `plan-photos` (insert, update, delete) con ese helper; `plan_photos_write` pasa a
--      llamarse `plan_photos_insert`, como en 0010. El admin queda como antes: sin política de escritura propia.
--      Lectura pública (`plan_photos_read`) sin cambios.
--   4. plans.fotos admite como máximo 5 fotos (check plans_fotos_maximo: SQLSTATE 23514 al pasarse).
--
-- Antes de 0026 ningún cliente subía a `plan-photos` (nada en apps/ lo usaba), así que no hay objetos con nombres
-- fuera del contrato que la dueña deje de poder borrar. La restricción nace validada: los planes del seed y de la
-- nube tienen 3 fotos o menos.
-- Limitación conocida: plans.fotos no valida que cada URL apunte a este bucket (los planes del seed usan URLs
-- externas de ejemplo); solo se limita la cantidad.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Límites del bucket
-- ---------------------------------------------------------------------
update storage.buckets
   set file_size_limit    = 2097152, -- 2 MB
       allowed_mime_types = array['image/webp', 'image/jpeg']
 where id = 'plan-photos';

-- ---------------------------------------------------------------------
-- 2. Helper: ¿el objeto es una foto del contrato en la carpeta de la agencia de quien llama?
-- ---------------------------------------------------------------------
-- El patrón ancla el nombre completo: una sola carpeta, uuid v4 en minúsculas, sufijo -640 opcional y extensión
-- webp o jpg en minúsculas. Rechaza subcarpetas, `..`, otros tamaños, dobles extensiones y mayúsculas.
create or replace function public.es_foto_de_mi_agencia(p_name text)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select p_name ~ '^[^/]+/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}(-640)?\.(webp|jpg)$'
     and exists (
       select 1 from public.agencies a
       where a.owner_user_id = auth.uid()
         and (storage.foldername(p_name))[1] = a.id::text
     );
$$;

revoke all on function public.es_foto_de_mi_agencia(text) from public, anon;
grant execute on function public.es_foto_de_mi_agencia(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Políticas de escritura en la carpeta de la dueña
-- ---------------------------------------------------------------------
drop policy if exists plan_photos_write on storage.objects;
drop policy if exists plan_photos_update on storage.objects;

create policy plan_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'plan-photos' and public.es_foto_de_mi_agencia(name));

create policy plan_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'plan-photos' and public.es_foto_de_mi_agencia(name))
  with check (bucket_id = 'plan-photos' and public.es_foto_de_mi_agencia(name));

create policy plan_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'plan-photos' and public.es_foto_de_mi_agencia(name));

-- ---------------------------------------------------------------------
-- 4. Como máximo 5 fotos por plan
-- ---------------------------------------------------------------------
alter table public.plans
  add constraint plans_fotos_maximo check (cardinality(fotos) <= 5);
