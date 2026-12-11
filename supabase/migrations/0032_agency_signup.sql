-- =====================================================================
-- Diverso App — 0032: registro de agencias desde el panel (una agencia por dueño, solo rol `agencia` inscribe)
-- =====================================================================
-- El panel suma «Crear cuenta» (#/registro): la persona crea su cuenta con rol `agencia` y sigue al onboarding, que
-- inserta su fila en `agencies`. Hasta 0031 la base no ponía ningún límite a esa inserción: `agencies_insert_own`
-- (0001) solo pedía ser el dueño y `pendiente`, y `owner_user_id` tenía solo un índice simple, así que una cuenta de
-- viajero podía inscribir una agencia saltándose la interfaz y una misma cuenta podía inscribir varias.
--
-- Cambios:
--   1. Una agencia por dueño: índice ÚNICO `agencies_owner_user_id_key` sobre `agencies(owner_user_id)`. Violarlo da
--      SQLSTATE 23505 sobre esa restricción (el onboarding lo traduce a un mensaje). Los `null` no chocan entre sí:
--      las agencias sin dueño (p. ej. las de la demo) siguen pudiendo ser varias. Reemplaza al índice simple
--      `agencies_owner_idx` (0001), que el único ya cubre y que ningún otro objeto usa por nombre.
--   2. Solo `profiles.rol = 'agencia'` inscribe una agencia: `agencies_insert_own` conserva sus condiciones
--      (`owner_user_id = auth.uid()` y `estado_verificacion = 'pendiente'`) y suma el rol. Una cuenta de viajero
--      (o de admin) que lo intente recibe 42501 (RLS). El rol se lee con una subconsulta a `profiles`: la política
--      `profiles_select_own` (0001) deja a cada cuenta leer su propia fila y las políticas de `profiles` no miran
--      `agencies`, así que no hay recursión (mismo patrón que `profiles_update_own`). El rol no se puede cambiar por
--      la API (`profiles_update_own` fija `rol`), de modo que la regla no se esquiva editando el perfil.
--   No cambia ninguna otra política ni el comportamiento del admin sobre agencias existentes (editar, borrar, verificar).
--
-- Segura sobre una BD con 0001–0031: en la nube ninguna cuenta tiene dos agencias y todo dueño tiene rol `agencia`
-- (verificado antes de escribir esta migración), así que el índice único nace sin conflictos y no hay datos que
-- corregir. Re-ejecutable: `if not exists` / `if exists` y la política se recrea.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Una agencia por dueño
-- ---------------------------------------------------------------------
create unique index if not exists agencies_owner_user_id_key on public.agencies(owner_user_id);
drop index if exists public.agencies_owner_idx;

-- ---------------------------------------------------------------------
-- 2. Solo una cuenta con rol `agencia` inscribe su agencia
-- ---------------------------------------------------------------------
drop policy if exists agencies_insert_own on public.agencies;
create policy agencies_insert_own on public.agencies
  for insert to authenticated
  with check (
    owner_user_id = auth.uid()
    and estado_verificacion = 'pendiente'
    and exists (select 1 from public.profiles where id = auth.uid() and rol = 'agencia')
  );
