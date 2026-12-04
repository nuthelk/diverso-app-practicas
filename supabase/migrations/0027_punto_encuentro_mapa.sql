-- =====================================================================
-- Diverso App — 0027: punto de encuentro en el mapa (plans.punto_encuentro_lat / punto_encuentro_lng)
-- =====================================================================
-- La agencia marca en un mapa de OpenStreetMap, desde el panel, el punto exacto donde arranca el plan; la app del
-- viajero lo usa para el botón «Cómo llegar» (abre Google Maps con las coordenadas). La dirección escrita sigue en
-- `plans.punto_encuentro` (text, 0001) y no cambia: el pin es un dato aparte y opcional.
--
-- Cambios:
--   1. plans.punto_encuentro_lat numeric(8,6) y plans.punto_encuentro_lng numeric(9,6), nulables y sin default: los
--      planes que ya existen quedan sin pin. Seis decimales son ~11 cm; un valor con más decimales se redondea.
--   2. Checks (SQLSTATE 23514 al violarlos, lo que el panel traduce a un mensaje):
--        * plans_punto_encuentro_coordenadas_completas: las dos coordenadas o ninguna (un pin a medias no sirve);
--        * plans_punto_encuentro_lat_rango: latitud entre -90 y 90;
--        * plans_punto_encuentro_lng_rango: longitud entre -180 y 180.
--      Una latitud con |lat| >= 100 ni siquiera cabe en numeric(8,6) (|lng| >= 1000 en numeric(9,6)): falla antes del
--      check con 22003 (numeric field overflow).
--
-- Permisos: no hace falta nada nuevo. `plans` no tiene grants por columna (authenticated tiene UPDATE y SELECT sobre
-- toda la tabla) ni guardias que filtren columnas: los disparadores de plans (plans_touch_updated_at,
-- plans_guard_publish, plans_politica_sincronizada) no tocan estas columnas. Así que la dueña las cambia con
-- `plans_update_agency` igual que `punto_encuentro`, y el viajero las lee con `plans_select_published` (0002) en los
-- planes publicados de agencias habilitadas, también embebidas en sus reservas (`plan:plans(*)`).
-- Ninguna RPC ni vista devuelve `punto_encuentro` con una lista explícita de columnas (la app lee planes y reservas
-- con `select('*')` por PostgREST), así que no hay RPC que extender.
--
-- Segura sobre una BD con 0001–0026: solo agrega dos columnas nulables y tres checks que nacen validados (todas las
-- filas quedan en null).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Coordenadas del punto de encuentro
-- ---------------------------------------------------------------------
alter table public.plans
  add column punto_encuentro_lat numeric(8,6),
  add column punto_encuentro_lng numeric(9,6);

comment on column public.plans.punto_encuentro_lat is
  'Latitud del punto de encuentro (pin del mapa del panel), -90 a 90. Null si el plan no tiene pin; va junto con punto_encuentro_lng.';
comment on column public.plans.punto_encuentro_lng is
  'Longitud del punto de encuentro (pin del mapa del panel), -180 a 180. Null si el plan no tiene pin; va junto con punto_encuentro_lat.';

-- ---------------------------------------------------------------------
-- 2. Un pin completo y dentro del rango
-- ---------------------------------------------------------------------
alter table public.plans
  add constraint plans_punto_encuentro_coordenadas_completas
    check ((punto_encuentro_lat is null) = (punto_encuentro_lng is null)),
  add constraint plans_punto_encuentro_lat_rango
    check (punto_encuentro_lat between -90 and 90),
  add constraint plans_punto_encuentro_lng_rango
    check (punto_encuentro_lng between -180 and 180);
