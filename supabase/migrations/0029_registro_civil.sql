-- =====================================================================
-- Diverso App — 0029: Registro civil como tipo de documento
-- =====================================================================
-- Los acompañantes menores de edad (0030) se identifican con el registro civil (`rc`): la cédula solo la
-- tienen los mayores de edad y la tarjeta de identidad no la tienen los niños pequeños.
--
-- Va sola en su archivo: un valor nuevo de un enum no se puede usar en la misma transacción que lo agrega
-- (cada migración corre en la suya), y 0030 ya lo usa.
-- =====================================================================

alter type public.document_type add value if not exists 'rc';
