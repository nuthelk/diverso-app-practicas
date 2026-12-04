# Cierre del informe: garantía de reembolso, ayuda, eliminación de cuenta y textos legales

Lo que falta construir para que el producto cumpla lo que el informe final de prácticas presenta como parte de él.
Rama `feat/cierre-informe` (worktree `.worktrees/migracion-expo`, sale de `origin/main` en ba051e9). Una tarea = uno o
varios commits revisables (conventional commits en inglés, sin líneas de atribución de IA). TDD estricto: cada tarea
escribe primero las pruebas que lista. Dos desarrolladores (dev A: base de datos, Edge Functions; dev B: app del viajero
y panel) y el orquestador (revisión, migraciones a la nube, verificación en el dispositivo). Nada de este plan está
implementado: el orquestador lo revisa antes de empezar.

Fuentes: el informe (`Informe_Final_…_C2.pdf`, brechas en engram `viajero/informe-final-gaps` y decisiones en
`odd/cierre-informe/decisiones`), el código de `origin/main` (ba051e9) y la rama `refactor/panel-ingles` (be25743).
Cada afirmación de «Hallazgos» se verificó en el código.

## Objetivo y fecha límite

- Objetivo: cerrar las brechas entre el informe y el producto que sí caben en dos semanas: la promesa central «si el
  plan no sale, te devolvemos tu dinero», la atención al viajero, la eliminación de cuenta (Ley 1581 y tiendas), los
  textos legales sin marcadores y, si alcanza, un recordatorio de salida. El informe se corrige donde describe otro
  stack.
- Fecha límite: **domingo 13 de diciembre de 2026**. Hoy es lunes 30 de noviembre. Hay 9 días hábiles (30 nov – 11 dic;
  el martes 8 de diciembre es festivo en Colombia) = **18 días-persona** con dos desarrolladores; 13 días calendario
  si se trabajan los fines de semana. Congelamiento de código: **viernes 11 de diciembre, 18:00**. El 12 y el 13 quedan
  para el APK release, el ensayo y la entrega.

## Alcance

- S1 (P1) **Garantía de reembolso**: la agencia dueña cancela una salida (`plan_dates`) desde el panel, con motivo; todas
  las reservas vivas de esa fecha se cancelan, cada pago aprobado se reembolsa al 100 % (Wompi sandbox), la fecha deja
  de venderse y la app muestra «La agencia canceló esta salida» con el reembolso. Las liquidaciones descuentan el
  anticipo ya entregado (OK-4).
- S2 (P1) **Ayuda por WhatsApp**: botón que abre `wa.me` al WhatsApp Business de Diverso (lo atiende una persona), con el
  código de la reserva escrito si se abre desde una reserva. Sin chat dentro de la app ni formulario (decisión del
  usuario).
- S3 (P2) **Eliminación de cuenta** desde Perfil: borra el usuario de Auth, el perfil, los consentimientos y la foto
  (`profile-photos/<uid>/…`, por la API de Storage); conserva reservas y pagos anónimos.
- S4 (P2) **Textos legales**: sin «[correo … por definir]», con los datos del responsable; la nota de borrador solo en
  desarrollo. Sin subir la versión legal (D-j, OK-7).
- S5 (P3, sujeto a OK-6) **Recordatorio local de salida** con `expo-notifications` (sin Firebase ni servidor).
- S6 (usuario, sin código) **Informe**: corregir el stack (Flutter → Expo/React Native; Svelte → React 19 + Vite +
  Tailwind) y sumar lo nuevo.

## Fuera de alcance hasta el 13 de diciembre

| Qué | Por qué |
|---|---|
| Wompi en producción | El informe lo deja para después de validar la figura de «recaudo por cuenta de terceros» con asesoría legal y con la pasarela; las funciones tienen una guardia de solo modo prueba (503 `SOLO_MODO_PRUEBA`) a propósito. |
| Notificaciones push remotas | En Android necesitan Firebase/FCM (`google-services.json` + llave FCM V1 en EAS). El informe las deja para el piloto extendido. Lo local (S5) no las necesita. |
| Recordatorios por WhatsApp Business API | Alta en Meta, plantillas aprobadas, precio por mensaje y tope diario en cuentas nuevas; el informe los deja para el piloto extendido. |
| Programa de referidos, origen del registro y tablero de métricas | Fase 2 del informe; necesitan modelo de datos y analítica que no existen. |
| Publicación en tiendas (EAS, firma, iOS) | No hay `eas.json`, el release usa la llave de depuración e iOS nunca se compiló; es un proyecto en sí mismo. |
| CI y monitoreo de errores | No hay `.github` ni Sentry; no cambian lo que el informe promete del producto. |
| Recomendador con IA, suscripción sorpresa, gamificación e inventario compartido | Fases 2–3 del informe. |
| Pantalla de admin para cancelar salidas | Cuesta 1–1,5 días que no hay (OK-3 b); el servidor ya lo permite al admin. |
| Reintento automático de reembolsos pendientes (cron) | Hoy un reembolso «pendiente» se reanuda solo al volver a llamar a la función o por el webhook; un cron que llame a Wompi necesita `pg_net` + secretos en la base. Aquí se cubre con el botón «Reintentar reembolsos» (T3). |
| Correo a los viajeros de una salida cancelada | Requiere SMTP o un proveedor (Resend) y plantillas (OK-9 b). |
| Eliminación de cuentas de agencia y página web para pedir la eliminación | Las agencias usan el panel web y escriben al correo de datos; la página web la pide Google Play al publicar (fuera de alcance). |
| Reactivar una salida cancelada | `unique (plan_id, fecha)`: la agencia crea otra fecha (R12). |
| Renombrar a inglés `supabase/functions/_shared` | Código existente en español (`rpc`, `seleccionar`, `procesarReembolso`); tocarlo arrastra las 4 funciones y `test_pagos.py`. El código nuevo va en inglés (D-k). |
| Revisión de los textos por un abogado | Depende de un tercero; queda como riesgo (R8). |

## Hallazgos de la investigación

- H1 La RPC de reserva es **`create_booking`** (0001, redefinida en 0002, 0005 y 0012); no existen `crear_reserva` ni
  `reservar`. 0012 exige que la salida (`fecha + plans.hora_salida`, Bogotá) no haya pasado (`FECHA_YA_SALIO`) y 0013
  hace vencer el checkout a más tardar en la salida. El bloqueo de una fecha cancelada va en `create_booking`.
- H2 Una salida no tiene estado: `plan_dates` = `id, plan_id, fecha, cupo_total, cupo_disponible, created_at`, con
  `unique (plan_id, fecha)`. Lo único que puede hacer hoy la agencia es borrar la fecha, y `plan_dates_proteger_fecha`
  (0005) lo impide con reservas vivas (`FECHA_CON_RESERVAS`). Con solo reservas canceladas tampoco se puede: la FK
  `bookings.plan_date_id` no tiene `on delete`. Una salida vendida que no va a salir no tiene camino.
- H3 La política `plan_dates_write_agency` (0001) es `for all`: la agencia escribe cualquier columna de sus fechas por
  PostgREST. Una columna «cancelada» sin guardia dejaría a la agencia marcarla sin reembolsos, o desmarcarla.
- H4 Reembolsos: tabla `refunds` (0003; `origen` ∈ `cancelacion`, `pago_tardio`, `monto_no_coincide` desde 0005;
  referencia única `RF-<codigo>`; estados `pendiente`/`aprobado`/`rechazado`). `cancelar_reserva` (solo `service_role`)
  crea la fila y `reservas-cancelar` pide el reembolso a Wompi con `procesarReembolso` (`_shared/pagos.ts`). Es
  idempotente: si Wompi no responde, queda `pendiente` y se reanuda al volver a llamar o con el webhook `refund.updated`.
  **No hay ningún proceso que reintente por sí solo** un reembolso pendiente sin `wompi_refund_id`.
- H5 **El motor de liquidaciones ya cubre la devolución del anticipo** de un reembolso del 100 %. `candidatos_semana`
  (0005) agrega un ítem `ajuste` = −anticipo a toda reserva cancelada con un reembolso `origen = 'cancelacion'`,
  `porcentaje = 100` y estado distinto de `rechazado`. La retención es 0, porque pagado − reembolsado = 0. El ajuste viaja
  en la siguiente semanal de la agencia, que solo se crea si esa semana hay `servicio` o `retencion`. Un neto negativo
  queda `pendiente` y se absorbe después como `saldo_anterior`. Si la salida cancelada reembolsa con
  `origen = 'cancelacion'` y 100 %, no hay que tocar las liquidaciones.
- H6 Anticipo: 30 % del neto, 48 h antes de `salida_at`, para agencias con ≥ 10 servicios prestados y
  `anticipo_bloqueado = false` (`candidatos_anticipo`, `procesar_anticipos` por hora). «Ejecutar» una liquidación (admin)
  solo la marca `pagada_prueba`: no se mueve dinero real.
- H7 La carrera checkout abierto ↔ cancelación ya está cubierta. Si Wompi aprueba el pago de una reserva `pendiente_pago`
  después de que la fecha se canceló, `aplicar_resultado_pago` la marca `aprobado_tarde` y crea un reembolso
  `pago_tardio` del 100 %, que el webhook y `pagos-verificar` procesan.
- H8 **Hoy no se puede borrar a ningún viajero con historial.** `bookings.viajero_id` y `reviews.viajero_id` referencian
  `profiles(id)` sin `on delete` (0001). Al borrar el usuario, `auth.users` cae en cascada sobre `profiles` y la FK de
  `bookings` lo rechaza, aunque la única reserva esté cancelada. Tampoco se puede desde el dashboard. `consents` cae en
  cascada; `agencies.owner_user_id`, `verificado_por`, `actor_id` y `ejecutada_por` quedan en null. Pagos, intentos y
  reembolsos cuelgan de `bookings` (cascade) y `liquidacion_items` la restringe. Borrar reservas no es opción: son
  registros contables.
- H9 `cancelar_reserva` (0008) y `crear_intento_pago` (0013) comparan `b.viajero_id <> p_viajero_id`. Con
  `viajero_id` nulo la comparación da null y **no lanza `NO_ES_DUENO`**. Si las reservas se anonimizan con null, hay que
  pasar a `is distinct from`, como ya hace `vista_previa_cancelacion`.
- H10 Lo que se guarda de Wompi ya viene sin datos del pagador (`normalizarTransaccion`, `_shared/wompi.ts`).
  `pagos-iniciar` manda correo y nombre al checkout, pero no se guardan. Una reserva anónima no conserva datos personales.
- H11 Fotos: `profile-photos/<uid>/avatar` (0020), y quizá fotos viejas `<uid>/<archivo>.<ext>` (0019) cuyo borrado
  falló. Hay que listar la carpeta `<uid>/`, no borrar solo `avatar`. Un `delete` SQL no sirve
  (`storage.protect_delete()`).
- H12 **El panel ya está en inglés en `refactor/panel-ingles`, pero esa rama no está en `main`.** T1–T6 están hechas:
  383 archivos (`DatesModal.tsx`, `usePlanDates.ts`, `plans.api.ts`, `features/overview/…`). `main` tiene 208 commits más.
  `git merge-tree` da 3 conflictos: `features/legal/model/legal.ts` y dos pruebas, porque la rama tiene la versión legal
  v2 y `main` la v3. El `CLAUDE.md` con la regla «código en inglés» también vive solo en esa rama. Tocar el panel desde
  `main` sin integrarla antes choca en todo `features/plans` y `overview`.
- H13 El panel no llama Edge Functions (todo es PostgREST y RPC). Su doble `tests/fake-supabase.ts` no tiene `functions`.
  Las funciones responden CORS `*`.
- H14 Legal: hay 3 párrafos con marcadores en la app (`legal-document.ts`) y la constante `CONTACTO` del panel (`CONTACT`
  tras el renombre). La nota «Borrador para el piloto académico» se ve **siempre** en la app (`LegalView.tsx`) y solo en
  desarrollo en el panel (`import.meta.env.DEV`). La política tampoco tiene domicilio, dirección ni teléfono del
  responsable, que el art. 13 del Decreto 1377 de 2013 pide.
- H15 `expo-notifications` no está instalado. Para SDK 58 corresponde `~58.1.10`
  (`node_modules/expo/bundledNativeModules.json`). `app.json` no tiene su plugin.
- H16 Ayuda: la app no usa `Linking.openURL` (`expo-linking ~58.0.17` ya está). El único rastro de soporte es «Contacta
  a soporte con tu referencia» (`MONTO_NO_COINCIDE`, `core/errors/user-message.ts`). «Compra protegida» (Perfil) y
  `TripDetail` (checkout) hablan de la política, no de la garantía.
- H17 Edge Functions: `_shared` está en español. `contexto()` (`runtime.ts`) aplica la guardia de solo modo prueba de
  Wompi antes que todo, y `test_todas_las_funciones_responden_503_solo_modo_prueba` lista las funciones a mano.

## Decisiones de diseño (investigadas)

- D-a **Modelo de la salida cancelada** (`0021_salida_cancelada.sql`):
  - `plan_dates`: `cancelada_at timestamptz`, `cancelada_por uuid references profiles(id) on delete set null`,
    `motivo_cancelacion text`. Check `plan_dates_cancelacion_completa`: `(cancelada_at is null) = (motivo_cancelacion
    is null)` y `char_length(btrim(motivo_cancelacion)) between 10 and 300`.
  - `bookings`: `cancelacion_origen text check (cancelacion_origen in ('viajero', 'vencimiento', 'salida_cancelada'))`
    y `motivo_cancelacion text`. En esta entrega solo `cancelar_salida` escribe (`'salida_cancelada'`). Null = anterior a
    0021, o cancelada por el viajero o vencida (la app no las distingue hoy). El check ya admite los otros dos valores
    para que una migración futura los llene sin tocar la restricción.
  - Por qué también en la reserva: el viajero deja de ver la fecha y el plan si la agencia despublica el plan o se le
    vence el RNT (`plan_dates_select_visible`, 0002). Es el patrón de 0005: lo que el viajero necesita de su reserva se
    congela en ella.
  - Guardia `plan_dates_proteger_cancelacion` (before insert or update), **security invoker a propósito**. En una
    escritura directa por PostgREST ve `current_user = 'authenticated'`; dentro de las funciones `security definer` ve
    al dueño. Con `authenticated`:
    - no se pueden poner, cambiar ni quitar las columnas de cancelación (`NO_AUTORIZADO`);
    - una fecha ya cancelada no se modifica más (`FECHA_CANCELADA`).
- D-b **Reembolso**: 100 % de lo cobrado (`payments.monto` del pago `aprobado`), con `origen = 'cancelacion'`,
  `porcentaje = 100`, `motivo = 'La agencia canceló la salida: reembolso del 100 %'` y referencia `RF-<codigo>`. El estado
  es `pendiente` (Wompi) o `aprobado` (pago simulado heredado, que pasa a `reembolsado`), como en `cancelar_reserva`.
  - Por qué no un origen nuevo: el motor de liquidaciones (H5) ya trata un reembolso del 100 % de origen `cancelacion`
    como «sin retención y se revierte el anticipo». Un origen nuevo obliga a redefinir `candidatos_semana` en dos lugares
    y no cambia nada del dinero.
  - Quién canceló se lee de `bookings.cancelacion_origen`.
- D-c **Funciones SQL (0021)**, con `revoke`/`grant` explícitos como 0003 y 0005: en la nube no hay exposición automática.
  - `cancelar_salida(p_plan_date_id uuid, p_actor_id uuid, p_motivo text) returns json`: `security definer`, **solo
    `service_role`** (la llama `salidas-cancelar` tras validar el JWT, igual que `cancelar_reserva`). Detalle en T1.
  - `vista_previa_cancelar_salida(p_plan_date_id uuid) returns json`: `stable security definer`, para `authenticated`
    (dueña o admin, con `is_agency_owner`/`is_admin`), solo lectura: lo que el diálogo del panel muestra antes de
    confirmar. Usa `nombre_corto_viajero` (0015): nunca teléfono, correo, documento ni id de usuario.
  - `create_booking`: cuerpo de 0012 + `and pd.cancelada_at is null` en el `update` condicional y `FECHA_CANCELADA` en
    el diagnóstico, antes de `FECHA_PASADA`.
  - Orden de bloqueo de `cancelar_salida`: **reservas (por id) → fecha**, el mismo que `cancelar_reserva` y
    `expire_stale_bookings` (sin deadlocks entre ellas).
    - Después de bloquear la fecha se vuelven a leer las reservas vivas: una creada entre medio entra.
    - Desde ahí `create_booking` espera la fila de la fecha y, al seguir, la ve cancelada.
- D-d **Edge Function `salidas-cancelar`**, no una RPC desde el panel: los reembolsos necesitan la llave privada de
  Wompi y la `service_role`, que solo viven en el servidor (mismo diseño que `reservas-cancelar`).
  - POST `{ plan_date_id, motivo }` con el JWT de la agencia o del admin.
  - Procesa los reembolsos de a 3 en paralelo con un presupuesto de ~60 s. Lo que no alcanza queda `pendiente`.
  - Volver a llamar reanuda (idempotente; el motivo se ignora si ya estaba cancelada).
  - Pasa por la guardia de solo modo prueba (llama a Wompi).
- D-e **Panel**: la acción va donde la agencia gestiona sus fechas, el diálogo «Fechas y cupos» (`DatesModal`, desde
  `PlansPage`), al lado de «Eliminar fecha».
  - Se ofrece «Cancelar salida» en fechas futuras con personas reservadas. Sin reservas se sigue usando «Eliminar fecha».
  - Antes de confirmar, `CancelDepartureDialog` muestra los viajeros afectados (nombre corto, personas, estado, monto), el
    total que se devuelve y el anticipo que se descontará.
  - El motivo es obligatorio y se avisa que lo verán los viajeros.
- D-f **App**:
  - La reserva cancelada por la agencia dice «Salida cancelada» y lleva un aviso: «La agencia canceló esta salida» +
    «Motivo: …» + «Te devolvemos el 100 %: $ X (reembolso de prueba {estado})». Si no alcanzó a pagar: «No alcanzaste a
    pagar: no se hizo ningún cobro.».
  - Se queda en «Próximas» hasta la fecha de la salida (sin «Cancelar»), para que el viajero la vea al abrir la app;
    después pasa a «Historial».
  - Las fechas canceladas salen del catálogo y de «Elige la fecha», en la consulta (`.is('plan_dates.cancelada_at',
    null)`) y en el modelo.
  - Se muestra el motivo: transparencia, y la agencia sabe al escribirlo que el viajero lo verá.
- D-g **Eliminación de cuenta** (`0022_cuenta_eliminable.sql` + Edge Function `cuenta-eliminar`):
  - `bookings.viajero_id` y `reviews.viajero_id` pasan a aceptar null con FK `on delete set null`. Así, borrar el usuario
    de Auth anonimiza reservas y reseñas en la misma transacción de GoTrue (cascada `auth.users` → `profiles` → `set
    null`), sin un paso intermedio que pueda quedar a medias.
  - `cancelar_reserva` y `crear_intento_pago` pasan a `is distinct from` (H9).
  - `bloqueos_eliminacion_cuenta(p_user_id)` (`service_role`) dice si se puede.
  - La guardia `profiles_proteger_eliminacion` (before delete) impide borrar un perfil con reservas activas, también
    desde el dashboard.
  - La función, en este orden:
    1. revisa los bloqueos;
    2. borra **todo** `profile-photos/<uid>/` por la API de Storage con la `service_role`;
    3. borra el usuario con la API admin de Auth (borrado definitivo).
  - Si falla Storage, no se borra el usuario (reintentable). Si falla el borrado del usuario, la foto ya no está y
    reintentar termina el trabajo.
  - No usa la guardia de Wompi: eliminar la cuenta no puede depender de las llaves de pago.
- D-h **WhatsApp**:
  - URL `https://wa.me/<dígitos sin +>?text=<encodeURIComponent(mensaje)>`, abierta con `Linking.openURL` y sin
    `canOpenURL`. `wa.me` es https: abre WhatsApp si está instalado y si no el navegador, y no necesita `<queries>` en
    Android 11+. En web abre una pestaña con WhatsApp Web.
  - El número va como constante en `core/config/diverso-config.ts` (`supportWhatsApp`). Es público e igual en todos los
    entornos; una variable `EXPO_PUBLIC_*` sería otra cosa que puede faltar en el build release. Vacío = no hay botón.
  - Mensajes mínimos: código, plan y fecha. Nunca nombre, correo ni documento.
- D-i **Recordatorio local** (si OK-6):
  - `expo-notifications ~58.1.10`, `scheduleNotificationAsync` con disparador de fecha e identificador fijo
    `departure-<bookingId>`.
  - Regla: 18:00 (Bogotá) del día anterior a la salida, solo para reservas `confirmada`. Si esa hora ya pasó (reserva de
    último momento), no hay recordatorio. Así nunca suena de madrugada, como sonaría «24 h antes» de una salida de las
    5:00.
  - Se resincroniza con las reservas al abrir la app y al volver a primer plano (máx. cada 10 min), al confirmar, al
    cancelar, al cerrar sesión (borra todos) y al eliminar la cuenta.
  - Tocarlo abre el detalle de la reserva, que muestra el estado real.
  - En web es un no-op (`.web.ts`).
- D-j **Textos legales sin subir la versión**:
  - Rellenar el canal de atención y la identificación del responsable no cambia ninguna finalidad, dato tratado ni
    derecho. Son datos que el documento ya debía tener: no hay «cambio de fondo» y `v3-2026-11` se queda en los tres
    lugares (`LEGAL_VERSION` de la app, la del panel y `version_documentos_legales()`). Nadie vuelve a aceptar.
  - Lo que sí sería de fondo se junta para una v4 con el abogado, antes del dinero real:
    - la garantía escrita en los términos del viajero;
    - la devolución del anticipo en los términos de agencias;
    - la eliminación desde la app;
    - WhatsApp (Meta) como canal.
- D-k **Nombres**:
  - Objetos SQL nuevos en español `snake_case` (contrato con Supabase, como `fecha_nacimiento` de 0019).
  - Edge Functions nuevas en español `kebab-case` (`salidas-cancelar`, `cuenta-eliminar`, como `reservas-cancelar`):
    son URLs del contrato.
  - Todo el código TypeScript nuevo en inglés (también dentro de las funciones), con el mapeo fila ↔ modelo en cada
    `api/`.
  - Los helpers de `_shared` conservan sus nombres actuales (fuera de alcance).

## Tasks

- T0 [x] Integrar `refactor/panel-ingles` en `main` (resolver `legal.ts` con el texto v3) y traer `main` a esta rama — OK-1 — orquestador — 0,5 d — commit: 86c18ca (PR #5, abierto), 76d53e6 (en esta rama); ver L1
- T1 [x] Migración 0021: salida cancelada, `cancelar_salida`, `vista_previa_cancelar_salida`, `create_booking` con `FECHA_CANCELADA`, guardia + pruebas SQL — D-a, D-b, D-c — dev A — 2 d — commit: baf4b7b; ver L2
- T2 [x] Edge Function `salidas-cancelar` + pruebas HTTP con el Wompi falso — D-d — dev A — 1,5 d — commit: 70e7529; ver L4
- T3 [x] Panel: «Cancelar salida» en «Fechas y cupos» con vista previa y motivo, estado «Cancelada», «Reintentar reembolsos», salidas del Resumen — D-e — dev B — 2 d — commit: 474b924, 3ff470c, 81775dc; ver L6
- T4 [x] App: ayuda por WhatsApp en Perfil y en el detalle de la reserva — D-h, OK-2 — dev B — 1 d — commit: 27bfa5a, f816571, fd2fef2; ver L3 (el botón no aparece hasta que OK-2 llene `SUPPORT_WHATSAPP`)
- T5 [x] App: «La agencia canceló esta salida» con reembolso del 100 %, fechas canceladas fuera del catálogo, garantía en «Compra protegida» — D-f — dev B — 2 d — commit: 95e90a0, 33e6587, c8037b3, b592d54; ver L5
- T6 [x] Migración 0022: cuentas eliminables (FKs `set null`, `is distinct from`, bloqueos y guardia) + pruebas SQL — D-g, OK-5 — dev A — 1 d — commit: f167a38; ver L7
- T7 [x] Edge Function `cuenta-eliminar` (fotos por la API de Storage, usuario por la API admin) + pruebas HTTP — D-g — dev A — 1 d — commit: de1d1b4; ver L8
- T8 [x] App: «Eliminar cuenta» en Perfil (hoja de confirmación, bloqueos, cierre de sesión) — D-g, OK-5 — dev B — 1,5 d — commit: eca8f4b, 6293521, a426fb5, a1482fc; ver L10
- T9 [ ] Textos legales: responsable y canal de atención en la app y el panel, borrador solo en desarrollo, sin subir la versión — D-j, OK-7 — dev B — 0,5 d — commit: —
- T10 [—] FUERA DE ALCANCE (OK-6 B, 30 nov): recordatorio local de salida con `expo-notifications`; queda para el piloto ampliado — D-i, OK-6 — commit: —
- T11 [x] 0021–0022 en el Supabase local y en la nube; despliegue de `salidas-cancelar` y `cuenta-eliminar` — OK-8 (adelantado al 30 nov con OK del usuario) — orquestador — commit: — (sin código; ver L12)
- T12 [ ] Verificación de punta a punta en el dispositivo y el panel, APK release y guion de la demo — todos — 1 d (2 días-persona) — commit: —
- T13 [ ] Corregir el informe (Word/PDF): stack real y funciones nuevas — usuario — sin código — commit: —

Dependencias:
- T1 → T2 → T3 (de punta a punta). T3 puede empezar antes con el doble de `functions.invoke` y el contrato de T1.
- T1 → T5. Usa el contrato de columnas; puede empezar con dobles.
- T4 → T5 (el aviso usa el botón de WhatsApp).
- T6 → T7 → T8. T8 puede empezar con el doble de la función.
- T0 → T3 y T9 (panel).
- T1, T2, T6, T7 → T11 → T12.

## Detalle de tareas

Comunes a todas:
- Código nuevo en inglés; textos, comentarios y descripciones de pruebas en español.
- Pruebas primero.
- La app cierra con `npm run typecheck` limpio y `npm test` verde (`apps/viajero`); las pruebas van en `tests/`,
  espejando `src/`.
- El panel cierra con `npm run check` y `npm test` (`apps/panel`, vitest, `tests/unit/` espejando `src/`).
- SQL: `supabase test db`, o el comando de psql con `begin`/`rollback` del README, sobre la base local ya migrada,
  **sin `db reset`**.
- Edge Functions: `python -I -B supabase/functions/_tests/test_pagos.py` (stack local + Wompi falso) y
  `node --test supabase/functions/_tests/vectores_wompi.test.ts`.
- Cada tarea actualiza el `README.md` (tablas de migraciones, funciones y conteo de pruebas) y la documentación de su
  parte, en español.
- Nada de esto toca `.env` ni la nube salvo T11.

### T0 Integrar el panel en inglés

- Alcance: merge de `refactor/panel-ingles` en `main`, en el checkout principal. Los 3 conflictos
  (`apps/panel/src/features/legal/model/legal.ts`, `tests/unit/features/legal/model/legal.test.ts`,
  `tests/unit/features/legal/pages/LegalPage.test.tsx`) se resuelven con el **texto v3** de `main` y los **nombres en
  inglés** de la rama (`LEGAL_VERSION = 'v3-2026-11'`, `CONTACT`, `PRIVACY_POLICY`…). Después, `main` en
  `feat/cierre-informe`.
- Archivos: los 3 de arriba; `CLAUDE.md` entra con la rama.
- Pruebas: la suite del panel completa en verde, incluida la que compara el texto legal de la app con el del panel.
- Hecho: `main` tiene el panel en inglés y la versión legal v3 en los tres lugares; esta rama parte de ahí.

### T1 Migración 0021: salida cancelada

- Alcance:
  1. Columnas, check y guardia de D-a.
  2. `cancelar_salida(p_plan_date_id, p_actor_id, p_motivo)`:
     - Autoriza si `p_actor_id` es admin (`profiles.rol = 'admin'`) o dueño de la agencia del plan
       (`agencies.owner_user_id`), aunque la agencia no esté habilitada. Si no, `NO_AUTORIZADO`. No usa `is_admin()` ni
       `auth.uid()`: la llama `service_role`. Si la fecha no existe, `FECHA_NO_EXISTE`.
     - Bloquea en el orden de D-c.
     - Si la fecha ya estaba cancelada, es idempotente: `ya_cancelada = true` y devuelve los reembolsos `pendiente` de sus
       reservas `salida_cancelada` para que la función los reanude. El motivo nuevo se ignora.
     - Valida:
       - motivo recortado de 10 a 300 caracteres (`MOTIVO_INVALIDO`);
       - que la salida no partió: `(fecha + plans.hora_salida) at time zone 'America/Bogota' > now()` y ninguna reserva
         viva con `salida_at <= now()`. Si no, `FECHA_YA_SALIO` (código de 0012).
     - Marca la fecha (`cancelada_at`, `cancelada_por`, `motivo_cancelacion`).
     - Por cada reserva `pendiente_pago` o `confirmada`:
       - con pago `aprobado`, crea la fila de `refunds` de D-b;
       - `estado = 'cancelada'`, `cancelled_at = now()`, `cancelacion_origen = 'salida_cancelada'`, `motivo_cancelacion`;
       - sus intentos `pendiente` pasan a `expirado`.
     - Cupos: `cupo_disponible = least(cupo_total, cupo_disponible + Σ pax)`.
     - Devuelve `{ plan_date_id, ya_cancelada, reservas, personas, total_reembolso, reembolsos: [{ refund_id,
       booking_codigo, monto, estado }] }`.
  3. `vista_previa_cancelar_salida(p_plan_date_id)` devuelve `{ fecha, hora_salida, ya_partio, cancelada, motivo,
     viajeros: [{ codigo, nombre_corto, pax, estado, monto_pagado, reembolso_estado }], personas, total_reembolso,
     anticipo_entregado }`. `anticipo_entregado` es Σ `liquidacion_items.monto_neto` de tipo `anticipo` de esas reservas
     en liquidaciones no anuladas. En una fecha cancelada, `reembolso_estado` alimenta «Reintentar reembolsos» del panel.
  4. `create_booking` redefinida (D-c).
- Archivos: `supabase/migrations/0021_salida_cancelada.sql`, `supabase/tests/0021_salida_cancelada.sql`, `README.md`.
- Pruebas primero, al estilo de `supabase/tests/0008_cancelar_antes_de_salir.sql` (transacción con rollback,
  `pg_temp.como`, `ok`, `falla_con`, `mk_fecha`, `mk_reserva`):
  - La dueña cancela una fecha con 2 confirmadas (una `wompi`, una `simulado`) y 1 pendiente:
    - estados, `cancelacion_origen` y motivo en reservas y fecha;
    - reembolso del 100 % = monto del pago: `pendiente` para Wompi; `aprobado` + pago `reembolsado` para el simulado;
    - la pendiente sin reembolso y con sus intentos `expirado`;
    - cupos liberados con tope.
  - Segunda llamada: `ya_cancelada`, ninguna fila nueva en `refunds` y los pendientes devueltos.
  - Autorización:
    - otra agencia y un viajero → `NO_AUTORIZADO`, sin efectos;
    - el admin puede;
    - una agencia con RNT vencido puede;
    - `authenticated` no puede ejecutar `cancelar_salida`.
  - Validaciones: salida ya partida → `FECHA_YA_SALIO`; motivo de 9 o 301 caracteres → `MOTIVO_INVALIDO`.
  - `create_booking` sobre la fecha cancelada → `FECHA_CANCELADA`.
  - Guardia, como `authenticated` dueña:
    - no puede poner `cancelada_at` por `update`;
    - no puede insertar una fecha ya cancelada;
    - no puede quitar la cancelación;
    - no puede cambiar `cupo_total` de una fecha cancelada.
  - Vista previa:
    - números, nombre corto y ninguna columna de contacto;
    - `NO_AUTORIZADO` para otra agencia;
    - `ya_partio` true tras la salida.
  - Liquidaciones: con un ítem `anticipo` (insertado como en `0004_dispersiones.sql`), después de cancelar,
    `candidatos_semana` da un `ajuste` = −anticipo y ninguna `retencion`. Sin anticipo, ningún ítem.
- Hecho: las pruebas SQL 0002–0021 en verde en local, sin cambiar las viejas.

### T2 Edge Function `salidas-cancelar`

- Alcance: `usuarioDesdeJwt` → `rpc('cancelar_salida', { p_plan_date_id, p_actor_id: user.id, p_motivo })` →
  `procesarReembolso` para cada `pendiente` (de a 3, presupuesto ~60 s) → 200 `{ ya_cancelada, reservas, personas,
  total_reembolso, reembolsos: { aprobados, pendientes, rechazados } }`.
  - Validación del cuerpo: `plan_date_id` UUID y `motivo` string (si no, 400 `SOLICITUD_INVALIDA`).
  - Códigos nuevos en `ERRORES_SQL` (`_shared/db.ts`) y en `MENSAJES` (`_shared/http.ts`): `NO_AUTORIZADO` 403,
    `FECHA_NO_EXISTE` 404, `FECHA_YA_SALIO` 409, `MOTIVO_INVALIDO` 400.
- Archivos: `supabase/functions/salidas-cancelar/index.ts` (código nuevo en inglés), `_shared/db.ts`, `_shared/http.ts`,
  `supabase/functions/_tests/test_pagos.py` (misma infraestructura: Wompi falso + `functions serve`), `README.md`.
- Pruebas primero:
  - La dueña cancela una salida con 2 confirmadas pagadas en el Wompi falso y 1 pendiente: 200, reembolsos `aprobado`,
    pagos `reembolsado`, reservas canceladas, fecha cancelada.
  - Reintento: 200 `ya_cancelada` y ningún reembolso duplicado.
  - Wompi caído: los reembolsos quedan `pendiente` y la respuesta es 200 con `pendientes = 2`. Con Wompi de vuelta, otra
    llamada los deja `aprobado`.
  - Permisos y errores:
    - otra agencia y un viajero → 403 sin efectos;
    - el admin → 200;
    - salida partida → 409;
    - motivo corto → 400;
    - sin JWT → 401.
  - Tras cancelar, un pago aprobado tarde de la pendiente → reembolso `pago_tardio` del 100 % (H7).
  - `salidas-cancelar` en la lista de `test_todas_las_funciones_responden_503_solo_modo_prueba`.
- Hecho: `test_pagos.py` en verde (los 43 actuales + los nuevos); `vectores_wompi.test.ts` sigue en verde.

### T3 Panel: cancelar una salida

- Alcance (nombres del panel después de T0):
  - `features/plans/model/plan.ts`: `PlanDate` suma `cancelada_at` y `motivo_cancelacion`, más
    `isCancelled(date)` y `canCancelDeparture(plan, date, now)` (no partió, no cancelada,
    `cupo_total − cupo_disponible > 0`).
  - `features/plans/model/departure-cancellation.ts`, puro:
    - `validateReason` (10–300, recortado);
    - `cancellationSummary(preview)`: «Se cancelan 3 reservas (7 personas) y se devuelve el 100 % de lo pagado:
      $ 1.380.000.»;
    - `advanceNotice(preview)`: «Ya recibiste un anticipo de $ 290.000 por esta salida: se descontará de tu próxima
      liquidación.»;
    - `resultToast(result)`: «Salida cancelada. 3 reembolsos de prueba aprobados.» / «… 1 quedó pendiente: reintenta
      desde Fechas y cupos.».
  - `features/plans/api/plans.api.ts`:
    - `departureCancellationPreview(planDateId)` (`rpc`);
    - `cancelDeparture(planDateId, reason)` con `supabase.functions.invoke('salidas-cancelar')`; el cuerpo `{ error }`
      de un no-2xx se traduce con `errorMessage`.
  - `features/plans/hooks/useDepartureCancellation.ts` + `components/CancelDepartureDialog.tsx`, sobre `shared/ui/Dialog`:
    - fecha y hora, lista de viajeros, resumen y aviso de anticipo;
    - «Motivo (lo verán los viajeros)» con contador;
    - «Volver» / «Cancelar salida» (urgente, deshabilitado hasta tener un motivo válido), con spinner y el error en
      `ErrorAlert`;
    - al terminar, toast y recarga de la lista.
  - `DatesModal.tsx`, por fila:
    - «Cancelar salida» si `canCancelDeparture`, con `aria-label` «Cancelar la salida del {fecha}»;
    - una fecha cancelada muestra la píldora «Cancelada» y el motivo, y no tiene «Eliminar»;
    - con reembolsos `pendiente`, «Reintentar reembolsos» (misma función).
  - Resumen: `features/overview/model/departures.ts` marca `cancelled` y no la cuenta en ocupación ni en «por resolver»;
    `PeriodDepartures.tsx` muestra «Cancelada».
  - `shared/api/errors.ts`: `FECHA_CANCELADA`, `FECHA_YA_SALIO`, `MOTIVO_INVALIDO` y la FK `bookings_plan_date_id_fkey`
    («Esta fecha tiene reservas en su historial: no se puede eliminar.»).
  - `tests/fake-supabase.ts`: `functions.invoke` grabado y con una respuesta configurable.
- Pruebas primero (vitest):
  - modelo: validación, resumen, anticipo y toast;
  - API: `rpc` e `invoke` con el doble;
  - diálogo: muestra resumen y anticipo, el botón sigue deshabilitado con un motivo corto, llama una sola vez, muestra
    el error, avisa con el toast;
  - `DatesModal`: acciones de una fecha futura con reservas, una sin reservas, una partida y una cancelada;
  - `departures`: la cancelada queda fuera de la ocupación;
  - `errors`: los códigos nuevos.
- Hecho: contra el Supabase local (T11), la agencia demo cancela una salida con una reserva pagada en sandbox, la ve
  «Cancelada» y el viajero recibe su reembolso de prueba.

### T4 App: ayuda por WhatsApp

- Alcance:
  - `core/config/diverso-config.ts`: `DiversoConfig.supportWhatsApp`, número E.164 sin «+» (OK-2) o `''`.
  - `features/support/support-link.ts`, puro:
    - `whatsAppUrl(number, message)`, que da null si no hay número;
    - `generalHelpMessage()`: «Hola, Diverso. Necesito ayuda con la app.»;
    - `bookingHelpMessage(booking)`: «Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (Fin de semana en
      Guatapé, dom 29 nov).»;
    - `displayPhone`: «+57 300 123 4567».
  - `features/support/open-support-chat.ts`: `Linking.openURL`. Si falla, snackbar «No pudimos abrir WhatsApp.
    Escríbenos al +57 …» con «Copiar» (`features/shared/clipboard.ts`).
  - Perfil (`ProfileView.tsx`): sección «Ayuda» antes de «Documentos legales», con la fila «Escríbenos por WhatsApp» y la
    línea «Te responde una persona del equipo Diverso».
  - Detalle de la reserva (`BookingDetail.tsx`): botón de texto «¿Necesitas ayuda con esta reserva?» al final de la
    tarjeta de datos.
  - Accesibilidad:
    - rol `button`;
    - `accessibilityLabel` «Escribir a Diverso por WhatsApp»;
    - `accessibilityHint` «Abre WhatsApp con tu código de reserva» (desde una reserva);
    - área táctil ≥ 44.
  - `user-message.ts`: `MONTO_NO_COINCIDE` pasa de «Contacta a soporte…» a «Escríbenos por WhatsApp (Perfil › Ayuda) con
    tu referencia.».
- Pruebas primero:
  - `support-link.test.ts`: tildes, espacios y paréntesis codificados; sin «+»; sin número → null; el mensaje no lleva
    nombre ni correo;
  - Perfil: la fila aparece con número y no aparece sin número; tocarla llama `Linking.openURL` con la URL;
  - detalle: el código va en el mensaje;
  - `openURL` que rechaza → snackbar con el número;
  - `user-message`.
- Hecho: en el emulador abre WhatsApp, o el navegador si no está instalado, con el texto escrito; en web abre `wa.me`.

### T5 App: la agencia canceló la salida

- Alcance:
  - Modelos (`core/models/booking.ts`, `plan.ts`):
    - `CancellationSource` (`as const`: `traveler: 'viajero'`, `expired: 'vencimiento'`,
      `departureCancelled: 'salida_cancelada'`);
    - `Booking.cancellationSource`, `cancellationReason` y el getter `cancelledByAgency`;
    - `PlanDate.cancelledAt` e `isCancelled`;
    - `Plan.availableDatesAt` excluye las canceladas.
  - `core/data/services/catalog-api.ts`: `.is('plan_dates.cancelada_at', null)` en la búsqueda y en la ficha, como doble
    defensa con el modelo.
  - `features/bookings/booking-format.ts`:
    - `bookingStatus` da «Salida cancelada» (tono `cancelled`);
    - `agencyCancellationText(b)`;
    - `refundText` con la garantía: «Te devolvemos el 100 %: $ 660.000 (reembolso de prueba pendiente)»;
    - sin pago: «No alcanzaste a pagar: no se hizo ningún cobro.»;
    - `bookingAccessibilityLabel` lo incluye.
  - `useBookingsViewModel.ts`: una reserva `cancelledByAgency` cuya salida no llegó se queda en «Próximas»; las acciones
    no ofrecen «Cancelar».
  - `BookingCard.tsx` y `BookingDetail.tsx`: el aviso de D-f, con tono `dangerContainer`, arriba de la tarjeta de datos,
    con el botón de T4; sin barra de acciones.
  - `core/errors/user-message.ts`: `FECHA_CANCELADA` → «La agencia canceló esta salida. Elige otra fecha.».
  - La garantía, visible:
    - «Compra protegida» del Perfil suma «Si la agencia cancela la salida, te devolvemos el 100 % de lo que pagaste.»;
    - `features/checkout/components/TripDetail.tsx`: «Compra protegida: reembolso según la política de cancelación, y del
      100 % si la agencia cancela la salida.».
- Pruebas primero:
  - `booking.test` y `plan.test`: `fromMap` con y sin las columnas nuevas; `availableDatesAt` sin canceladas;
  - `catalog-api` con `fake-supabase`: el filtro `is`;
  - `booking-format`: estado, aviso, motivo, reembolso pendiente/aprobado/rechazado, sin pago, etiqueta accesible;
  - VM: queda en «Próximas» hasta la salida y después pasa a «Historial»;
  - tarjeta y detalle: aviso, motivo, botón de ayuda, sin «Cancelar»;
  - `user-message`.
- Hecho: con T1 aplicada en local, una reserva pagada cuya salida cancela la agencia se ve así en «Mis reservas» y en el
  detalle, y la fecha desaparece de «Elige la fecha».

### T6 Migración 0022: cuentas eliminables

- Alcance:
  - `bookings.viajero_id` y `reviews.viajero_id`: `drop not null` y FK recreada `on delete set null`
    (`bookings_viajero_id_fkey`, `reviews_viajero_id_fkey`).
  - `cancelar_reserva` (cuerpo de 0008) y `crear_intento_pago` (cuerpo de 0013) redefinidas cambiando solo `<>` por
    `is distinct from`.
  - `bloqueos_eliminacion_cuenta(p_user_id uuid) returns json`, solo `service_role`. Devuelve `{ eliminable, rol,
    reservas_activas: [codigo], reembolsos_en_curso: [codigo] }`. No se puede eliminar si hay:
    - rol distinto de `viajero`;
    - una reserva `confirmada` con `salida_at > now()`;
    - una `pendiente_pago` con `created_at + 30 min > now()`;
    - algún reembolso `pendiente` de sus reservas (OK-5).
  - `profiles_proteger_eliminacion` (before delete on `profiles`): con reservas activas lanza
    `CUENTA_CON_RESERVAS_ACTIVAS`.
- Archivos: `supabase/migrations/0022_cuenta_eliminable.sql`, `supabase/tests/0022_cuenta_eliminable.sql`, `README.md`.
- Pruebas primero:
  - Borrar de `auth.users` a un viajero con una reserva cancelada pagada, una completada con reseña y consentimientos:
    - funciona;
    - reservas, pagos, reembolsos e ítems de liquidación siguen ahí, con `viajero_id` null y los mismos montos;
    - la reseña queda anónima y el promedio del plan no cambia;
    - `consents` sin filas.
  - Con una confirmada futura → `CUENTA_CON_RESERVAS_ACTIVAS` y nada borrado.
  - `bloqueos_eliminacion_cuenta` para cada caso, y para una agencia.
  - `cancelar_reserva` y `crear_intento_pago` sobre una reserva anónima → `NO_ES_DUENO`.
  - `quienes_van` muestra «Viajero» para una reserva anónima.
  - La prueba de 0008 sigue verde.
- Hecho: las pruebas SQL 0002–0022 en verde en local.

### T7 Edge Function `cuenta-eliminar`

- Alcance: POST `{}` con el JWT del viajero.
  1. `rpc('bloqueos_eliminacion_cuenta')`: 403 `CUENTA_NO_ELIMINABLE` (agencia/admin) o 409 `CUENTA_CON_PENDIENTES` con
     `{ reservas_activas, reembolsos_en_curso }`.
  2. Storage: listar `profile-photos` con el prefijo `<uid>/` y borrar todo con la `service_role`.
  3. `DELETE /auth/v1/admin/users/<uid>`.
  4. 200 `{ eliminada: true }`.
  - Helpers nuevos en inglés: `_shared/admin.ts` (`listUserPhotos`, `removePhotos`, `deleteAuthUser`).
  - `supabaseContext()` en `runtime.ts` lee solo `SUPABASE_*`, sin la guardia de Wompi (D-g).
  - Códigos en `_shared/http.ts`.
- Archivos: `supabase/functions/cuenta-eliminar/index.ts`, `_shared/admin.ts`, `_shared/runtime.ts`, `_shared/http.ts`,
  `supabase/functions/_tests/test_pagos.py`, `README.md`.
- Pruebas primero (stack local):
  - Viajero desechable con avatar, una foto vieja `<uid>/x.jpg`, una reserva cancelada, una reseña y consentimientos →
    200:
    - sin usuario en Auth (GET admin → 404);
    - sin fila en `profiles` y sin objetos `<uid>/…`;
    - reserva con `viajero_id` null;
    - reseña anónima;
    - sin `consents`.
  - Con una reserva confirmada futura → 409, y **nada** borrado (ni la foto).
  - Agencia → 403; sin JWT → 401; segunda llamada con el mismo JWT → 401.
  - Con las llaves de Wompi de mentira (`WOMPI_ENV` inválido) sigue funcionando (no pasa por la guardia).
- Hecho: `test_pagos.py` en verde.

### T8 App: eliminar la cuenta

- Alcance:
  - `AuthRepository` recibe `edgeFunctions` por constructor (`composition/real-dependencies.ts`). Suma
    `deleteAccount()`: `callEdgeFunction(…, 'cuenta-eliminar', {})` y luego `signOut({ scope: 'local' })`.
  - `useDeleteAccountViewModel`:
    - fases `idle → confirming → deleting → done | blocked | error`;
    - los bloqueos se calculan con `bookings.myBookings()` para el texto (el servidor decide);
    - en `done` cancela los recordatorios (si T10).
  - `DeleteAccountSheet` (sobre `BottomSheet`):
    - título «¿Eliminar tu cuenta?»;
    - qué se borra: cuenta, nombre, teléfono, fecha de nacimiento, documento, foto y autorizaciones;
    - qué se conserva: «Tus reservas y pagos, sin tu nombre ni tus datos de contacto, porque la ley nos obliga a guardar
      los registros contables. Tus reseñas siguen publicadas como “Viajero”.» (según OK-5);
    - «No se puede deshacer.»;
    - escribir «ELIMINAR» habilita «Eliminar mi cuenta»;
    - si hay bloqueos: «Antes de eliminar tu cuenta, cancela o espera tu reserva DIV-… (Mis reservas).».
  - Perfil: botón de texto «Eliminar cuenta» (tono peligro) bajo «Cerrar sesión».
  - Al terminar, el login muestra «Eliminamos tu cuenta y tus datos personales.» (aviso entre pantallas, patrón de
    `features/bookings/between-screens.ts`).
  - `user-message.ts`: `CUENTA_CON_PENDIENTES`, `CUENTA_NO_ELIMINABLE`.
- Pruebas primero:
  - VM: bloqueos desde las reservas; no llama sin «ELIMINAR»; éxito cierra sesión; 409 → `blocked` con los códigos del
    servidor; error de red → `error` sin cerrar sesión. Usa `tests/support/fake-edge-functions.ts`.
  - Hoja: textos, botón deshabilitado, rol `dialog`.
  - Perfil: el botón existe.
  - `auth-repository.test`: llama la función y luego `signOut`.
- Hecho: en el dispositivo, una cuenta desechable con foto se elimina y vuelve al login; en el Supabase local no queda
  rastro de su foto ni de su usuario.

### T9 Textos legales

- Alcance:
  - El correo de OK-7 reemplaza «[correo de atención de datos personales por definir]» en los 3 párrafos de
    `apps/viajero/src/core/legal/legal-document.ts` y en `CONTACT` de `apps/panel/src/features/legal/model/legal.ts`.
  - «1. Responsable» con nombre o razón social, domicilio, dirección, correo y teléfono (art. 13 del Decreto 1377 de
    2013).
  - En `apps/viajero/src/features/legal/views/LegalView.tsx`, la nota «Borrador para el piloto académico» solo con
    `__DEV__` (como el panel con `import.meta.env.DEV`).
  - **Sin subir** `LEGAL_VERSION` (D-j).
  - Si OK-7 elige la v4, esta tarea crece: + 0,5 d, una migración que redefine `version_documentos_legales()` y R11.
- Pruebas primero:
  - `legal-document.test`: no queda «por definir» ni «[»; el responsable tiene correo y teléfono;
  - `legal.test.tsx` de la vista: en producción (`__DEV__ = false`) no aparece la nota;
  - panel `legal.test.ts`: los textos de la app y del panel coinciden y la versión es la misma.
- Hecho: ninguno de los dos clientes muestra marcadores; nadie vuelve a aceptar documentos.

### T10 Recordatorio local de salida (P3)

- Solo si OK-6 = sí y en el punto de control del jueves 3 de diciembre T1, T2, T4 y T5 van a tiempo.
- Alcance:
  - `npx expo install expo-notifications` (`~58.1.10`), con su plugin en `app.json` (`color: "#0E6E4F"` e ícono
    monocromo nuevo `assets/notification-icon.png`, 96×96, blanco sobre transparente).
  - `core/notifications/notification-scheduler.ts`: interfaz `NotificationScheduler` (`permission`, `requestPermission`,
    `scheduled(prefix)`, `schedule`, `cancel`). Implementaciones `ExpoNotificationScheduler` (canal Android `departures`
    «Recordatorios de salida») y `.web.ts` no-op.
  - Se inyecta en `Dependencies` como `notifications`.
  - `features/reminders/departure-reminders.ts`, puro:
    - `plannedReminders(bookings, now)` con la regla de D-i y `bogotaInstant`/`bogotaTimeText`;
    - título «Mañana sales: {título}»;
    - cuerpo «Salida {mié 2 dic, 06:00} (hora de Colombia) en {punto de encuentro}. Toca para ver tu reserva {código}.»;
    - `data: { bookingId }`;
    - `diffReminders(planned, scheduled)` → `{ toCancel, toSchedule }`.
  - `useDepartureReminderSync`, montado una vez con sesión: al arrancar y con `AppState` `active` (máx. cada 10 min). Al
    cerrar sesión y al eliminar la cuenta borra todos los `departure-*`.
  - Opt-in en la confirmación (`BookingConfirmationView`): tarjeta «¿Te recordamos el día anterior?» → `requestPermission`
    (Android 13+ `POST_NOTIFICATIONS`, iOS alerta). Solo aparece si el permiso está `undetermined`; si se niega, no se
    vuelve a pedir.
  - Al tocar la notificación (`addNotificationResponseReceivedListener` + `getLastNotificationResponseAsync` en frío) se
    abre `AppRoutes.reservaDetalle(bookingId)`.
  - Rebuild del dev build de Android (y el APK release en T12).
- Pruebas primero:
  - `departure-reminders.test.ts` con reloj fijo y `TZ` de otra zona:
    - 18:00 de Bogotá del día anterior;
    - una reserva hecha ese día a las 19:00 no tiene recordatorio;
    - pendientes, canceladas y salidas canceladas excluidas;
    - `diff` que cancela las sobrantes y no reprograma las iguales.
  - Hook con el planificador y las reservas falsas: sin permiso no hace nada; cerrar sesión borra todos.
  - Tarjeta de opt-in.
  - Adaptador con `jest.mock('expo-notifications')`.
- Hecho:
  - en el dispositivo, una reserva para pasado mañana deja programado su recordatorio (listado de depuración solo en
    `__DEV__`);
  - cancelarla lo quita;
  - una salida para mañana confirmada antes de las 18:00 avisa a las 18:00.

### T11 Base y funciones en local y en la nube

- Local:
  - `supabase migration up` (sin reset) con 0021 y 0022;
  - todas las pruebas SQL, `test_pagos.py` y `vectores_wompi.test.ts`.
- Nube, con OK-8:
  - `supabase db push --dry-run` y luego `push` (solo 0021 y 0022);
  - `supabase functions deploy salidas-cancelar cuenta-eliminar` (los secretos de Wompi sandbox ya existen);
  - comprobación con consultas de solo lectura: columnas, funciones y permisos.
- Hecho: el panel y la app locales apuntando a la nube cancelan una salida y eliminan una cuenta desechable.

### T12 Verificación y demo

- Recorrido en el dispositivo (APK release nuevo: el release lleva el JS adentro, así que hay que volver a generarlo
  aunque no cambie nada nativo) y en el panel:
  1. un viajero desechable reserva y paga en sandbox;
  2. la agencia demo cancela esa salida con un motivo;
  3. la app muestra «Salida cancelada», el motivo y el reembolso del 100 % aprobado, y la fecha ya no se ofrece;
  4. ayuda por WhatsApp con el código;
  5. eliminar la cuenta: primero bloqueada por otra reserva futura, luego eliminada;
  6. documentos legales sin marcadores;
  7. recordatorio, si entró T10.
- También: claro/oscuro, lector de pantalla en los avisos y las hojas nuevas, y web (WhatsApp abre una pestaña; no hay
  recordatorios).
- **Nunca se elimina `viajero@demo.com`**: la demo usa una cuenta desechable.
- Se anota todo en el Log.

### T13 Informe (usuario)

Lista para el Word/PDF:
- App del viajero: «Flutter» → «Expo SDK 58 + React Native 0.88 + TypeScript + Expo Router, MVVM con repositorios».
- Panel: «Svelte + Tailwind» → «React 19 + Vite 7 + Tailwind 4».
- Diagramas de arquitectura y capturas con el diseño «Niebla».
- La garantía de reembolso ya implementada (cancelación de salida por la agencia, 100 % en sandbox, descuento del
  anticipo).
- Ayuda por WhatsApp, eliminación de cuenta y recordatorio local (si entra).
- Sigue igual: pagos en modo de prueba. Lo de «Fuera de alcance» queda para el piloto extendido.

## Decisiones que necesitan OK del usuario

- OK-1 **Integrar `refactor/panel-ingles` en `main` hoy (T0)**, antes de tocar el panel.
  (a) Integrar y trabajar el panel en inglés.
  (b) Hacer T3 sobre el panel en español de `main` y dejar el renombre para después: choques en `features/plans` y
  `overview`, código inglés dentro de archivos en español, y la regla de `CLAUDE.md` que ni siquiera está en `main`.
  → Recomendación: **(a)**. Son 3 conflictos (texto legal v2 ↔ v3) y medio día.
  → **RESPUESTA (30 nov): (a)**, integrarlo primero.
- OK-2 **Número de WhatsApp Business** de Diverso (con indicativo, p. ej. 57 300 …), quién lo atiende y en qué horario.
  Va como constante en `diverso-config.ts` (D-h).
  - Si no llega a tiempo, T4 se entrega igual (probada con un número de prueba) y el botón no aparece hasta tenerlo.
  - Alternativa: variable `EXPO_PUBLIC_SUPPORT_WHATSAPP`, otra cosa que puede faltar en el build release.
  → Recomendación: constante.
- OK-3 **Quién cancela una salida y con qué reglas.**
  (a) La agencia dueña, desde el panel. El admin puede por el servidor (la misma función lo autoriza), pero sin pantalla
  propia: en un caso real se le pide a la agencia, o el orquestador llama la función.
  (b) Además, una pantalla de admin «Salidas de la agencia» (+1 a 1,5 d; no cabe sin recortar otra cosa).
  (c) Solo el admin: la agencia lo pide por WhatsApp.
  Reglas propuestas:
  - motivo obligatorio de 10 a 300 caracteres, que ven los viajeros;
  - solo antes de la hora de salida;
  - se cancelan todas las reservas vivas: las confirmadas con reembolso del 100 % y las pendientes sin cobro (un pago que
    llegue tarde se devuelve completo, H7);
  - la fecha no se reactiva;
  - sin reservas se sigue usando «Eliminar fecha».
  → Recomendación: **(a)** con esas reglas.
  → **RESPUESTA (30 nov): (a)** con esas reglas.
- OK-4 **Anticipo ya entregado cuando la agencia cancela** (devolución del anticipo).
  (A) Compensación automática con lo que ya existe (H5):
  - la siguiente liquidación semanal trae un `ajuste` = −anticipo;
  - si esa semana no alcanza, el saldo negativo queda `pendiente` y se absorbe en la siguiente (`saldo_anterior`);
  - sin penalidad;
  - Diverso adelanta el 100 % al viajero;
  - el admin puede bloquear anticipos a mano (`anticipo_bloqueado`).
  (B) A + bloqueo automático de anticipos a la agencia que cancela una salida que ya tenía anticipo, hasta que el admin
  lo levante.
  (C) La agencia no puede cancelar una salida con anticipo entregado; solo el admin (necesita OK-3 b).
  (D) A + una penalidad (p. ej. la comisión sobre lo cancelado): cambia los términos de agencias y obliga a subir la
  versión legal.
  → Recomendación: **(A)**. Cero código nuevo en liquidaciones. Hoy no se mueve dinero real, pero antes de operar con
  dinero real la regla tiene que estar en los términos de agencias (v4, R8), y queda el riesgo de una agencia que no
  vuelve a vender (R5).
  → **RESPUESTA (30 nov): (A)**, compensación automática sin penalidad.
- OK-5 **Eliminar la cuenta con reservas próximas, y qué se conserva.**
  (A) Bloquear mientras haya:
  - una confirmada que no ha salido;
  - una pendiente de pago vigente;
  - un reembolso en curso.
  El viajero cancela con su política o espera el viaje.
  (B) Cancelar solas las reservas futuras con su política: puede perder dinero sin darse cuenta.
  (C) Permitir y dejar la reserva anónima: la agencia y Diverso pierden el contacto y el viajero su código.
  Qué se conserva:
  - reservas, pagos, reembolsos y liquidaciones, anónimos (`viajero_id` null), por deber contable. El plazo lo confirma
    el abogado; p. ej. 10 años, art. 28 de la Ley 962 de 2005;
  - consentimientos: se borran (hoy caen en cascada; R7);
  - reseñas: (i) siguen publicadas como «Viajero», o (ii) se borran y el promedio del plan se recalcula.
  → Recomendación: **(A)** y reseñas **(i)**: no cambian calificaciones ya mostradas; la hoja lo dice antes de confirmar.
  → **RESPUESTA (30 nov): (A) y reseñas (i).**
- OK-6 **Recordatorio local de salida (T10).**
  (A) Incluirlo como P3 y decidir el jueves 3 en el punto de control. Costo:
  - 3 días-persona;
  - una dependencia nativa (`expo-notifications ~58.1.10`);
  - reconstruir el dev build y el APK;
  - pedir permiso en Android 13+.
  Regla: 18:00 (Bogotá) del día anterior. Limitación honesta: si la agencia cancela y el viajero no abre la app antes de
  esa hora, el recordatorio suena igual (al tocarlo, la app muestra «Salida cancelada»).
  (B) Dejarlo para el piloto extendido, con el push remoto.
  → Recomendación: **(A)** condicionado. Si cualquier P1 se atrasa, se cae primero.
  → **RESPUESTA (30 nov): (B)**, queda para el piloto ampliado junto con el push remoto. T10 sale del alcance y el
  calendario pierde sus filas: la estimación queda en **15,5 días-persona** frente a 18 de capacidad.
- OK-7 **Datos legales.** Hace falta:
  - correo de atención de datos personales;
  - responsable: nombre o razón social, y NIT o cédula si se publica;
  - domicilio y dirección;
  - teléfono (puede ser el WhatsApp de OK-2).
  Versión:
  (A) No subir `v3-2026-11`: son datos de identificación que faltaban, sin cambio de fondo (D-j). La nota de borrador
  queda solo en desarrollo; garantía, anticipo, eliminación y WhatsApp se juntan para una v4 con el abogado.
  (B) Subir a v4 ahora con todo eso. Viajeros y agencias vuelven a aceptar; hay que tocar 3 lugares, hacer una migración
  y desplegar app, panel y nube juntos (R11 del rediseño).
  → Recomendación: **(A)**.
- OK-8 **Nube:** aplicar 0021 y 0022 al proyecto de la nube y desplegar `salidas-cancelar` y `cuenta-eliminar` (T11),
  solo con las pruebas locales en verde y con `--dry-run` antes.
  → Recomendación: **sí, el jueves 10 de diciembre**. Son cambios aditivos: la app y el panel de `main` siguen
  funcionando.
- OK-9 **Cómo se entera el viajero de que su salida se canceló.**
  (A) Por el estado en la app (Mis reservas y detalle), y además el equipo Diverso le escribe por WhatsApp (el admin ve
  nombre y teléfono). ¿Quién lo hace?
  (B) Correo automático: fuera de alcance por tiempo.
  (C) Solo el estado en la app.
  → Recomendación: **(A)**.

## Calendario

| Día | Dev A | Dev B | Orquestador / usuario |
|---|---|---|---|
| Lun 30 nov | T0 (mañana) · T1: pruebas SQL primero | T4: `support-link` y pruebas | Revisa el plan · el usuario responde OK-1…OK-9 |
| Mar 1 dic | T1 | T4 cierra · T5: modelos y formato | — |
| Mié 2 dic | T1 cierra (SQL en verde en local) · T2 | T5: tarjeta, detalle, catálogo | Revisa T1 |
| Jue 3 dic | T2 | T5 cierra · T3 (con el doble de `functions.invoke`) | **Punto de control**: ¿entra T10? |
| Vie 4 dic | T2 cierra · T6 | T3 | Revisa T2 y T5 |
| Sáb 5 – Dom 6 | colchón | colchón | — |
| Lun 7 dic | T6 cierra · T7 | T3 cierra (de punta a punta en local) · T8 | Revisa T3 |
| Mar 8 dic | festivo | festivo | — |
| Mié 9 dic | T7 cierra · T10 (si entra) | T8 cierra · T9 (si llegó OK-7) | T11 en local |
| Jue 10 dic | T10 | T10 (opt-in y vista) o colchón | T11 en la nube (OK-8) · rebuild del dev build si T10 |
| Vie 11 dic | T12 | T12 | T12 · **congelamiento 18:00** |
| Sáb 12 dic | — | — | APK release, guion de la demo, ensayo · el usuario cierra T13 |
| Dom 13 dic | entrega | | |

Estimación:

| | Dev A | Dev B | Orquestador | Total |
|---|---|---|---|---|
| Imprescindible (T0–T9, T11–T12) | 6 (T0, T1, T2, T6, T7) + 1 (T12) | 7 (T3, T4, T5, T8, T9) + 1 (T12) | 0,5 (T11) | **15,5 días-persona** |
| Con el recordatorio (T10) | + 2 | + 1 | | **18,5 días-persona** |

- La capacidad es de 18 días-persona en días hábiles (2 × 9). Sin T10 quedan ~2,5 de colchón, más los fines de semana.
  **Con T10 no cabe en días hábiles**: el plan queda en cero colchón y depende de que nada se atrase o de trabajar un
  fin de semana. Por eso T10 es P3 y se decide el jueves 3.
- Si algo se atrasa, se recorta en este orden:
  1. T10;
  2. la marca «Cancelada» del Resumen del panel (T3);
  3. el aviso de eliminación en el login (T8).
- Nunca se recortan T1–T5: son la promesa del informe.

## Riesgos

- R1 **Integración del panel (H12)**: sin T0, T3 choca con 383 archivos renombrados. Si la resolución de `legal.ts` mezcla
  v2 y v3, las agencias quedan trabadas en `VERSION_DESACTUALIZADA`. La prueba del panel que compara textos con la app lo
  detecta.
- R2 **Concurrencia**: si una agencia cancela mientras un viajero cancela o reserva la misma fecha, puede haber esperas o
  un deadlock. Mitigación: el orden de bloqueo de D-c, el mismo de las funciones actuales. Si Postgres aborta una, la
  función responde 500 y reintentar es seguro (idempotente).
- R3 **Reembolsos en sandbox**:
  - según el medio de pago, Wompi puede responder asíncrono (`pendiente`) o rechazar;
  - un reembolso `rechazado` no revierte el anticipo ni deja retención (H5): el dinero queda «en el aire» y hay que
    resolverlo a mano;
  - no hay pantalla de reembolsos para el admin ni reintento automático.
  Mitigación: «Reintentar reembolsos» en el panel; el viajero ve el estado y tiene WhatsApp.
- R4 **Tiempo de la Edge Function**: con 40 reservas y Wompi lento, una sola llamada puede no alcanzar. Mitigación:
  paralelismo de 3, presupuesto de 60 s, el resto queda pendiente y se reanuda.
- R5 **Riesgo de crédito**: con OK-4 (A), si la agencia no vuelve a vender, el saldo negativo nunca se absorbe y Diverso
  pierde el anticipo. Hoy no hay dinero real. Antes de operar con dinero real hace falta la regla en los términos de
  agencias y quizá la opción B.
- R6 **Aviso al viajero**: no hay push remoto ni correo; el viajero se entera al abrir la app o por el WhatsApp de
  Diverso (OK-9). Con T10, un recordatorio puede sonar para una salida ya cancelada si el viajero no abrió la app.
- R7 **Eliminación**:
  - hay una carrera mínima entre la revisión de bloqueos y el borrado; la guardia en `profiles` la cierra para reservas
    activas;
  - los consentimientos se borran en cascada: la prueba de la autorización de los datos que se conservan anónimos se
    pierde (a revisar con el abogado);
  - el plazo de conservación contable está por confirmar;
  - el orden de despliegue: si la app con T8 llega a la nube antes que 0022, GoTrue falla con «Database error deleting
    user». T11 va antes del APK.
- R8 **Legal**:
  - la revisión del abogado está fuera de alcance;
  - WhatsApp (Meta) como canal es un tercero que la política no nombra;
  - garantía, devolución del anticipo y eliminación desde la app van en la v4 antes del dinero real;
  - T9 depende de que el usuario entregue los datos de OK-7. Si no llegan, los marcadores siguen y solo cambia la nota de
    borrador.
- R9 **`expo-notifications`**:
  - módulo nativo: dev build y APK nuevos;
  - en Android 12+ el disparador de fecha puede ser inexacto sin el permiso de alarmas exactas: unos minutos de
    diferencia son aceptables, hay que verlo en el dispositivo;
  - permiso en Android 13+;
  - sin ícono monocromo, Android muestra un cuadrado;
  - no funciona en web (no-op).
- R10 **Clientes viejos contra la base nueva**: los cambios son aditivos. La app de `main` muestra una salida cancelada
  como «Cancelada» con su línea de reembolso (aceptable), y el panel de `main` no ve el estado nuevo.
- R11 **Nombres mixtos**: `_shared` de las Edge Functions sigue en español (deuda conocida, D-k); el código nuevo va en
  inglés.
- R12 **Misma fecha**: por `unique (plan_id, fecha)`, una agencia que canceló el sábado no puede volver a ofrecer ese
  sábado en el mismo plan. Es raro; si pasa, se crea en otro plan o se resuelve después.
- R13 **Calendario**: 15,5 de 18 días-persona sin T10. El festivo del 8 de diciembre parte la segunda semana, y las
  revisiones del orquestador y las respuestas a los OK están en el camino crítico (OK-1, OK-3 y OK-4 bloquean el lunes).
- R14 **Datos de la demo**: nunca eliminar `viajero@demo.com` ni cancelar salidas del seed que otros recorridos usan. La
  demo usa una cuenta y una salida desechables.
- R15 **Métricas**: `supabase/metricas/primera_reserva_30_dias.sql` cruza `bookings.viajero_id` con `profiles`. Las
  reservas anónimas salen de esa métrica (correcto, pero cambia los números históricos).

## Log

- L1 (T0, 30 nov; orquestador). `refactor/panel-ingles` existía solo en local, 29 commits adelante y 208 atrás de
  `main`. Se trabajó en `refactor/panel-ingles-merge` (la rama original está abierta en el checkout principal y no se
  tocó): `git merge origin/main` dio 3 conflictos, los únicos 3 archivos del panel que `main` cambió desde la base (el
  modelo legal y sus dos pruebas: la rama renombró los identificadores, `main` pasó el texto a `v3-2026-11`). Se
  resolvieron aplicando los mismos renombres de la rama (9 identificadores y 4 claves, con límites de palabra) sobre
  el texto v3 de `main`; el diff contra la versión en inglés solo muestra los párrafos nuevos y la renumeración. El
  bloque de pruebas «política de datos (OK-9)» de `main` se portó con `texts`/`read`/`MOBILE`/`DOCUMENTS`. Fuera del
  panel el merge solo suma `CLAUDE.md`, una línea del `README` y `odd/tasks/renombre-ingles-panel.md`. Verificación:
  `npx tsc --noEmit` del panel limpio (el `tsconfig` incluye `src` y `tests`) y `npx vitest run` 80 archivos y 1113
  pruebas en verde. Merge 86c18ca, pusheado como `refactor/panel-ingles-merge` (cuenta `nuthelk` de `gh` en el mismo
  comando) y PR #5 a `main`; traído a esta rama en 76d53e6. Cuando el PR se mergee, la rama local
  `refactor/panel-ingles` queda atrás: se puede borrar.
- L2 (T1, 30 nov; dev A). `supabase/migrations/0021_salida_cancelada.sql` + `supabase/tests/0021_salida_cancelada.sql`
  (pruebas primero: fallaron por la columna inexistente y luego pasaron), commit baf4b7b. Se siguió D-a…D-c tal cual.
  - Construido:
    - `plan_dates`: `cancelada_at`, `cancelada_por` (FK a `profiles`, `on delete set null`), `motivo_cancelacion` y el
      check `plan_dates_cancelacion_completa`. `bookings`: `cancelacion_origen` (check
      `bookings_cancelacion_origen_check`: `viajero`, `vencimiento`, `salida_cancelada`) y `motivo_cancelacion`.
    - Guardia `plan_dates_proteger_cancelacion` (disparador `plan_dates_cancelacion_protegida`, before insert or
      update, security invoker): con `current_user` `authenticated` **o `anon`** lanza `NO_AUTORIZADO` si se ponen,
      cambian o quitan las 3 columnas (también al insertar) y `FECHA_CANCELADA` en cualquier otro update de una fecha
      cancelada. Las funciones security definer, `service_role` y el dashboard no pasan por ella.
    - `cancelar_salida`, `vista_previa_cancelar_salida` y `create_booking` (cuerpo de 0012 + `pd.cancelada_at is null`
      en el update condicional y `FECHA_CANCELADA` en el diagnóstico, después de `AGENCIA_NO_HABILITADA` y antes de
      `FECHA_PASADA`). Permisos explícitos: `cancelar_salida` solo `service_role`; la vista previa solo
      `authenticated` (revocada también a `service_role`, como `quienes_van`: sin sesión no hay a quién autorizar);
      la guardia sin EXECUTE para la API; `create_booking` como en 0012.
    - RLS sin cambios: `plan_dates_select_visible` sigue igual a propósito (el viajero con una reserva en la fecha
      cancelada tiene que seguir viéndola). Ocultar las canceladas del catálogo es de T5 (consulta + modelo).
  - Contrato para T2 (`salidas-cancelar`):
    - `rpc('cancelar_salida', { p_plan_date_id, p_actor_id, p_motivo })` → `{ plan_date_id, ya_cancelada, motivo,
      reservas, personas, total_reembolso, reembolsos: [{ refund_id, booking_codigo, monto, estado }] }`.
    - Diferencia con el plan: `reembolsos` trae **todos** los reembolsos de la cancelación (origen `cancelacion` de
      las reservas `salida_cancelada`), en la primera llamada y en los reintentos, con su estado; la función procesa
      los `pendiente` con `procesarReembolso` y puede contar aprobados/pendientes/rechazados. `reservas`, `personas` y
      `total_reembolso` (Σ de esos reembolsos, cualquier estado) también se calculan siempre sobre lo que canceló la
      salida. Se suma `motivo` (el guardado; en un reintento el nuevo se ignora).
    - Errores (texto exacto de la excepción): `FECHA_NO_EXISTE`, `NO_AUTORIZADO` (actor que no es admin ni dueño, o
      null), `MOTIVO_INVALIDO` (recortado fuera de 10–300, o null; solo en la primera llamada), `FECHA_YA_SALIO`
      (fecha + `hora_salida` Bogotá `<= now()` o una reserva viva con `salida_at <= now()`; solo en la primera
      llamada). Fuera de `service_role`: `permission denied for function cancelar_salida`.
    - Reintento: con la fecha ya cancelada no valida motivo (acepta null) ni salida: un reintento después de la fecha
      sigue reanudando reembolsos. Sigue exigiendo admin o dueña.
    - Reembolso de una pagada: `monto` = `payments.monto` del pago `aprobado`, `porcentaje` 100, `origen`
      `cancelacion`, referencia `RF-<codigo>`, motivo «La agencia canceló la salida: reembolso del 100 %»; Wompi →
      `pendiente` (el pago sigue `aprobado` hasta `registrar_resultado_reembolso`); simulado → `aprobado` y pago
      `reembolsado`. Las pendientes: sin reembolso, intentos `pendiente` → `expirado`. Los reembolsos `pago_tardio`
      (H7) no vienen en la respuesta: los siguen procesando el webhook y `pagos-verificar`.
    - Una fecha sin reservas también se cancela (`reservas = 0`, `reembolsos = []`): el servidor no lo impide.
  - Contrato para T3 (panel):
    - `rpc('vista_previa_cancelar_salida', { p_plan_date_id })` → `{ plan_date_id, fecha, hora_salida ("HH:MM:SS"),
      ya_partio, cancelada, cancelada_at, motivo, viajeros: [{ codigo, nombre_corto, pax, estado, monto_pagado,
      reembolso_estado }], personas, total_reembolso, anticipo_entregado }`. Antes de cancelar lista las reservas
      vivas; después, las que canceló la salida. `monto_pagado` = pago `aprobado` o `reembolsado` (0 si no pagó);
      `reembolso_estado` = estado del reembolso `cancelacion` o null; `total_reembolso` = Σ `monto_pagado`.
      Errores: `FECHA_NO_EXISTE`, `NO_AUTORIZADO`. Se suman `plan_date_id` y `cancelada_at` al shape del plan.
    - Escrituras directas sobre `plan_dates`: `FECHA_CANCELADA` al editar una fecha cancelada (cupos, fecha…) y
      `NO_AUTORIZADO` si se tocan las columnas de cancelación. Una fecha cancelada con reservas no se borra (FK
      `bookings_plan_date_id_fkey`); una cancelada sin reservas sí (la guardia es de insert/update, como en D-a).
    - Los cupos de la fecha cancelada vuelven (`least(cupo_total, cupo_disponible + Σ pax)`): `cupo_total −
      cupo_disponible` queda en 0 tras cancelar.
  - Contrato para T5 (app): columnas `plan_dates.cancelada_at`/`motivo_cancelacion` y
    `bookings.cancelacion_origen`/`motivo_cancelacion` (legibles con los permisos de siempre); `create_booking` →
    `FECHA_CANCELADA`. `cancelar_reserva` sobre una reserva que canceló la agencia: pagada → `ya_cancelada` con el
    mismo reembolso (no duplica); pendiente → `ESTADO_INVALIDO`. Como los cupos vuelven, una app sin T5 mostraría la
    fecha cancelada como disponible: `create_booking` la rechaza igual (R10).
  - Pruebas: `supabase/tests/0021_salida_cancelada.sql`, 90 aserciones: estructura y permisos; autorización (dueña,
    admin, agencia con RNT vencido, otra agencia, agencia pendiente, viajero, actor nulo o inexistente,
    `authenticated` y `anon` sin EXECUTE); motivo 9/10/300/301 y recortado; salida partida hace 1 min, justo ahora y
    por `salida_at` congelada, y a 1 min todavía se puede; efectos sobre 2 confirmadas (Wompi y simulado) + 1
    pendiente + 1 cancelada antes por el viajero (intacta); cupos con tope y sin tope; idempotencia (motivo
    inválido ignorado, sin filas nuevas, tras aprobar el reembolso, después de la fecha); `create_booking` →
    `FECHA_CANCELADA` sin efectos y PRESERVE de sus otros errores; guardia (poner, cambiar, quitar, insertar
    cancelada, editar cupos o fecha de una cancelada) y PRESERVE de las escrituras normales; checks; vista previa
    (números, nombre corto, sin teléfono/correo/id, `ya_partio`, anticipo sin la liquidación anulada); liquidaciones
    (`candidatos_semana` da `ajuste` = −anticipo y ninguna retención); H7 (pago tardío → `pago_tardio` del 100 %);
    PRESERVE de la cancelación del viajero. `supabase db reset` + `supabase test db`: 20 archivos (0002–0021) en
    verde, sin cambiar las pruebas viejas.
  - Concurrencia (D-c), probada a mano con dos sesiones de `psql` (no cabe en una prueba de una sola transacción):
    con `cancelar_salida` sin confirmar, `create_booking` esperó y, tras el commit, dio `FECHA_CANCELADA`; con
    `create_booking` sin confirmar, `cancelar_salida` esperó la fila de la fecha y su reserva nueva entró en la
    cancelación (2 reservas, 5 personas, cupos de vuelta a 10). Después se hizo `db reset` para no dejar esos datos.
  - Desvíos del plan:
    - El `README.md` (tablas de migraciones y conteo de pruebas) **no se actualizó**: en esta tarea solo se podían
      tocar la migración, su prueba y este plan, porque otro desarrollador trabajaba en el mismo worktree. Queda para
      el orquestador o para T2.
    - Se usó `supabase db reset` (local) por indicación del orquestador; el plan decía «sin db reset».
- L3 (T4, 30 nov; dev B). Ayuda por WhatsApp en la app (D-h, OK-2). Pruebas primero: 41 fallaron por lo que faltaba
  y luego pasaron. Commits 27bfa5a (número y enlace), f816571 (`MONTO_NO_COINCIDE`) y fd2fef2 (Perfil y detalle).
  - Construido:
    - `core/config/diverso-config.ts`: la constante `SUPPORT_WHATSAPP`, **`null` hasta que llegue OK-2**, y
      `whatsAppNumber(raw)`, el único lugar que valida y normaliza. Quita `+`, espacios, guiones, puntos y paréntesis
      y exige `57` + 10 dígitos de un celular (3…) o un fijo (60…); si no, null. `DiversoConfig.supportWhatsApp` es
      el número normalizado o null. Una prueba de `diverso-config.test` falla si la constante se escribe mal.
    - `Dependencies.supportWhatsApp`: en la app sale de `diversoConfig`; `testDependencies` lo deja en null y cada
      prueba de ayuda pasa un número de prueba. Así ninguna prueba depende del número real: se corrió la suite completa
      con un número puesto y siguió verde.
    - `features/support/`:
      - `support-link.ts`, puro: `whatsAppUrl`, `generalHelpMessage`, `bookingHelpMessage`, `displayPhone` y
        `chatFailedMessage`;
      - `open-support-chat.ts`: `Linking.openURL` de `react-native`, sin `canOpenURL`; si rechaza, el snackbar;
      - `use-support-whatsapp.ts`: la regla de visibilidad (número válido o nada).
    - `booking-format.ts`: `departureDayText` («mié 2 dic», día de Bogotá); `departureText` lo reutiliza.
    - Perfil: sección «Ayuda» entre «Confianza» y «Documentos legales». Es una fila en tarjeta interna con tokens que
      ya existían: el círculo de «Información básica» con `message-circle`, el título 15/700, la línea 12/600
      `muted`, `external-link` al final (se abre fuera de la app) y 44 de alto como mínimo.
    - Detalle: botón de texto con `message-circle` al final de la tarjeta de datos, con el ícono alineado con los de
      las filas. También sale en una reserva cancelada, que no tiene barra.
    - Íconos nuevos de Feather: `message-circle` y `external-link`.
    - `apps/viajero/README.md`: «Ayuda por WhatsApp», cómo poner el número.
  - Textos:
    - Perfil: «Ayuda», «Escríbenos por WhatsApp» y «Te responde una persona del equipo Diverso».
    - Detalle: «¿Necesitas ayuda con esta reserva?».
    - Mensaje general: «Hola, Diverso. Necesito ayuda con la app.».
    - Mensaje de una reserva: «Hola, Diverso. Necesito ayuda con mi reserva DIV-AB12CD34 (Fin de semana en Guatapé,
      dom 29 nov).». Si falta el plan o la salida se omite; el código va siempre. Nunca nombre, correo, documento,
      teléfono, referencia de pago ni agencia.
    - Si no abre: «No pudimos abrir WhatsApp. Escríbenos al +57 300 123 4567.».
    - `MONTO_NO_COINCIDE`: con número, «… Escríbenos por WhatsApp (Perfil › Ayuda) con tu referencia.»; sin número
      sigue «… Contacta a soporte con tu referencia.».
    - Lector de pantalla, rol `button`:
      - Perfil: nombre «Escríbenos por WhatsApp, te responde una persona del equipo Diverso» y pista «Abre WhatsApp»;
      - detalle: nombre «¿Necesitas ayuda con esta reserva? Escríbenos por WhatsApp» y pista «Abre WhatsApp con tu
        código de reserva».
  - Desvíos del plan:
    - `SUPPORT_WHATSAPP` vale `null`, no `''`, mientras no haya número.
    - El aviso no tiene «Copiar»: el `Snackbar` Niebla no tiene acción y no se inventó una. Da el número completo y
      dura 3,8 s.
    - El nombre accesible empieza por el texto visible, en vez de «Escribir a Diverso por WhatsApp» (WCAG 2.5.3: quien
      usa control por voz dice lo que ve).
    - El texto se codifica con `encodeURIComponent` más `! ' ( ) *`, con el espacio como `%20` (no `+`).
    - `MONTO_NO_COINCIDE` nombra Perfil › Ayuda solo si hay número; si no, mandaría a una sección que no se ve.
    - Solo se aceptan números de Colombia (57). Otro país obliga a cambiar `whatsAppNumber` y `displayPhone`.
    - El `README.md` de la raíz (la tabla de funciones de la app) **no se tocó**: en esta tarea solo se podía tocar
      `apps/viajero` y este plan. Queda para el orquestador.
  - Pruebas:
    - `npx tsc --noEmit` limpio.
    - `npx jest` dos veces seguidas: 177 archivos y 2542 pruebas en verde, 6 omitidas (la integración contra Supabase
      local), sin el aviso de un worker que no termina.
    - Nuevas o ampliadas:
      - `support-link.test`: el enlace; tildes, eñes, espacios, paréntesis y signos codificados; sin «+»; sin número
        → null; los mensajes sin datos de la persona; el número para leer;
      - `diverso-config.test`: `whatsAppNumber` con números válidos e inválidos, y la constante null o válida;
      - `booking-format.test`: `departureDayText`;
      - `diverso-error.test`: `MONTO_NO_COINCIDE` con número y sin número;
      - Perfil: con número, sin número y con un número sin indicativo; tocar llama `openURL` con la URL; si
        `openURL` rechaza, el aviso con el número sobre la barra flotante (112);
      - diseño del Perfil en claro y en oscuro;
      - detalle: el botón, sin número, tocar con el código en el mensaje, en una cancelada, si `openURL` rechaza y en
        oscuro;
      - composición e íconos.
  - Para verificar en el dispositivo. Hoy no aparece nada: hay que poner un número en `SUPPORT_WHATSAPP` (uno propio
    de prueba hasta que llegue OK-2), recargar el JS y comprobar:
    1. Perfil › Ayuda abre WhatsApp, o el navegador si no está instalado, en el chat de ese número con «Hola, Diverso.
       Necesito ayuda con la app.» escrito.
    2. En el detalle de una reserva, «¿Necesitas ayuda con esta reserva?» abre el chat con el código, el plan y el día.
    3. En claro y en oscuro, la fila y el botón toman los colores del tema, y el ícono del botón queda alineado con
       los de las filas.
    4. TalkBack lee el nombre y la pista de la fila y del botón.
    5. En web se abre `wa.me` en una pestaña nueva (WhatsApp Web).
    6. Sin número, como está hoy, Perfil no tiene «Ayuda» y el detalle no tiene el botón.
    No hay cambios nativos: el dev build sirve. El APK release sí hay que regenerarlo (T12).
  - Pendiente:
    - OK-2: el número real, quién atiende y en qué horario. Cuando llegue es una línea en `SUPPORT_WHATSAPP`.
    - T5: el botón del aviso «La agencia canceló esta salida» usa `openSupportChat` + `bookingHelpMessage`.
- L4 (T2, 30 nov; dev A). Edge Function `supabase/functions/salidas-cancelar` (D-d, OK-3 a, OK-4 A). Pruebas
  primero: antes de la función, las HTTP nuevas que se corrieron (dueña, 401 y 403) fallaron con 404 «Function not
  found», y la de Node por el módulo inexistente; luego pasaron todas. Commit 70e7529. Sin `db reset` ni nube.
  - Construido:
    - `salidas-cancelar/index.ts` (código en inglés), igual que `reservas-cancelar`: `exigirPost` → `contexto()` (la
      guardia de solo modo prueba, antes que nada) → `usuarioDesdeJwt` → cuerpo → `rpc('cancelar_salida',
      { p_plan_date_id, p_actor_id: <id del JWT>, p_motivo })` → `procesarReembolso` para cada `pendiente`. El actor
      sale siempre del JWT: un `p_actor_id` o `actor_id` en el cuerpo se ignora (probado).
    - `_shared/refund-batch.ts` (nuevo, en inglés y sin Deno): `settleRefunds` procesa los `pendiente` de a 3, no
      empieza ninguno pasados 60 s, y uno que lanza queda `pendiente` sin detener a los demás. `countRefundsByStatus`
      da los contadores.
    - `_shared/db.ts` (`ERRORES_SQL`) y `_shared/http.ts` (`MENSAJES`): `NO_AUTORIZADO` 403, `FECHA_NO_EXISTE` 404,
      `FECHA_YA_SALIO` 409 y `MOTIVO_INVALIDO` 400, como pedía el plan (400 como `SOLICITUD_INVALIDA`, 409 como
      `RESERVA_YA_SALIO`; ninguna función usa 422). Las RPC que llaman las otras funciones no lanzan esos códigos:
      no les cambia nada.
    - `_tests/mock_wompi.py`: `refund_force: "unavailable"` responde 503 a los reembolsos (Wompi caído) y
      `refund_force_tx: { <transaction_id>: … }` fuerza el desenlace de una sola transacción. Lo anterior no cambia.
    - `_tests/test_pagos.py`: `Datos.agency` (agencia desechable verificada, RNT hasta 2099, con su dueña),
      `Datos.admin` (`profiles.rol = 'admin'`), `Datos.departure` + `Datos.book` (lo que hacía `reserva`, que ahora
      los usa). Las pruebas de la salida no usan cuentas demo ni salidas del seed (R14).
    - `README.md`: función nueva, migración 0021 (pendiente de T1), RPC `cancelar_salida` y
      `vista_previa_cancelar_salida`, guardia (cinco funciones), conteos y la lista de archivos SQL.
  - API para T3 (`supabase.functions.invoke('salidas-cancelar', { body })`):
    - POST `{ plan_date_id: uuid, motivo?: string | null }` con el JWT de la dueña o del admin.
      - `motivo` es obligatorio la primera vez: de 10 a 300 caracteres una vez recortado; lo ven los viajeros.
      - En «Reintentar reembolsos» se puede omitir, mandar `null` o mandar el guardado: se ignora.
    - 200 `{ plan_date_id, ya_cancelada, motivo, reservas, personas, total_reembolso, reembolsos: { aprobados,
      pendientes, rechazados }, detalle_reembolsos: [{ refund_id, booking_codigo, monto, estado }] }`.
      - `ya_cancelada` es false la primera vez y true en los reintentos. `motivo` es el guardado, ya recortado.
      - `reservas` y `personas` son las que canceló la salida (pagadas y sin pagar). `total_reembolso` es la suma de
        los reembolsos de la cancelación, en cualquier estado.
      - `reembolsos` cuenta los estados DESPUÉS de procesar. `detalle_reembolsos` trae todos los de la cancelación
        (no los `pago_tardio`, H7), cada uno con su `estado`:
        - `aprobado`;
        - `pendiente`: Wompi no respondió, quedó asíncrono o no alcanzó el tiempo; se reintenta;
        - `rechazado`: Wompi lo rechazó; reintentar no lo arregla, se resuelve a mano (R3).
      - «N reembolsos hechos, M pendientes — Reintentar» = `aprobados` y `pendientes`. Mostrar «Reintentar» solo si
        `pendientes > 0`.
      - Una salida sin pagos: `detalle_reembolsos: []` y contadores en 0. Sin reservas, `reservas` también es 0.
    - Errores `{ error, mensaje }`, siempre con CORS:
      - 400 `SOLICITUD_INVALIDA`: cuerpo que no es JSON, `plan_date_id` que no es UUID o `motivo` que no es texto.
      - 400 `MOTIVO_INVALIDO`.
      - 401: sin cabecera o con un token inválido lo corta el gateway (`verify_jwt`) con su propio cuerpo; con la
        llave anónima, `NO_AUTENTICADO`.
      - 403 `NO_AUTORIZADO`: otra agencia, o un viajero aunque tenga reserva en esa fecha.
      - 404 `FECHA_NO_EXISTE`.
      - 409 `FECHA_YA_SALIO`.
      - 405 `METODO_NO_PERMITIDO`, 503 `SOLO_MODO_PRUEBA`.
      - 500 `ERROR_INTERNO`, p. ej. un deadlock (R2): reintentar es seguro.
      - `MOTIVO_INVALIDO` y `FECHA_YA_SALIO` solo salen en la primera llamada.
    - Tiempo: hasta ~60 s empezando reembolsos, más lo que tarde el último (cada llamada a Wompi tiene un tope de
      15 s). Con el Wompi falso responde en menos de 1 s.
  - Pruebas:
    - `python -I -B supabase/functions/_tests/test_pagos.py`: 51 en verde (43 + 8). Las nuevas:
      - la dueña cancela 2 pagadas + 1 sin pagar: totales, detalle, fecha, reservas, reembolsos del 100 % y pagos
        `reembolsado`; la sin pagar, sin reembolso y con el intento `expirado`. Su pago tardío da un `pago_tardio` del
        100 % que no entra en la respuesta. El reintento sin motivo no crea filas ni pide nada a Wompi;
      - el admin cancela;
      - otra agencia, un viajero y uno con reserva en la fecha → 403 sin efectos;
      - sin sesión → 401 sin efectos;
      - validación: UUID, cuerpo, motivo sin texto, nulo, corto, recortado corto o de 301 → 400; fecha que no existe
        → 404; GET → 405; 300 recortados sí valen;
      - salida partida → 409;
      - Wompi caído: 200 con `pendientes = 2`; al volver, el reintento los aprueba y otro, con el motivo guardado, no
        pide nada nuevo;
      - de 3 reembolsos, uno rechazado y uno caído: 200 con 1/1/1; el reintento pide solo el caído.
      - Ampliadas: el preflight (y el CORS de la respuesta) desde el origen del panel, y la guardia de solo modo
        prueba con `salidas-cancelar`.
    - `node --test supabase/functions/_tests/refund_batch.test.ts`: 4 en verde (de a 3, uno que lanza, el
      presupuesto y los contadores). `vectores_wompi.test.ts`: 14, sigue en verde.
    - `supabase test db`: 20 archivos en verde (no se tocó SQL).
    - Tipos: no hay `deno` en la máquina. Se pasó el `tsc --strict` del panel, con `Deno` declarado aparte, sobre
      `salidas-cancelar` y `reservas-cancelar`: limpio.
    - Al terminar no quedan agencias, usuarios, planes ni fechas canceladas de prueba en la base local.
  - Para T11:
    - 0021 en la nube ANTES que la función: sin `cancelar_salida`, PostgREST da 404 y la función responde 500.
    - `supabase functions deploy salidas-cancelar`. `verify_jwt` queda en `true`, el valor por defecto, igual que
      `reservas-cancelar`: no lleva entrada en `config.toml` (solo `pagos-webhook` la apaga).
    - Secretos: los mismos de las otras funciones, ya cargados (`WOMPI_ENV=sandbox`, `WOMPI_API_URL`,
      `WOMPI_CHECKOUT_URL` y las 4 llaves de prueba). `SUPABASE_URL`, `SUPABASE_ANON_KEY` y
      `SUPABASE_SERVICE_ROLE_KEY` los pone la plataforma. La guardia exige todas las variables de Wompi aunque esta
      función no use el checkout: si falta una, 503.
    - Las demás funciones no hace falta redesplegarlas: los cambios de `_shared` solo suman códigos de error.
    - Probar en la nube con una salida desechable, nunca con una del seed (R14).
  - Desvíos del plan:
    - La respuesta suma `detalle_reembolsos` (el estado de cada reembolso, pedido por el orquestador), y
      `plan_date_id` y `motivo` de la SQL, a lo que pedía el plan.
    - `motivo` puede faltar o ser `null` (reintento); el plan decía «`motivo` string».
    - El paralelismo y el presupuesto viven en `_shared/refund-batch.ts` con su prueba de Node: por HTTP no se pueden
      probar.
    - El pago tardío (H7) se prueba dentro de la prueba de la dueña, no aparte.
  - Pendiente / preguntas:
    - `procesarReembolso` se traga el 502 de Wompi y devuelve `pendiente`: la respuesta no distingue «Wompi caído»
      de «Wompi lo dejó pendiente». Para el panel es lo mismo (reintentar).
    - T3 necesita un texto para `rechazados > 0`, que el plan no tiene: reintentar no lo arregla (R3).
- L5 (T5, 30 nov; dev B). La agencia canceló la salida, en la app (D-f, OK-3 a, OK-4 A, OK-9 A). Pruebas primero: las
  nuevas fallaron por lo que faltaba (modelo y consulta, fechas y checkout, Mis reservas y detalle, textos) y luego
  pasaron. Commits 95e90a0 (modelo, mapeo, consulta y `FECHA_CANCELADA`), 33e6587 (fechas y checkout), c8037b3 (Mis
  reservas y detalle) y b592d54 («Compra protegida»).
  - Construido:
    - Modelo y mapeo, solo en los `fromMap`:
      - `core/models/booking.ts`: `CancellationSource` (`traveler: 'viajero'`, `expired: 'vencimiento'`,
        `departureCancelled: 'salida_cancelada'`); `Booking.cancellationSource`, `cancellationReason` (recortado; en
        blanco, null) y el getter `cancelledByAgency` (cancelada y con origen `salida_cancelada`).
      - `core/models/plan.ts`: `PlanDate.cancelledAt`, `cancellationReason` e `isCancelled`. `Plan.upcomingDatesAt(now)`
        da las salidas ni partidas ni canceladas, con las agotadas; `availableDatesAt(now)` son esas con cupos.
      - `row.ts`: `asTrimmedOrNull`. Sin las columnas (filas de antes de 0021) todo queda en null o false.
    - Consultas: `BOOKING_SELECT` ya pedía `*` de la reserva y de la fecha, y `origen` del reembolso: no se tocó.
      `catalog-api.ts` suma `.is('plan_dates.cancelada_at', null)` en `publishedPlans` (con y sin día; con día, por el
      `!inner`, un plan cuya única salida de ese día se canceló no llega) y en `plan` (ficha y checkout).
    - Dónde se ofrecen fechas: la barra de la ficha, el filtro de fecha, Explorar, la página de la agencia y el
      comparador ya pasaban por `availableDatesAt`; «Elige la fecha» (`dateGroups`) y el checkout
      (`useCheckoutPlanViewModel`) leían `plan.dates` y ahora usan `upcomingDatesAt`. El checkout de una fecha
      cancelada muestra el «Fecha no disponible» de siempre.
    - Carrera en el checkout: `FECHA_CANCELADA` en `KNOWN_CODES` (`diverso-error.ts`) y en `user-message.ts`;
      `useCheckoutViewModel.dateCancelled` (no se puede volver a pagar). La vista cambia el formulario por «Fecha no
      disponible» con el mensaje y «Ver fechas del plan», que va con `goTo` a la ficha recargada (la que quedó debajo
      seguiría ofreciendo la fecha). `checkout/components/CheckoutFrame.tsx` (`CheckoutFrame`, `DateUnavailable`) lo
      comparte con el «Fecha no disponible» de `CheckoutView`.
    - Mis reservas y detalle:
      - `booking-format.ts`: `bookingStatus` da «Salida cancelada» (tono `cancelled`); `agencyCancellationNotice(b)`
        da `{ title, reason, refund }` o null; `refundText` es la garantía si la canceló la agencia y `refundTone` es
        null (no hay línea suelta de reembolso); `bookingAccessibilityLabel` lleva el aviso en vez de esa línea.
      - `useBookingsViewModel`: «Próximas» = las vigentes + `cancelledByAgency && isUpcoming(now)`; después de la
        salida pasa a «Historial». `canCancel` sigue siendo `isActive` (false): sin «Cancelar», pagar ni reseñar.
      - `bookings/components/AgencyCancellationNotice.tsx`: caja `dangerContainer`, `alert-circle` y texto
        `onDangerContainer`, el motivo y la garantía alineados con el título.
        - Tarjeta (`size="card"`): 13/800, 12/600, 12/700, radio 12, relleno 12; dentro del botón de la tarjeta, en
          lugar de la línea de reembolso; el motivo se corta a 3 líneas.
        - Detalle (`size="detail"`): 15/800, 14/600, 14/700, radio 18, relleno 16; arriba de la tarjeta de datos;
          el texto es UNA parada del lector (`accessible`); el motivo va entero.
      - Ayuda de T4: en el detalle, dentro del aviso (sale de la tarjeta de datos: un solo botón). En la tarjeta, en
        el pie, en una fila propia a la derecha (`BookingCard.onHelp`, que `BookingsView` pasa solo a las que canceló
        la agencia y si hay número).
    - «Compra protegida»: Perfil (`ProfileView`, la tarjeta de «Confianza») y la confirmación del pago (`TripDetail`).
  - Textos exactos («$» y «%» pegados a su número con U+00A0):
    - Píldora: «Salida cancelada».
    - Aviso: «La agencia canceló esta salida» / «Motivo: {motivo de la agencia}» / «Te devolvemos el 100 %: $ 660.000
      (reembolso de prueba pendiente)», o «aprobado» o «rechazado»; pagada y sin la fila del reembolso a la vista,
      «(reembolso de prueba en proceso)». Si no alcanzó a pagar: «No alcanzaste a pagar: no se hizo ningún cobro.».
    - Lector, tarjeta: «Fin de semana en Guatapé — 2 días, Café y Montaña Tours, reserva DIV-FUT02, salida cancelada,
      salida mié 2 dic, 09:00, La agencia canceló esta salida, Motivo: …, Te devolvemos el 100 %: $ 660.000
      (reembolso de prueba pendiente), 2 personas, total $ 660.000». A cada parte se le quita el punto final.
    - Ayuda en la tarjeta: «¿Necesitas ayuda con esta reserva?»; nombre «¿Necesitas ayuda con esta reserva?
      Escríbenos por WhatsApp sobre la reserva DIV-…» (en la lista hay varias); pista «Abre WhatsApp con tu código
      de reserva». En el detalle, los de T4.
    - `FECHA_CANCELADA`: «La agencia canceló esta salida. Elige otra fecha.» En el checkout, bajo el título «Fecha no
      disponible», con el botón «Ver fechas del plan».
    - Perfil › Confianza › «Compra protegida», al final: «Si la agencia cancela la salida, te devolvemos el 100 % de
      lo que pagaste.».
    - Confirmación: «Compra protegida: reembolso según la política de cancelación, y del 100 % si la agencia cancela
      la salida.».
  - Desvíos del plan:
    - `agencyCancellationText(b)` quedó como `agencyCancellationNotice(b)`, con las tres líneas por separado: la vista
      las pinta con estilos distintos y la etiqueta accesible las une.
    - Rechazado usa la plantilla del plan, «(reembolso de prueba rechazado)»: el plan no tenía otro texto. Lo resuelve
      una persona (R3) y el viajero tiene WhatsApp.
    - Pagada sin la fila de `refunds` a la vista (no debería pasar: `cancelar_salida` la crea en la misma
      transacción): el 100 % del pago, «en proceso», como el pago tardío de `RESERVA_VENCIDA`.
    - En la tarjeta la ayuda va en el pie, no dentro del aviso: el aviso está dentro del botón de la tarjeta y en RN
      un botón adentro de otro no se enfoca con el lector.
    - Con `FECHA_CANCELADA` el checkout no vuelve atrás solo: muestra «Fecha no disponible» y «Ver fechas del plan»
      lleva a la ficha recargada. Un aviso que se va solo dura 3,8 s y el lector no siempre lo alcanza a leer.
    - La de la agencia se distingue de la que canceló el viajero y de la vencida, pero esas dos siguen diciendo
      «Cancelada»: nadie escribe todavía `viajero` ni `vencimiento` (D-a).
    - La garantía no se agregó a la ficha del plan ni al aviso del checkout antes de pagar («Retenemos tus cupos…»):
      el plan no lo pedía.
    - El `README.md` no se tocó (solo `apps/viajero` y este plan).
  - Riesgo para T11/T12: el filtro `.is('plan_dates.cancelada_at', null)` necesita la columna. Contra una base sin
    0021, PostgREST responde 400 y fallan Explorar, la ficha y el checkout. Un APK con T5 no puede apuntar a la nube
    antes de que 0021 esté allá (T11 va antes del APK, como en R7). La app de `main` sigue funcionando con 0021 (R10).
  - Pruebas:
    - `npx tsc --noEmit` limpio.
    - `npx jest` dos veces seguidas: 179 archivos y 2613 pruebas en verde, 6 omitidas (la integración contra Supabase
      local), sin el aviso de un worker que no termina (T4 cerró en 177 y 2542).
    - Nuevas: `booking-cancellation.test` (mapeo de la reserva: origen, motivo, filas viejas, `withReview`, la fecha
      embebida) y `plan-date-cancellation.test` (mapeo de la fecha, `availableDatesAt`, `upcomingDatesAt`,
      `hasDepartureOn`).
    - Ampliadas: `catalog-api` (el filtro `is` en las tres consultas), `diverso-error` (`FECHA_CANCELADA`),
      `comparison-row` (cupos y tope del comparador), `date-options`, `plan-detail-view-model` (barra y hoja),
      `plan-filters` (filtro de fecha), `catalog-sections` (fin de semana), `checkout-plan-view-model`,
      `checkout-view-model` y `CheckoutView` (la carrera), `booking-format` (estado, aviso, motivo, pendiente,
      aprobado, rechazado, pago tardío, sin pago, etiqueta accesible), `bookings-view-model` (Próximas hasta la
      salida, después Historial, sin acciones), `BookingsView` (tarjeta: pendiente, aprobado, sin pago, historial,
      cancelada por el viajero, lector, ayuda), `booking-detail-design` (detalle: pendiente, aprobado, sin pago,
      ayuda dentro del aviso, sin número, cancelada por el viajero, oscuro), `ProfileView` y `BookingSuccessView`.
  - Para verificar en el dispositivo, con 0021 en la base local (sin cambios nativos: el dev build sirve). Usar una
    salida desechable (R14):
    1. Antes de cancelar, la salida aparece en «Elige la fecha». Abrir su checkout («Confirmar y pagar») sin pagar y
       dejarlo abierto.
    2. Cancelar como `postgres`: `select public.cancelar_salida('<plan_date_id>', '<owner_user_id de la agencia>',
       'Cierre de la vía por derrumbe');`. Por SQL nadie llama a Wompi: el reembolso de un pago Wompi queda
       «pendiente»; uno simulado, «aprobado».
    3. En ese checkout, «Pagar con Wompi» da «Fecha no disponible» + «La agencia canceló esta salida. Elige otra
       fecha.»; «Ver fechas del plan» abre la ficha sin esa fecha.
    4. La fecha ya no está en Explorar, la ficha, «Elige la fecha», el filtro de fecha (ese día), el comparador ni la
       página de la agencia, aunque `cupo_disponible` volvió.
    5. Mis reservas (tirar para recargar): la reserva sigue en «Próximas», con «Salida cancelada», el aviso rojo suave
       con el motivo y «Te devolvemos el 100 %: $ … (reembolso de prueba pendiente)», sin «Cancelar» ni cuenta
       regresiva. Una que estaba pendiente de pago dice «No alcanzaste a pagar: no se hizo ningún cobro.».
    6. Detalle: el aviso arriba de la tarjeta de datos, el motivo entero y sin barra. Con un número en
       `SUPPORT_WHATSAPP`, «¿Necesitas ayuda con esta reserva?» va dentro del aviso y abre WhatsApp con el código; en
       la tarjeta va en el pie.
    7. Procesar el reembolso con `salidas-cancelar` (T2, la misma fecha) y recargar: «(reembolso de prueba
       aprobado)». Perfil › Confianza › «Compra protegida» termina con la frase nueva; la confirmación de un pago,
       con la línea nueva.
    8. TalkBack: la tarjeta dice «salida cancelada … La agencia canceló esta salida, Motivo: …, Te devolvemos …»; en
       el detalle, el texto del aviso es una sola parada y el botón de ayuda otra.
    9. Claro y oscuro: el aviso toma `dangerContainer` y `onDangerContainer`; el botón de ayuda, la marca.
    10. Pasada la salida (o con `salida_at` en el pasado), la reserva se va a «Historial» con el mismo aviso.
  - Pendiente: un texto propio para el reembolso rechazado, si el orquestador lo quiere distinto de la plantilla.
- L6 (T3, 30 nov; dev B). Panel: «Cancelar salida» en «Fechas y cupos», estado «Cancelada», «Reintentar reembolsos» y
  las salidas del Resumen (D-e, OK-3 a, OK-4 A, OK-9 A). Pruebas primero: 53 fallaron y 2 archivos no cargaban (los
  módulos no existían); luego pasaron. Commits 474b924 (API, modelo, errores y doble de `functions.invoke`), 3ff470c
  (diálogo y fila cancelada) y 81775dc (Resumen). Sin navegador, sin nube y sin `.env`.
  - Construido (todo en `apps/panel`):
    - `tests/fake-supabase.ts`: `functions.invoke` graba `[nombre, cuerpo]` en `recorded.invoke` y responde en orden lo
      que haya en `recorded.invokeResponses`: `functionOk(cuerpo)`, `functionHttpError(estado, cuerpo)` (con el
      `FunctionsHttpError` real de supabase-js y la `Response` en `context`) y `functionNetworkError()`.
    - `features/plans/model/plan.ts`: `PlanDate` suma `cancelada_at` y `motivo_cancelacion`; `isCancelled`,
      `canCancelDeparture(plan, fecha, ahora)` (no partió, no cancelada, `cupo_total − cupo_disponible > 0`).
      `upcomingDates` ya no cuenta las canceladas: salen de «Próximas salidas» de la tarjeta del plan y del aviso al
      publicar, aunque sus cupos hayan vuelto.
    - `features/plans/model/departure-cancellation.ts`, puro: tipos del modelo (`CancellationPreview`,
      `CancellationResult`, `AffectedTraveler`, `RefundCounts`), `validateReason`, `reasonCounter`,
      `cancellationSummary`, `advanceNotice`, `refundCounts`, `refundStatusText`, `rejectedRefundsNotice`,
      `resultToast` y `RESULT_TOAST_MS` (8 s).
    - `features/plans/api/cancellation-row.ts`: el paso fila ↔ modelo de la RPC y de la función (único lugar con
      `ya_partio`, `nombre_corto`, `reembolsos.aprobados`…). `plans.api.ts`: `departureCancellationPreview(id)` (`rpc`)
      y `cancelDeparture(id, motivo | null)` (`functions.invoke('salidas-cancelar')`; con null es el reintento y el
      cuerpo no lleva `motivo`). `functionError()` lee `{ error }` de `error.context`; un 401 es siempre
      `NO_AUTENTICADO` (el gateway responde con su propio cuerpo); sin código reconocible, `ERROR_INTERNO`.
    - `hooks/useDepartureCancellation.ts` (vista previa, motivo, confirmar una sola vez) y `hooks/useCancelledDates.ts`
      (al abrir «Fechas y cupos» pide la vista previa de cada fecha cancelada para saber el `reembolso_estado` de cada
      reserva, y «Reintentar reembolsos»).
    - `components/CancelDepartureDialog.tsx` sobre `shared/ui/Dialog` (`role="alertdialog"`): el foco empieza en
      «Volver», Escape y «Cerrar» cierran solo este diálogo, `aria-describedby` describe la acción destructiva. Lista
      «Reservas que se cancelan» (nombre corto, personas, «Pagó $ …» o «Sin pagar»), el resumen, el anticipo con
      `Notice`, el motivo (`Field` + `textarea` obligatoria, `maxLength` 300, descrita por la ayuda y el contador) y
      «Cancelar salida» (`btn-urgent`, deshabilitado hasta un motivo válido; con `Spinner` y «Cancelando…» mientras
      corre). El error del servidor queda en `ErrorAlert` dentro del diálogo.
    - `components/CancelledDateDetails.tsx` y `DatesModal.tsx`: por fila, «Cancelar salida» (`btn-danger btn-sm`) si
      `canCancelDeparture`; la cancelada lleva `StatusPill` «Cancelada» (texto, no solo color), cuándo (día de
      Bogotá), el motivo y sus reembolsos, sin «Eliminar» ni «Cancelar salida»; con pendientes, «Reintentar
      reembolsos»; con rechazados, el aviso de qué hacer. Al terminar (cancelar o reintentar): toast de 8 s y se cierra
      «Fechas y cupos» para recargar la lista, como al agregar o eliminar; primero se cierra la vista previa y
      después «Fechas y cupos», así el foco vuelve al botón «Fechas y cupos» de la tarjeta.
    - `shared/lib/toast.ts`: `notify(mensaje, duraciónMs = 3200)`.
    - `shared/api/errors.ts`: los códigos nuevos (abajo).
    - Resumen: `Departure.cancelled`; `activeDepartures()`. Una cancelada se lista con «Cancelada» en lugar de
      «Salió», nunca «Lleno», y no cuenta en ninguna cifra: franja del período (salidas, viajeros, ocupación), pie de
      la tabla, «Tus planes», calendario de actividad y el aviso «No tienes salidas próximas».
    - `ARQUITECTURA.md` §7.4 «Edge Functions» (cómo se traducen sus errores y el doble).
  - Textos exactos:
    - Fila: botón «Cancelar salida», nombre accesible «Cancelar salida del 10 de enero de 2099».
    - Diálogo: título «Cancelar la salida del 10 de enero de 2099»; descripción «Guatapé · sale a las 06:00. Se
      cancelan todas sus reservas, se devuelve lo pagado y la fecha deja de venderse. No se puede deshacer.»; carga
      «Buscando las reservas de esta salida…»; si falla, «No pudimos cargar las reservas de esta salida: {error}» +
      «Reintentar»; lista «Reservas que se cancelan»; «Pagó $ 400.000» / «Sin pagar»; botones «Volver» y «Cancelar
      salida» / «Cancelando…».
    - Resumen: «Se cancelan 3 reservas (7 personas) y se devuelve el 100 % de lo pagado: $ 1.380.000.»; en singular
      «Se cancela 1 reserva (1 persona) …»; sin pagos «Se cancelan 2 reservas (3 personas). Ninguna estaba pagada: no
      hay nada que devolver.»; sin reservas «Esta salida ya no tiene reservas activas: no hay nada que devolver.».
    - Anticipo: «Ya recibiste un anticipo de $ 290.000 por esta salida: se descontará de tu próxima liquidación
      semanal.».
    - Motivo: etiqueta «Motivo (lo verán los viajeros)»; ayuda «Lo verán los viajeros en la app, junto a su reembolso.
      De 10 a 300 caracteres.»; contador «19/300» (recortado); ejemplo «Ej.: el río está crecido y no es seguro
      navegarlo.»; al salir del campo: «Escribe el motivo: lo verán los viajeros.» / «El motivo debe tener al menos 10
      caracteres.» / «El motivo puede tener hasta 300 caracteres.».
    - Vista previa que ya no deja cancelar: «Esta salida ya partió: no se puede cancelar.» / «Esta salida ya está
      cancelada. Cierra y vuelve a abrir «Fechas y cupos» para ver sus reembolsos.».
    - Toast: «Salida cancelada. 3 reembolsos de prueba aprobados.»; «Salida cancelada. 2 reembolsos de prueba
      aprobados. 1 quedó pendiente: reintenta desde Fechas y cupos.»; solo pendientes «Salida cancelada. 2 reembolsos
      quedaron pendientes: reintenta desde Fechas y cupos.»; rechazados «… 1 fue rechazado por Wompi: revísalo en
      Fechas y cupos.» / «Salida cancelada. 2 reembolsos fueron rechazados por Wompi: revísalos en Fechas y cupos.»;
      sin pagos «Salida cancelada. No había pagos que devolver.»; un reintento empieza con «Reintento listo.» y da las
      cuentas nuevas («Reintento listo. 3 reembolsos de prueba aprobados.»).
    - Fila cancelada: «Cancelada» (píldora), «Cancelada el 30 de noviembre de 2026», «Motivo: …», «Consultando los
      reembolsos…», «Reembolsos de prueba: 2 aprobados · 1 pendiente · 1 rechazado» (solo los que hay), sin pagos
      «Nadie había pagado: no hubo reembolsos.», si falla «No pudimos consultar los reembolsos: {error}»; botón
      «Reintentar reembolsos» / «Reintentando…» (nombre «Reintentar reembolsos del 1 de febrero de 2099»).
    - Rechazado: «Wompi rechazó el reembolso de DV-AB12CD34. Reintentar no lo arregla: escríbele al equipo Diverso con
      ese código para que lo devuelva a mano.»; con varios, «Wompi rechazó los reembolsos de DV-A y DV-B. Reintentar no
      los arregla: escríbele al equipo Diverso con esos códigos para que los devuelva a mano.».
    - Errores (`errorMessage`): 400 `SOLICITUD_INVALIDA` «No pudimos procesar la solicitud. Recarga la página e
      inténtalo de nuevo.»; 400 `MOTIVO_INVALIDO` «El motivo debe tener entre 10 y 300 caracteres.»; 401 «Tu sesión
      expiró. Vuelve a iniciar sesión e inténtalo de nuevo.»; 403 `NO_AUTORIZADO` el de siempre, «No tienes permiso
      para esta acción.»; 404 `FECHA_NO_EXISTE` «Esa fecha ya no existe. Recarga la lista.»; 409 `FECHA_YA_SALIO`
      «Esta salida ya partió: no se puede cancelar.»; 500 `ERROR_INTERNO` (y cualquier no-2xx sin código) «Algo falló
      en el servidor. Inténtalo de nuevo en un momento: es seguro, nada se duplica.»; 503 `SOLO_MODO_PRUEBA` «Los
      reembolsos no están disponibles: el servidor de pagos no está en modo de prueba. Avísale al equipo Diverso.»;
      sin conexión (`FunctionsFetchError`) «No hay conexión con el servidor. Verifica que el backend esté
      encendido.»; `FECHA_CANCELADA` «Esta salida está cancelada: ya no se puede modificar.»;
      `bookings_plan_date_id_fkey` «Esta fecha tiene reservas en su historial: no se puede eliminar.»;
      `plan_dates_plan_id_fecha_key` «Este plan ya tiene una fecha ese día (aunque esté cancelada): elige otro día.».
    - Resumen: píldora «Cancelada» en «Fecha y hora».
  - Desvíos del plan:
    - El nombre accesible del botón de la fila es «Cancelar salida del {fecha}», no «Cancelar la salida del {fecha}»:
      empieza con el texto visible (WCAG 2.5.3, como en L3).
    - Al terminar se cierra «Fechas y cupos» (la lista se recarga y el foco vuelve a su botón), como agregar o
      eliminar; el estado queda en la fila al volver a abrirlo. El toast dura 8 s en vez de 3,2 (parámetro nuevo de
      `notify`): con 3,2 s no alcanza a leerse. El toast se dibuja debajo del fondo de los diálogos (z-50 contra
      z-80): por eso se cierran antes de avisar.
    - Textos que el plan no tenía: el reintento («Reintento listo.»), los rechazados (en el toast y en la fila; nombra
      los códigos porque la agencia no ve otra cosa), sin pagos, el error del motivo al salir del campo y la vista
      previa que ya no deja cancelar.
    - Archivos de más: `api/cancellation-row.ts` (el mapeo), `hooks/useCancelledDates.ts` y
      `components/CancelledDateDetails.tsx`. Abrir «Fechas y cupos» hace una llamada a la vista previa por cada fecha
      cancelada del plan (pocas en la práctica).
    - «Eliminar» sigue en las fechas futuras con reservas, como antes: el servidor responde `FECHA_CON_RESERVAS` y el
      mensaje se ve en el diálogo. Solo la cancelada lo pierde.
    - El Resumen saca las canceladas de todas las cifras, no solo de la ocupación y de «por resolver»: también del pie
      de la tabla, «Tus planes» y el calendario, para que todas digan lo mismo.
    - `plan_dates_plan_id_fecha_key` (R12) suma un mensaje: volver a crear el día de una salida cancelada.
    - No hay vista de tarjetas: «Fechas y cupos» es una lista dentro de un diálogo, que en el celular ya es una hoja
      inferior; las filas se parten (acciones debajo) y la lista de viajeros también.
    - El `README.md` de la raíz (conteo de pruebas del panel) **no se tocó**: en esta tarea solo se podía tocar
      `apps/panel` y este plan. Queda para el orquestador.
  - Gotcha: `features/overview/model/departures.ts` tiene un NUL a propósito (el separador de la clave
    `${date}\0${title}` de `periodDepartures`). Git lo ve binario y Edit/Write no lo abren: se editó con un script que
    conserva el byte.
  - Pruebas: `npx tsc --noEmit` limpio; `npx vitest run` 83 archivos y 1209 pruebas en verde (L1: 80 y 1113). Nuevas o
    ampliadas: `departure-cancellation.test` (modelo y textos), `plan.test` (`isCancelled`, `canCancelDeparture`,
    `upcomingDates`), `plans.api.test` (`rpc`, `invoke` con motivo recortado y sin motivo, cada código de error, 401
    del gateway, 502 sin cuerpo, sin conexión), `errors.test`, `toast.test`, `CancelDepartureDialog.test` (rol,
    descripción, foco en «Volver», carga, lista, resumen, anticipo, error y reintento de la vista previa, partida y
    ya cancelada, contador, botón deshabilitado hasta 10 caracteres recortados, error al salir del campo, una sola
    llamada con doble clic, «Cancelando…», toast, error del servidor y 401), `DatesModal.test` (acciones de una futura
    con reservas, sin reservas, partida y cancelada; cancelar de punta a punta; «Volver»; fila cancelada con día de
    Bogotá, consultando, reintentar sin motivo, una sola vez, error del reintento, rechazado, error de la consulta),
    `PlansPage.test` (la cancelada fuera de «Próximas salidas»; tras cancelar se cierra, recarga y el foco vuelve a
    «Fechas y cupos»), `departures`, `overview`, `your-plans`, `calendar` y `OverviewPage` (la píldora y las cifras).
    No hay script de lint ni de formato en el panel.
  - Para verificar a mano en el navegador, contra el stack local (0021 aplicada y `salidas-cancelar` servida con el
    Wompi sandbox). Con una salida desechable, nunca una del seed (R14):
    1. Como la agencia, crear una fecha futura en un plan publicado; desde la app reservarla y pagarla en sandbox, y
       dejar otra reserva sin pagar.
    2. Planes › «Fechas y cupos»: esa fila tiene «Cancelar salida» (borde rojo) y la papelera; una fecha sin reservas
       solo la papelera; una pasada ninguno de los dos.
    3. «Cancelar salida»: el foco queda en «Volver»; se ven los dos viajeros (nombre corto, personas, «Pagó $ …» /
       «Sin pagar»), el resumen y, si la reserva ya tenía anticipo, el aviso. El botón rojo sigue apagado hasta 10
       caracteres y el contador avanza. Escape cierra solo este diálogo.
    4. Confirmar: «Cancelando…», se cierran los dos diálogos, el toast se lee 8 s y el foco vuelve al botón «Fechas y
       cupos» de la tarjeta; la fecha ya no está en «Próximas salidas».
    5. Abrir de nuevo «Fechas y cupos»: «Cancelada», «Cancelada el {hoy}», «Motivo: …», «Reembolsos de prueba: 1
       aprobado»; sin papelera ni «Cancelar salida». En la red: una POST a `/functions/v1/salidas-cancelar` con
       `{ plan_date_id, motivo }` y una `vista_previa_cancelar_salida` por fecha cancelada.
    6. Pendiente: con Wompi sin responder (o si el sandbox lo deja pendiente) la fila ofrece «Reintentar reembolsos»;
       al pulsarlo, una POST sin `motivo` y el toast «Reintento listo. …». Rechazado (`refund_force` del Wompi falso,
       si se usa): el aviso con el código y sin botón.
    7. Resumen: la salida aparece con «Cancelada» y no suma en «Salidas», «Viajeros», «Tus planes» ni el calendario;
       si era la única próxima, aparece «No tienes salidas próximas».
    8. Errores: cerrar sesión en otra pestaña y confirmar → «Tu sesión expiró…»; apagar `functions serve` → un
       mensaje en el diálogo (sin conexión o error interno), sin cerrar nada.
    9. Volver a agregar el mismo día de la salida cancelada → «Este plan ya tiene una fecha ese día (aunque esté
       cancelada): elige otro día.».
    10. A 375 px: los dos diálogos son hojas inferiores; la fila cancelada y la de acciones se parten sin
        desbordarse. En claro y oscuro: la píldora, el borde rojo, el botón urgente y el aviso de rechazado se leen;
        revisar a ojo el `Spinner` (verde) dentro del botón urgente mientras dice «Cancelando…».
    11. En la app, la reserva dice «La agencia canceló esta salida» con el motivo y el reembolso (T5).
  - Pendiente: OK-9 A (quién del equipo Diverso escribe por WhatsApp a los viajeros) y un canal concreto para «escríbele
    al equipo Diverso» en el panel, que hoy no tiene.
- L7 (T6, 30 nov; dev A). `supabase/migrations/0022_cuenta_eliminable.sql` + `supabase/tests/0022_cuenta_eliminable.sql`
  (pruebas primero: fallaron en la primera aserción, `viajero_id` todavía `not null`, y luego pasaron), commit f167a38.
  Se siguió D-g, OK-5 (A) y reseñas (i).
  - Construido:
    - `bookings.viajero_id` y `reviews.viajero_id`: `drop not null` y las FK recreadas con el mismo nombre
      (`bookings_viajero_id_fkey`, `reviews_viajero_id_fkey`) `on delete set null`, más el índice `reviews_viajero_idx`
      para esa acción. Borrar el usuario de Auth anonimiza reservas y reseñas en la transacción de GoTrue; pagos,
      intentos, reembolsos e ítems de liquidación no cambian (cuelgan de la reserva). `consents` ya caía en cascada
      (`consents_user_id_fkey`, verificado); `agencies.owner_user_id`, `verificado_por`, `actor_id`, `ejecutada_por` y
      `plan_dates.cancelada_por` siguen en `set null`. Ninguna otra columna de usuario queda sin FK.
    - Nombre del autor: no hubo que redefinir nada. `quienes_van`, `resenas_recientes_agencia` (0015), `resenas_agencia`
      (0018) y `vista_previa_cancelar_salida` (0021) ya hacen `left join profiles` + `nombre_corto_viajero(pr.nombre)`,
      que con null da «Viajero». El disparador del promedio (`reviews_refresh_rating`) es `after insert or delete`: el
      `set null` (un update) no lo dispara y la reseña sigue contando. En la app, `ReviewItem` ya firma «Viajero» si
      `profiles(nombre)` llega null (como con las reseñas ajenas por RLS).
    - Dueño. Inventario de las comparaciones con `viajero_id` en la base viva (`pg_proc`, políticas) y en las funciones:
      - `cancelar_reserva` (cuerpo de 0008) y `crear_intento_pago` (cuerpo de 0013): `p_viajero_id is null or
        b.viajero_id is distinct from p_viajero_id` → `NO_ES_DUENO`.
      - `vista_previa_cancelacion` (cuerpo de 0008) ya usaba `is distinct from auth.uid()`, pero sin sesión
        (`service_role` tiene EXECUTE) y con una reserva anónima, null no es distinto de null y pasaba: ahora
        `auth.uid() is null or …`.
      - Seguras, sin cambios: las políticas `viajero_id = auth.uid()` (`bookings`, `payments`, `refunds`, `reviews`),
        `create_booking` (usa `auth.uid()` con `=`), `fill_review_from_booking` (el insert de `reviews` exige por RLS
        `b.viajero_id = auth.uid()`), `pagos-verificar` (TS `b.viajero_id !== usuario.id`: null da 403), `pagos-iniciar`
        y `reservas-cancelar` (pasan siempre el id del JWT). Las funciones de 0001 con `<> auth.uid()` ya no existen.
        Ninguna Edge Function cambió.
      - Métricas: solo `supabase/metricas/primera_reserva_30_dias.sql` cruza `viajero_id` con `profiles` (R15; no se
        tocó).
    - `bloqueos_cuenta_interno(p_user_id)`: la única definición de las reglas (sin EXECUTE para la API); la usan la
      función pública y la guardia.
    - `bloqueos_eliminacion_cuenta(p_user_id uuid default null)`: `stable security definer`, EXECUTE para
      `authenticated` y `service_role`, no `anon`.
    - Guardia `profiles_proteger_eliminacion` (disparador `profiles_eliminacion_protegida`, before delete en `profiles`,
      security definer). Primero bloquea la fila del perfil (`for update`): una reserva que se crea en paralelo tiene la
      fila tomada con `for key share` (la FK), así que la guardia espera y la ve. Sin ese bloqueo, el `set null` podía
      anonimizar una reserva activa recién creada (R7).
  - API para T7 (`cuenta-eliminar`):
    - `rpc('bloqueos_eliminacion_cuenta', { p_user_id: <id del JWT> })` con la `service_role` → `{ eliminable: boolean,
      rol: 'viajero' | 'agencia' | 'admin', reservas_activas: string[], reembolsos_en_curso: string[] }`.
      - Las listas son códigos `DIV-…`, vacías si no hay; `reservas_activas` ordenada por salida.
      - `eliminable` = `rol = 'viajero'` y las dos listas vacías.
      - `reservas_activas`: `confirmada` con `salida_at > now()`, y `pendiente_pago` con `created_at + 30 min > now()`
        (a los 30 minutos justos ya venció, como `RESERVA_VENCIDA`).
      - `reembolsos_en_curso`: reservas con algún reembolso `pendiente`, de cualquier origen. Uno `rechazado` no bloquea.
      - Errores (texto exacto de la excepción; PostgREST responde 400 con `message`): `NO_AUTENTICADO` (sin sesión y
        `p_user_id` null), `CUENTA_NO_EXISTE` (sin fila en `profiles`), `NO_AUTORIZADO` (solo con el JWT de un
        usuario y otro id).
    - Respuestas sugeridas: `rol` distinto de `viajero` → 403 `CUENTA_NO_ELIMINABLE`; alguna lista con códigos → 409
      `CUENTA_CON_PENDIENTES` con `{ reservas_activas, reembolsos_en_curso }`; `CUENTA_NO_EXISTE` → 404 (no debería
      pasar: el perfil cae con el usuario).
    - Orden:
      1. `usuarioDesdeJwt` (401 sin sesión).
      2. `bloqueos_eliminacion_cuenta`: 403 o 409 sin tocar nada.
      3. Storage: listar `profile-photos` con el prefijo `<uid>/` (paginando) y borrar todo con la `service_role`. Si
         falla, 5xx y no se sigue (reintentable). Borrar el usuario NO borra las fotos: `storage.objects` no tiene FK a
         `auth.users` (probado), y un `delete` SQL no sirve (`storage.protect_delete()`).
      4. `DELETE /auth/v1/admin/users/<uid>`, sin `should_soft_delete` (o en `false`): el borrado definitivo.
         - En la misma transacción de GoTrue: `auth.users` → `profiles` (pasa por la guardia) → `consents` en cascada, y
           `bookings`, `reviews` y las demás FK a null.
         - **No** usar el borrado suave (deja `auth.users` y el perfil) ni borrar `profiles` por PostgREST antes
           (quedaría un usuario de Auth sin perfil).
         - Si entre el paso 2 y este apareció un bloqueo (carrera), la guardia lanza y GoTrue revierte todo. Contra el
           GoTrue local: HTTP 500 `{"code":"P0001","message":"CUENTA_CON_RESERVAS_ACTIVAS","hint":"…","detail":"<códigos>"}`
           (o `CUENTA_CON_REEMBOLSOS_EN_CURSO`). Otra versión de GoTrue puede responder solo «Database error deleting
           user»: no depender del cuerpo. Ante un 500, volver a llamar `bloqueos_eliminacion_cuenta` y responder 409
           `CUENTA_CON_PENDIENTES` si ya no es eliminable, o 500 si sí (reintentable; las fotos ya no están, como dice
           D-g).
      5. 200 `{ eliminada: true }`.
    - Después, la agencia sigue viendo las reservas anónimas de sus planes (`is_plan_agency_booking_owner`) y las
      liquidaciones no cambian.
  - API para T8 (app):
    - `supabase.rpc('bloqueos_eliminacion_cuenta')` sin argumentos y con la sesión del viajero → el mismo JSON, de
      `auth.uid()`. Sirve para la hoja antes de confirmar, con la misma regla del servidor (incluidos los reembolsos
      pendientes) en vez de recalcularla con `myBookings()`. Errores: `NO_AUTENTICADO` sin sesión; `anon` no tiene
      EXECUTE.
    - Con el JWT viejo de una cuenta ya eliminada no se ve nada: sus reservas ya no son suyas (RLS) y la función da
      `CUENTA_NO_EXISTE`.
    - Las reseñas de una cuenta eliminada llegan con `viajero_id` null y `profiles` null. `Review.travelerId`
      (`asString`, un cast) queda null en tiempo de ejecución aunque el tipo diga `string`; `ReviewItem` ya firma
      «Viajero». Revisar que nada compare `travelerId` de reseñas ajenas.
  - Guardia, para el dashboard y T11: borrar de `profiles` o de `auth.users` con una reserva activa da
    `CUENTA_CON_RESERVAS_ACTIVAS`, y con un reembolso pendiente `CUENTA_CON_REEMBOLSOS_EN_CURSO`; `detail` lleva los
    códigos y `hint` cuándo se podrá. No mira el rol: el admin puede seguir borrando a mano a una dueña de agencia (la
    agencia queda con `owner_user_id` null, como antes; H8).
  - Agencias y admin: fuera de alcance (tabla «Fuera de alcance»). `eliminable = false` con `rol` `agencia` o `admin`,
    aunque no tengan reservas, y T7 responde 403.
  - Pruebas:
    - `supabase/tests/0022_cuenta_eliminable.sql`, 74 aserciones:
      - estructura y permisos;
      - una viajera con una cancelada reembolsada, una completada con reseña e ítem de liquidación, una pendiente
        vencida, una confirmada que ya salió y un reembolso rechazado es eliminable. Al borrarla de `auth.users`: sin
        usuario, perfil ni consentimientos; las 5 reservas con `viajero_id` null y la misma huella (pagos, intentos,
        reembolsos, liquidación, reseña); promedio y conteo del plan iguales; las fotos siguen en Storage;
      - «Viajero» en `resenas_agencia`, `resenas_recientes_agencia`, `quienes_van` y `vista_previa_cancelar_salida`;
      - la agencia ve las reservas anónimas; otro viajero, no; nadie edita ni borra la reseña anónima por la API;
      - `NO_ES_DUENO` en `cancelar_reserva`, `crear_intento_pago` y `vista_previa_cancelacion` sobre reservas anónimas
        (una vencida y dos vigentes anonimizadas a la fuerza), con el id de quien se fue, con otro y con null, sin
        efectos;
      - cada bloqueo (confirmada futura, pendiente vigente, reembolso pendiente) bloquea en cascada, directo y con
        `service_role` sin borrar nada; los bordes (sale justo ahora, 30 minutos justos) ya no bloquean; con el
        reembolso aprobado se elimina;
      - agencia y admin no eliminables; el borrado manual de una dueña sigue como antes;
      - errores de identidad de la función;
      - PRESERVE: el dueño paga y cancela lo suyo; otro viajero y un viajero nulo reciben `NO_ES_DUENO`.
    - `supabase db reset` + `supabase test db`: 21 archivos (0002–0022) en verde, sin cambiar las pruebas viejas.
    - `py -3 -I -B supabase/functions/_tests/test_pagos.py`: 51 en verde; al terminar no quedan usuarios, planes ni
      reservas anónimas de prueba.
    - A mano, con dos `psql` (no cabe en una prueba de una sola transacción):
      - con una reserva confirmada sin confirmar para el usuario, `delete from auth.users` esperó y, al confirmarse la
        reserva, dio `CUENTA_CON_RESERVAS_ACTIVAS`;
      - con el borrado sin confirmar, el `insert` de la reserva esperó y falló por `bookings_viajero_id_fkey`.
    - A mano, contra el GoTrue local: `DELETE /auth/v1/admin/users/<uid>` con una confirmada futura → 500 y nada
      borrado; cancelada la reserva → 200, sin usuario, perfil ni consentimientos, y la reserva con `viajero_id` null.
      Esos datos se limpiaron y después se hizo `db reset`.
  - Desvíos del plan:
    - `bloqueos_eliminacion_cuenta` también la ejecuta `authenticated`, solo para su propia cuenta, y `p_user_id` es
      opcional: el orquestador pidió que la app pudiera mostrar los bloqueos con `auth.uid()`; el plan decía solo
      `service_role`. Con sesión, otro id da `NO_AUTORIZADO`; un JWT de la API sin `sub`, `NO_AUTENTICADO`.
    - Códigos que el plan no nombraba: `NO_AUTENTICADO`, `NO_AUTORIZADO` y `CUENTA_NO_EXISTE` en la función, y
      `CUENTA_CON_REEMBOLSOS_EN_CURSO` en la guardia, que cubre todos los bloqueos de OK-5 y no solo las reservas activas
      (pedido del orquestador).
    - `cancelar_reserva` y `crear_intento_pago` no cambian «solo `<>` por `is distinct from`»: también rechazan un
      `p_viajero_id` nulo (con `is distinct from` a secas, null y null pasarían). `vista_previa_cancelacion` también se
      redefinió, por el mismo hueco sin sesión.
    - La guardia bloquea la fila del perfil antes de mirar (cierra la carrera de R7 para las reservas).
    - El índice `reviews_viajero_idx`.
    - `README.md`: la fila de la migración, la de las pruebas y la lista de archivos, y una viñeta en «RPC y tareas
      programadas».
  - Pendiente / preguntas:
    - Un reembolso `rechazado` no bloquea (el plan dice `pendiente`), pero el dinero queda «en el aire» (R3) y, con la
      cuenta borrada, Diverso pierde el contacto. ¿Bloquear también `rechazado` hasta que una persona lo resuelva?
    - Despliegue (T11): 0022 antes que `cuenta-eliminar` y que la app con T8 (R7).
- L8 (T7, 30 nov; dev A). Edge Function `supabase/functions/cuenta-eliminar` (D-g, OK-5 A, reseñas i), con el orden y la
  API SQL de L7. Pruebas primero: las HTTP nuevas fallaron con 404 «Function not found» (6 fallos y 2 errores) y la de
  Node por el módulo inexistente; luego pasaron todas. Commit de1d1b4. Sin `db reset`, sin nube y sin `.env`.
  - Construido:
    - `cuenta-eliminar/index.ts` (código en inglés): `exigirPost` → `supabaseContext()` → `usuarioDesdeJwt` →
      `deleteAccount` con los pasos reales → 200 `{ eliminada: true }`. El cuerpo **no se lee**: la cuenta es siempre la
      del JWT (un `user_id`, `p_user_id`, `id` o `viajero_id` ajeno se ignora; probado).
    - `_shared/account-deletion.ts` (nuevo, sin Deno): `deleteAccount(steps)` con los pasos inyectados (`blockers`,
      `listPhotos`, `removePhotos`, `deleteUser`), para probar en Node lo que por HTTP no se puede provocar, como
      `refund-batch.ts` en L4.
      1. `bloqueos_eliminacion_cuenta`: `rol` distinto de `viajero` → 403 `CUENTA_NO_ELIMINABLE`; `eliminable = false`
         → 409 `CUENTA_CON_PENDIENTES` con las dos listas. Decide `eliminable`, no las listas: si 0022 suma una regla
         (p. ej. los reembolsos rechazados de la pregunta de L7), la función la respeta sin cambios.
      2. Fotos: si listar o borrar falla (respuesta de error o red), 500 `ERROR_INTERNO` y el usuario no se toca. Sin
         fotos no se llama a borrar (Storage responde 400 a una lista vacía).
      3. Usuario: si GoTrue falla (500, cualquier otra respuesta o la red), se vuelve a llamar
         `bloqueos_eliminacion_cuenta`: si ahora hay un bloqueo, 409 (la carrera: la guardia de `profiles` revirtió el
         borrado); si no, 500 reintentable. Si esa revisión da otro error (`CUENTA_NO_EXISTE`), sale ese. Un 404
         `user_not_found` de GoTrue (otra llamada simultánea, un doble toque, ya la borró) es un éxito.
    - `_shared/admin.ts` (nuevo, solo `fetch`, todo con la `service_role`):
      - `listUserPhotos`: POST `/storage/v1/object/list/profile-photos` con `prefix: <uid>`, de a 100 por `offset`.
        Entra en las subcarpetas (Storage las lista sin `id`, comprobado contra el Storage local) y tiene un tope de
        50 páginas por carpeta.
      - `removePhotos`: DELETE `/storage/v1/object/profile-photos` con `prefixes`, en lotes de 100. Una ruta que ya no
        existe no es error.
      - `deleteAuthUser`: DELETE `/auth/v1/admin/users/<uid>` sin `should_soft_delete` (borrado definitivo). Solo el 404
        con `error_code = user_not_found` cuenta como «ya no existe»: un 404 del gateway (ruta mal configurada) es un
        fallo. El cuerpo de un 500 no se interpreta (cambia entre versiones de GoTrue).
    - `_shared/runtime.ts`: `supabaseContext()` lee solo `SUPABASE_*`, sin la guardia de Wompi.
    - `_shared/db.ts`: `CUENTA_NO_EXISTE` → 404 en `ERRORES_SQL`. `_shared/http.ts`: los mensajes de
      `CUENTA_NO_ELIMINABLE`, `CUENTA_CON_PENDIENTES` y `CUENTA_NO_EXISTE`. Ninguna otra RPC lanza esos códigos.
    - `_tests/test_pagos.py`:
      - `upload_photo`, `storage_list`, `storage_remove` y `auth_user_status`;
      - `Datos.usuario(…, consent=True)`: se registra aceptando los documentos vigentes, como la app (2 filas en
        `consents`);
      - `Datos.limpiar` también borra las reservas que quedaron anónimas (por su fecha, `bookings?plan_date_id=in.(…)`:
        si no, la FK no dejaba borrar el plan) y las fotos que quedaron.
    - `README.md`: la fila de la función, la nota de la guardia y los conteos.
  - Guardia de solo modo prueba: **`cuenta-eliminar` no la usa**, como decía D-g.
    - La guardia existe para que no se mueva dinero real con llaves que no son de prueba, y la usan todas las
      funciones que llaman a Wompi.
    - Esta no llama a Wompi ni toca pagos: solo lee los bloqueos, Storage y Auth.
    - Eliminar la cuenta es un derecho (Ley 1581) que no puede depender de la configuración de pagos: con una llave mal
      puesta, las otras cinco responden 503 y esta sigue funcionando.
    - La regla queda «la guardia protege las llamadas a Wompi», y así es consistente. Probado en la clase de la guardia
      (llaves «de producción»): 200 y el usuario borrado.
  - API para T8 (`callEdgeFunction(this.edgeFunctions, 'cuenta-eliminar', {})`):
    - POST con cuerpo `{}` (se ignora); `functions.invoke` manda el JWT de la sesión.
    - 200 `{ eliminada: true }`. Después, `signOut({ scope: 'local' })`, como dice T8: auth-js 2.119.2 borra la sesión
      local antes de llamar a `/logout`, así que no depende de que el usuario exista.
    - Errores `{ error, mensaje, … }`, siempre con CORS (`mensaje` es informativo; la app usa su propio texto):
      - 401:
        - sin cabecera o con un token inválido lo corta el gateway (`verify_jwt`) con su propio cuerpo;
        - con la llave anónima, `NO_AUTENTICADO`;
        - con el token de una cuenta ya eliminada, también `NO_AUTENTICADO` (GoTrue responde 403 `user_not_found` a
          `/user`, probado). Pasa si la respuesta de una eliminación que sí ocurrió se perdió y la app reintenta.
        - En la app: cerrar la sesión local.
      - 403 `CUENTA_NO_ELIMINABLE`: agencia o admin. La app no debería ofrecerlo.
      - 404 `CUENTA_NO_EXISTE`: no hay perfil. No debería pasar (el perfil cae con el usuario); tratarlo como «ya
        eliminada» y cerrar la sesión local.
      - 405 `METODO_NO_PERMITIDO`.
      - 409 `CUENTA_CON_PENDIENTES` + `reservas_activas: string[]` + `reembolsos_en_curso: string[]`:
        - códigos `DIV-…`, con las mismas reglas que `supabase.rpc('bloqueos_eliminacion_cuenta')`, que la hoja puede
          pedir antes de confirmar (L7);
        - las listas pueden venir vacías si el servidor suma una regla nueva: mostrar un texto genérico;
        - también sale si una reserva aparece mientras se borra (la guardia revierte). Entonces la cuenta queda, pero
          sus fotos ya se borraron (ver pendientes).
      - 500 `ERROR_INTERNO`: reintentable («Inténtalo de nuevo»), sin cerrar sesión. Puede quedar a medias (sin fotos y
        con la cuenta); el reintento termina el trabajo.
      - Red caída (`FunctionError` con status 0): como el 500.
    - Tiempo: menos de 1 s en local (un `rpc`, un listado, un borrado de fotos y el de Auth; tope de 15 s por pedido).
  - Pruebas:
    - `python -I -B supabase/functions/_tests/test_pagos.py`: 57 en verde (51 + 6). Las nuevas:
      - el viajero la elimina. Tenía avatar (subido con su sesión y en `foto_path`), una foto vieja
        `<uid>/1700000000.jpg`, 2 consentimientos, una reserva pagada y cancelada con su reembolso aprobado y una
        completada con reseña. Resultado:
        - 200;
        - sin usuario en Auth (GET admin → 404), sin perfil, sin consentimientos y sin objetos en `<uid>/`;
        - las 2 reservas con `viajero_id` null y la misma huella (estado, monto, pagos, intentos y reembolsos);
        - la reseña sigue, con `viajero_id` null, la misma nota y el mismo comentario; la agencia la ve firmada
          «Viajero» (`resenas_agencia`) y el promedio y el conteo del plan no cambian;
        - la segunda llamada con el mismo token → 401 `NO_AUTENTICADO`;
      - un id ajeno en el cuerpo (`user_id`, `p_user_id`, `id`, `viajero_id` de otra viajera con foto): se elimina quien
        llama y la otra queda intacta;
      - 409 sin tocar nada (fotos, usuario, perfil, consentimientos y la reserva con su viajero) con una pendiente de
        pago vigente, después pagada (confirmada que no ha salido) y después cancelada con el reembolso pendiente
        (`reembolsos_en_curso`). Con el reembolso aprobado por Wompi, la misma cuenta se elimina;
      - agencia y admin → 403 sin tocar nada (ni su foto ni la agencia);
      - sin sesión, con un token inválido y con la llave anónima → 401; GET → 405;
      - ampliadas: el preflight y el CORS de un error (403) desde el origen de la app web, y la clase de la guardia
        (`cuenta-eliminar` no está en la lista del 503 a propósito: con las llaves «de producción» responde 200).
    - `node --test supabase/functions/_tests/account_deletion.test.ts`: 18 en verde. Lo que por HTTP no se puede
      provocar a voluntad:
      - el orden (revisión → fotos → usuario); sin fotos no se llama a borrar;
      - 403 y 409 sin tocar nada; `eliminable` manda aunque las listas lleguen vacías; un error de la revisión sale tal
        cual;
      - Storage falla al listar (error o red) o al borrar → 500 y el usuario no se borra; el reintento borra lo que
        quedó y el usuario;
      - GoTrue falla → 500 tras revisar de nuevo; el reintento ya no tiene fotos que borrar y borra el usuario;
      - **la carrera**: libre en la primera revisión, GoTrue falla y la segunda encuentra la reserva → 409;
      - GoTrue no responde (red) → 500; GoTrue 404 `user_not_found` → éxito;
      - adaptadores con un `fetch` falso: 151 objetos en 2 páginas más una subcarpeta → 151 rutas completas en 3
        pedidos; sin fotos, un pedido; un error de Storage → 500 (nunca una lista vacía); borrado en lotes de 100;
        `deleteAuthUser` sin `should_soft_delete` y su traducción (200, 404 de GoTrue, 404 del gateway, 500).
    - `vectores_wompi.test.ts` (14) y `refund_batch.test.ts` (4) siguen en verde.
    - `supabase test db` sin reset: 21 archivos (0002–0022) en verde. No se tocó SQL.
    - Tipos: `tsc --strict` del panel (con `erasableSyntaxOnly` y `Deno` declarado aparte) sobre las 6 funciones y la
      prueba nueva: limpio.
    - Al terminar no quedan usuarios, perfiles, planes, agencias, reservas ni reseñas anónimas de prueba, ni carpetas
      en `profile-photos`.
    - La carrera no se probó por HTTP. Meter una reserva entre la revisión y el borrado (milisegundos) pide un gancho
      de prueba en la función o un disparador en la base compartida. La guardia en sí la probó L7 (dos `psql`, y el
      `DELETE` admin contra GoTrue → 500 sin borrar nada); esta tarea prueba en Node la reacción de la función (500 de
      GoTrue → nueva revisión → 409).
  - Para T11:
    - 0022 en la nube ANTES que la función: sin `bloqueos_eliminacion_cuenta`, PostgREST da 404 y la función responde
      500 sin tocar nada. Y antes del APK con T8 (R7).
    - `supabase functions deploy cuenta-eliminar`. `verify_jwt` queda en `true`, el valor por defecto, como
      `reservas-cancelar`: no lleva entrada en `config.toml`.
    - Secretos: solo `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`, que pone la plataforma. No
      necesita las de Wompi.
    - Las demás funciones no hace falta redesplegarlas: `_shared` solo suma `supabaseContext`, un código en
      `ERRORES_SQL` y tres mensajes, que ellas no usan.
    - El bucket `profile-photos` ya está en la nube (0019).
    - Probar en la nube con una cuenta desechable con foto, nunca con `viajero@demo.com` (R14): el usuario ya no está
      en Authentication y su carpeta ya no está en Storage › `profile-photos`.
  - Desvíos del plan:
    - `_shared/account-deletion.ts` (el flujo, con los pasos inyectados) además de `_shared/admin.ts`, y su prueba de
      Node `account_deletion.test.ts`.
    - La revisión decide con `eliminable`, no solo con las listas.
    - Si GoTrue falla, se vuelve a revisar y puede salir 409, no solo 500 (pedido del orquestador).
    - Un 404 `user_not_found` de GoTrue al borrar es un éxito (doble toque).
    - El cuerpo no se valida, ni siquiera que sea JSON: no se lee.
    - `test_pagos.py` cambió su limpieza (reservas anónimas por fecha y fotos) y `Datos.usuario` acepta `consent`.
  - Pendiente / preguntas:
    - Si la carrera termina en 409, la persona conserva la cuenta, pero ya sin fotos, y `profiles.foto_path` sigue
      apuntando a `<uid>/avatar`, que ya no existe. La app firma la URL con `createSignedUrl`
      (`ProfileRepository.photo`): revisar en T8 o T12 que un error ahí muestre las iniciales y no rompa Perfil.
      Alternativa: poner `foto_path` en null antes de borrar las fotos (una escritura más en `profiles`).
    - Un JWT sigue valiendo hasta que vence (1 h, `jwt_expiry`) aunque el usuario ya no exista, y Storage no consulta a
      GoTrue. Con ese token se podría volver a subir `<uid>/avatar` después de eliminar la cuenta, porque la política
      solo mira `auth.uid()`. La app no lo hace (cierra la sesión); quedaría una foto huérfana que solo esa persona pudo
      subir. Cerrarlo pide que la política de `profile-photos` exija el perfil: una migración, fuera de esta tarea.
    - El reembolso `rechazado` sigue sin bloquear (pregunta de L7). Si 0022 lo suma a `bloqueos_eliminacion_cuenta`,
      la función lo respeta sin cambios, pero el 409 no tendría una lista que lo nombre.
    - `test_pagos.py` reemplaza el contenedor de funciones del stack local mientras corre y lo deja con el entorno de
      la última clase (la guardia, con llaves «de producción»): las funciones de pagos responden 503 hasta que alguien
      vuelva a levantar su `functions serve --env-file supabase/functions/.env`. Ya pasaba antes de esta tarea (el
      contenedor estaba así cuando empezó).

- L9 (prueba de punta a punta de la garantía, 30 nov; orquestador). Stack local (0001–0022), panel con Vite en 5173,
  Metro en 8084 y funciones servidas en modo `mock` con los valores ficticios del arnés (archivo temporal fuera del
  repo). Datos del seed: `DIV-FUT01` (viajero@demo.com, 2 personas, $ 330.000 pagados por la pasarela simulada) en la
  salida del 11 de diciembre de «Guatapé y Piedra del Peñol» (EcoAndes Viajes). El seed deja `cupo_disponible =
  cupo_total` aunque haya reservas: como `canCancelDeparture` mira los cupos vendidos, la fecha no ofrecía «Cancelar
  salida»; se ajustó a mano en la base local (16 → 14) para reflejar la reserva. Recorrido: panel como
  ecoandes@demo.com → Planes → «Fechas y cupos» → «Cancelar salida del 11 de diciembre de 2026»: el foco abre en
  «Volver», la vista previa lista «Valentina R. · 2 personas · Pagó $ 330.000» y «Se cancela 1 reserva (2 personas) y
  se devuelve el 100 % de lo pagado: $ 330.000»; con «Lluvia» el contador marca 6/300 y el botón sigue deshabilitado,
  con el motivo completo 47/300 y se habilita. Al confirmar: toast «Salida cancelada. 1 reembolso de prueba aprobado.»
  y la fila queda «Cancelada · Cancelada el 30 de noviembre de 2026 · Motivo: … · Reembolsos de prueba: 1 aprobado»,
  sin acciones. En la base: reserva `cancelada` con `cancelacion_origen = 'salida_cancelada'`, reembolso del 100 %
  ($ 330.000) `aprobado` y pago `reembolsado`; la fecha cancelada con los cupos devueltos (16). En el emulador (dev
  build): «Mis reservas» muestra la tarjeta con «Salida cancelada», el aviso «La agencia canceló esta salida», el motivo
  y «Te devolvemos el 100 %: $ 330.000 (reembolso de prueba aprobado)», sin «Cancelar»; el detalle muestra el mismo aviso
  arriba; en la ficha del plan, «Elige la fecha» salta del 8 al 14 de diciembre aunque la fecha cancelada tenga 16 cupos
  libres en la base. Gotchas: (1) `supabase functions serve` desde Git Bash con el shim `supabase` falla con
  `--env-file` (Node lo toma como suyo: «.env: not found»); usar `supabase.cmd`. (2) El dev build guarda el último
  servidor de desarrollo (8083): con Metro en otro puerto, `adb reverse tcp:8083 tcp:8084`. (3) Después de una corrida de
  `test_pagos.py`, el contenedor de funciones puede quedar con las claves de producción falsas de la prueba de la
  guardia: volver a servirlas en modo `mock` antes de probar a mano.
- L10 (T8, 30 nov; dev B). «Eliminar cuenta» en Perfil (D-g, OK-5 A, reseñas i), sobre la API de L7 y L8. Pruebas
  primero: en `core` fallaron 13 y la suite del repositorio no cargaba; las del view model y los textos no cargaban
  (módulos inexistentes); en las vistas fallaron 13 y la suite de la hoja no cargaba. Luego pasaron. Las dos del avatar
  con la foto borrada pasaron de entrada (ya funcionaba, ver abajo). Commits eca8f4b (modelo,
  repositorio y `DiversoError.status`), 6293521 (view model, textos, aviso del login y olvidar lo guardado), a426fb5
  (Perfil, hoja, login y la variante `dangerText`) y a1482fc (prueba del avatar). Sin Supabase, nube, `.env` ni cambios
  nativos.
  - Construido:
    - `core/models/account-deletion.ts`: `AccountDeletionBlockers` (`deletable`, `role`, `activeBookings`,
      `refundsInProgress`, `isTraveler`) con `fromMap` (la RPC; lo que falta no deja eliminar) y `fromConflict` (el
      cuerpo del 409; sin listas, vacías); `AccountDeletionResult` = `deleted | blocked | notAllowed`.
    - `AuthRepository` recibe `edgeFunctions` por constructor: el mismo `EdgeFunctionsApiSupabase` de reservas y pagos
      (`real-dependencies.ts`).
      - `deletionBlockers()`: `rpc('bloqueos_eliminacion_cuenta')` sin argumentos (POST `{}` con el JWT); los errores
        salen como `DiversoError` (`CUENTA_NO_EXISTE` se sumó a `KNOWN_CODES`).
      - `deleteAccount()`: `callEdgeFunction(…, 'cuenta-eliminar', {})`. 200, 401 y 404 → `deleted`; 409 → `blocked` con
        las listas del cuerpo; 403 → `notAllowed`; 500, otros 5xx y sin red se lanzan (`ERROR_INTERNO`,
        `ERROR_SERVIDOR`, `SIN_CONEXION`). **No cierra la sesión** (ver desvíos).
    - `DiversoError.status`: el status HTTP de la Edge Function (0 sin red; null si no vino de una). `fromFunction` lo
      conserva: el 401 del gateway no trae `error` y salía como `ERROR_FUNCION` sin forma de reconocerlo.
    - `user-message.ts`: `CUENTA_CON_PENDIENTES`, `CUENTA_NO_ELIMINABLE` y `CUENTA_NO_EXISTE` (respaldo: la hoja tiene
      sus textos).
    - `features/profile/view-models/useDeleteAccountViewModel.ts`, fases `loading → loadFailed | notAllowed | blocked |
      ready → deleting → deleted`:
      - al abrir pide en paralelo los bloqueos (la RPC) y `bookings.myBookings()`; si cualquiera falla, `loadFailed`
        con «Reintentar» (sin las reservas no sabríamos de un reembolso rechazado);
      - rol distinto de viajero → `notAllowed`; `eliminable` false → `blocked`; si no, `ready`;
      - confirmar exige la palabra y llama una sola vez (doble toque ignorado); mientras elimina la hoja no se cierra;
      - eliminada → `forgetLocalUserData()`, `leaveLoginNotice(…)` y recién entonces `auth.signOut()` (scope local), en
        ese orden, porque el guard lleva al login en cuanto se cierra. Si olvidar o cerrar fallan, se registra y queda
        eliminada igual (auth-js 2.119.2 borra la sesión local antes de llamar a `/logout`);
      - 409 → `blocked` con lo que mandó el servidor; 403 → `notAllowed`; 500 o sin red → `ready` con el aviso y el
        botón de nuevo. En los tres la sesión sigue;
      - `CUENTA_NO_EXISTE` al revisar (la cuenta se eliminó desde otro dispositivo y el JWT sigue vivo) también termina
        como eliminada;
      - cerrar mientras revisa descarta la respuesta tardía; reabrir empieza de cero.
    - `features/profile/account-deletion-text.ts`: los textos y `blockedReasons`, `rejectedRefundCodes` (reservas cuyo
      reembolso más reciente, el que muestra T5, está `rechazado`), `rejectedRefundWarning` e `isConfirmationTyped`
      (sin mirar mayúsculas ni espacios a los lados).
    - `features/profile/forget-local-data.ts`: `forgetBetweenScreens()` (nuevo en `between-screens.ts`: la reserva
      adelantada y los resultados) y `Image.clearMemoryCache()` + `Image.clearDiskCache()` de `expo-image`, que guarda
      la foto de perfil en disco con la clave `<id>/avatar#versión` (no deja borrar una sola clave: se vacía entera). Lo
      demás: la sesión (AsyncStorage, lo único que se persiste) la borra `signOut`; el tema no se persiste; comparador
      y vistas previas son de planes, no de la persona. Nunca lanza.
    - `features/auth/login-notice.ts`: aviso entre pantallas con el patrón de `between-screens`. `LoginView` lo lee al
      montar, lo olvida en su efecto y lo anuncia (`announceForAccessibility`); `LoginForm` lo pinta al principio de la
      tarjeta (caja `tonal` de radio 18, check y texto 14/600 en `onMint`, una sola parada con rol de alerta).
    - `features/profile/components/DeleteAccountSheet.tsx` sobre `BottomSheet`, como «Cancelar reserva» y «Editar
      perfil». Avisos en cajas de radio 18 (rechazado y errores en `dangerContainer`, bloqueada en `warning`, no
      permitida en `tonal`), lista con puntos `danger`, «No se puede deshacer.» 15/800 `danger`, campo contorneado,
      «Cancelar» / «Eliminar mi cuenta» de 54 (`outline` / `danger`).
    - `ProfileView`: «Eliminar cuenta» bajo «Cerrar sesión», a 6 (los dos en `session-actions`), centrado, de texto,
      con la papelera. Nueva variante `dangerText` de `Button` (de texto en `danger`, 46 de alto; contraste ≥ 4,5:1 en
      claro y oscuro, en la prueba de `Button`). La ayuda de la hoja la cierra antes de abrir WhatsApp: si no abre, el
      aviso con el número queda a la vista en Perfil y no debajo del `Modal`.
    - `support-link.ts`: `accountDeletionHelpMessage(rechazados)`; `booking-format.ts`: `joinCodes`.
    - `apps/viajero/README.md`: «Eliminar cuenta (Perfil)», qué necesita del Supabase.
  - Textos exactos:
    - Perfil: «Eliminar cuenta»; pista «Abre los pasos para eliminarla. Antes de confirmar, te mostramos qué se borra.».
    - Hoja: título «¿Eliminar tu cuenta?»; el velo «Cerrar sin eliminar».
    - Revisando: «Revisando tu cuenta…». Si falla: «No pudimos revisar tu cuenta. Revisa tu conexión e intenta de
      nuevo.» + «Cancelar» / «Reintentar».
    - Lista: «Se borra para siempre»: «Tu cuenta: tu correo y tu contraseña», «Tu nombre, teléfono, fecha de nacimiento
      y documento», «Tu foto de perfil», «Tus autorizaciones de tratamiento de datos». «Se conserva, sin tus datos»:
      «Tus reservas y pagos, sin tu nombre ni tus datos de contacto, porque la ley nos obliga a guardar los registros
      contables. Tus reseñas siguen publicadas como “Viajero”.» (el del plan). «No se puede deshacer.». Campo «Escribe
      ELIMINAR para confirmar». Botones «Cancelar» / «Eliminar mi cuenta».
    - Pista de «Eliminar mi cuenta»: apagado, «Primero escribe ELIMINAR en el campo de arriba.»; encendido, «Borra tu
      cuenta para siempre. No se puede deshacer.».
    - Reembolso rechazado: «Tienes un reembolso que Wompi rechazó (DIV-…). Si eliminas tu cuenta, perderemos tu contacto
      para devolverte ese dinero: escríbenos antes por WhatsApp.»; con varios, «Tienes reembolsos que Wompi rechazó
      (DIV-A y DIV-B). …»; sin número, el final es «…: contacta a soporte antes de eliminarla.».
    - Bloqueada: «Aún no puedes eliminar tu cuenta» y, por motivo:
      - «Tu reserva DIV-… sigue activa (no ha salido o está pendiente de pago). Cancélala o espera a que pase (Mis
        reservas).» / «Tus reservas DIV-A y DIV-B siguen activas (no han salido o están pendientes de pago). Cancélalas
        o espera a que pasen (Mis reservas).»;
      - «El reembolso de tu reserva DIV-… está en curso. Espera a que termine.» / «Los reembolsos de tus reservas DIV-A,
        DIV-B y DIV-C están en curso. Espera a que terminen.»;
      - listas vacías: «Tu cuenta tiene algo pendiente que no deja eliminarla todavía. Inténtalo más tarde.».
      Botón «Entendido».
    - No permitida: «Esta cuenta no se puede eliminar desde la app.» + «Entendido».
    - Ayuda (bloqueada, no permitida y rechazado, solo con número): «Escríbenos por WhatsApp», pista «Abre WhatsApp».
      Mensajes: «Hola, Diverso. Necesito ayuda para eliminar mi cuenta.»; con rechazados, «Hola, Diverso. Quiero
      eliminar mi cuenta y tengo un reembolso rechazado (DIV-…).» (o «reembolsos rechazados (DIV-A y DIV-B)»).
    - Al fallar: «No pudimos eliminar tu cuenta.» + el mensaje del código: «El servidor tuvo un problema. Intenta de
      nuevo en un momento.» (500) o «Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.» (red).
    - Login: «Eliminamos tu cuenta y tus datos personales.» (el del plan).
    - `user-message`: `CUENTA_CON_PENDIENTES` «Aún no puedes eliminar tu cuenta: tienes reservas activas o reembolsos en
      curso.», `CUENTA_NO_ELIMINABLE` «Esta cuenta no se puede eliminar desde la app.», `CUENTA_NO_EXISTE` «Esta
      cuenta ya no existe.».
  - Accesibilidad: diálogo modal con el foco en el título al subir (`BottomSheet`); «Revisando…» es región viva; cada
    aviso es una sola parada con rol de alerta (título, pausa y líneas) y se anuncia al aparecer (bloqueada, no
    permitida, no se pudo revisar, el error al eliminar); «Eliminar mi cuenta» es un botón con su pista (por qué está
    apagado, o que es destructivo), `busy` mientras elimina; el campo se nombra con su etiqueta; los puntos de la lista
    no son paradas. El aviso del login se anuncia al llegar.
  - Desvíos del plan:
    - Los bloqueos salen de la RPC (L7), no de `myBookings()`; las reservas solo para el reembolso rechazado (pedido del
      orquestador; el plan no tenía ese aviso).
    - `deleteAccount()` no cierra la sesión: lo hace el view model después de olvidar lo guardado y dejar el aviso,
      porque el guard saca del Perfil apenas se cierra. Por eso `auth-repository.test` prueba que NO cierra y la prueba
      del view model (con el `AuthRepository` de verdad sobre el Supabase falso) prueba el orden y cada status.
    - Fases propias en lugar de `idle → confirming → deleting → done | blocked | error` (arriba).
    - 401 y 404 se reconocen por el status (nuevo `DiversoError.status`), no por el código.
    - El 409 no vuelve a llamar a la RPC: usa las listas que trae (la misma regla, calculada en ese momento).
    - El aviso del login no es un snackbar: queda en la tarjeta mientras dure la pantalla y se anuncia (uno de 3,8 s no
      siempre lo alcanza el lector, como en L5).
    - Se vacía toda la caché de `expo-image`: las fotos de los planes se vuelven a bajar.
    - `CUENTA_NO_EXISTE` al revisar cuenta como eliminada.
    - No hay recordatorios que cancelar (T10 fuera de alcance, OK-6 B).
    - El `README.md` de la raíz no se tocó.
  - Avatar con la foto borrada (L8, pregunta 1): ya funcionaba. `ProfileApiSupabase.signedPhotoUrl` lanza el error de
    Storage, `ProfileRepository.photo` lo deja salir y `useProfileViewModel` lo atrapa: inicial, sin aviso de error. Si
    la URL se firmara y la imagen no cargara, `ProfileAvatar` ya caía a la inicial (`onError`). Pruebas nuevas:
    `profile-api.test` (Storage 400 «Object not found» → `photo` lanza) y `ProfileView.test` (la inicial, sin «No
    pudimos cargar tu perfil.», «Editar perfil» activo). En «Editar perfil» aparece «Quitar foto» (`foto_path` no es
    null) y limpia la ruta. No hizo falta poner `foto_path` en null antes de borrar las fotos.
  - Pruebas:
    - `npx tsc --noEmit` limpio.
    - `npx jest` dos veces seguidas: 185 archivos en verde y 1 omitido; 2736 pruebas en verde y 6 omitidas (la
      integración contra Supabase local), sin el aviso de un worker que no termina (L5 cerró en 179 archivos y 2613).
    - Nuevas: `account-deletion.test` (modelo), `account-deletion-text.test`, `login-notice.test`,
      `forget-local-data.test`, `delete-account-view-model.test` (con el `AuthRepository` de verdad: carga, bloqueada,
      no permitida, rechazado, no se pudo revisar, `CUENTA_NO_EXISTE`, respuesta tardía, la palabra, 200 con el orden
      olvidar → aviso → cierre, doble toque, 401 NO_AUTENTICADO, 401 del gateway, 404, 409 con y sin listas, 403, 500 y
      red sin cerrar sesión y reintentables, y el cierre que falla) y `DeleteAccountSheet.test` (cada fase, pistas,
      anuncios, claro y oscuro).
    - Ampliadas: `auth-repository.test` (la RPC y cada status de `cuenta-eliminar`), `diverso-error.test` (`status`,
      `CUENTA_NO_EXISTE`, los tres mensajes), `dependencies.test` (el mismo cliente de Edge Functions),
      `support-link.test`, `Button.test` (`dangerText`), `ProfileView.test` (entrada, flujo completo con la caché de
      imágenes, bloqueada, ayuda, 500 y el avatar), `profile-design.test` (claro y oscuro), `LoginView.test` (el aviso,
      claro y oscuro) y `profile-api.test`.
  - Para verificar en el dispositivo (dev build, sin cambios nativos; con 0022 y `cuenta-eliminar` servida en local). Con
    una cuenta desechable registrada desde la app, nunca `viajero@demo.com` (R14):
    1. Subir una foto de perfil. En Perfil, bajo «Cerrar sesión», «Eliminar cuenta» en rojo, de texto, con la papelera.
    2. Tocarla: la hoja sube con «Revisando tu cuenta…» y queda con qué se borra y qué se conserva, «No se puede
       deshacer.», el campo y «Eliminar mi cuenta» apagado. TalkBack: el foco cae en «¿Eliminar tu cuenta?» y el botón
       dice «Primero escribe ELIMINAR en el campo de arriba.».
    3. Con una reserva pendiente de pago vigente o una confirmada futura de esa cuenta: «Aún no puedes eliminar tu
       cuenta» con su código, sin campo; TalkBack lo lee. «Entendido» cierra. Cancelarla (o esperar los 30 min) y
       reabrir: lista.
    4. Escribir «eliminar» (minúsculas): el botón se enciende. Tocarlo: progreso, y la app vuelve al login con
       «Eliminamos tu cuenta y tus datos personales.» en la tarjeta; TalkBack lo anuncia.
    5. En la base local: sin el usuario en `auth.users` ni su fila en `profiles`, sin `consents`, sin objetos
       `<uid>/…` en `profile-photos`, y sus reservas con `viajero_id` null. Entrar con ese correo da credenciales
       inválidas.
    6. Reembolso rechazado (otra cuenta desechable con una reserva cancelada y pagada; poner su reembolso en `rechazado`
       a mano): la hoja muestra el aviso rojo con el código, y «Eliminar mi cuenta» sigue disponible. Con un número en
       `SUPPORT_WHATSAPP`, «Escríbenos por WhatsApp» cierra la hoja y abre el chat con el código.
    7. En modo avión, al confirmar: «No pudimos eliminar tu cuenta. Sin conexión con el servidor. Revisa tu internet e
       intenta de nuevo.», el botón sigue y la sesión también. Con red, volver a tocar elimina.
    8. Claro y oscuro: la hoja, los avisos y el del login toman los colores del tema.
    9. Abrir y cerrar la hoja varias veces: siempre arranca revisando y con el campo vacío.
  - Pendiente / preguntas:
    - Un 401 cuenta como eliminada (L8). Si la sesión se revocara en otro dispositivo justo entre la revisión y la
      confirmación, el login diría «Eliminamos tu cuenta…» sin que se haya eliminado (la persona puede volver a entrar).
      Es muy poco probable: la revisión acaba de pasar con esa misma sesión.
    - La carrera de L8 que termina en 409 deja la cuenta sin fotos: la hoja queda bloqueada con el código y Perfil
      muestra la inicial (arriba). Si se prefiere, `cuenta-eliminar` puede poner `foto_path` en null antes de borrar
      las fotos (L8); la app no lo necesita.

- L11 (verificación de T8 en el dispositivo, 30 nov; orquestador). `npx tsc --noEmit` limpio y `npx jest` 2 corridas sin
  el aviso del worker (185 suites + 1, 2736 pasan). En el emulador (dev build, Metro 8084, funciones en modo `mock`,
  Supabase LOCAL): (1) con `viajero@demo.com`, Perfil muestra «Eliminar cuenta» bajo «Cerrar sesión» y la garantía
  nueva en «Compra protegida»; la hoja abre bloqueada: «Aún no puedes eliminar tu cuenta» · «Tu reserva DIV-FUT02 sigue
  activa…» y solo «Entendido» (DIV-FUT01 no bloquea: su salida ya está cancelada). (2) Cuenta desechable
  `t8.borrado@diverso.test` creada desde `/registro` (contraseña aleatoria no guardada), con foto de perfil subida
  (`<uid>/avatar` en el bucket) y 2 consentimientos: la hoja lista «Se borra para siempre» / «Se conserva, sin tus
  datos» / «No se puede deshacer.», con «Eliminar mi cuenta» deshabilitado hasta escribir «eliminar». Al confirmar,
  vuelve al login con «Eliminamos tu cuenta y tus datos personales.» y en la base: 0 en `auth.users`, `profiles`,
  `consents` y objetos `<uid>/…` de `profile-photos`. Gotcha: en el emulador la tecla atrás con el campo enfocado cierra
  la hoja (el emulador usa teclado físico); en un teléfono baja el teclado. Pendiente de probar a mano: el aviso del
  reembolso rechazado (lo cubren las pruebas), modo avión y TalkBack sobre la hoja.

- L12 (T11, 30 nov; orquestador; el usuario aprobó adelantarlo: «Sí, subilas»). Lectura previa de la nube: migraciones
  hasta 0020; secretos de las funciones presentes (los 7 `WOMPI_*` del sandbox y los `SUPABASE_*` de la plataforma);
  desplegadas `pagos-iniciar`, `pagos-verificar`, `pagos-webhook` y `reservas-cancelar`. `supabase db push --remote
  --dry-run` listó solo `0021_salida_cancelada.sql` y `0022_cuenta_eliminable.sql`; `db push --remote --yes` aplicó las
  dos. Verificado con consultas de solo lectura: las 2 versiones en `schema_migrations`; las columnas de cancelación en
  `plan_dates` (3) y `bookings` (2); `cancelar_salida`, `vista_previa_cancelar_salida`, `bloqueos_eliminacion_cuenta`,
  `bloqueos_cuenta_interno` y las dos guardias con sus triggers; `bookings.viajero_id` nullable y su FK `on delete set
  null`; `authenticated` sin permiso de ejecutar `cancelar_salida`. Funciones: `supabase functions deploy
  salidas-cancelar --yes` y `… cuenta-eliminar --yes` (18 y 19 kB, `verify_jwt = true` por defecto, versión 1, ACTIVE).
  Sondeo sin efectos: sin cabeceras → 401 del gateway; con la clave publicable y sin usuario → 200 del código con
  `NO_AUTENTICADO` (en `salidas-cancelar`, que pasa la guardia `SOLO_MODO_PRUEBA` con los secretos del sandbox); preflight
  CORS con `Access-Control-Allow-Origin: *`. No se probó en la nube una cancelación ni un borrado reales (crearía datos en
  la base de producción): queda para T12 con una salida y una cuenta desechables (R14) y con OK del usuario. Ojo: la nube
  ya corre código de `feat/cierre-informe`, que todavía no está en `main` (PR #5 abierto debajo); hay que abrir el PR de
  esta rama y mergearla para que el repo y la nube coincidan. La app instalada en el teléfono (`main` ba051e9) sigue
  funcionando: los cambios son aditivos y en la nube no hay fechas canceladas todavía.

- L13 (T12, ensayo en la nube, 3 dic; orquestador con el usuario; OK: «Dale, lo conecto» y «Dale, con deploy»). APK
  release desde `main` 5e7f536 (PR #1–#7; sin cambios nativos desde ba051e9, `--no-prebuild`, 1 min 27 s, 34 MB,
  arm64-v8a, URL de la nube; el chequeo del bundle ahora busca una clave secreta real: el texto `sb_secret_` solo es el
  prefijo que revisa `supabase-js`) instalado por USB en el teléfono. Panel de `main` en la laptop contra la nube
  (Vite en 5181, clave publicable leída del CLI). El usuario manejó el teléfono y el panel; las comprobaciones fueron
  consultas de solo lectura y los logs de las funciones (`supabase logs --remote`).
  - Recorrido: fecha desechable 17/12 en «Guatapé y Piedra del Peñol — día completo» (cupo 10); reserva y pago con
    tarjeta en el **sandbox real de Wompi** (aprobado, `simulated = false`); con el panel recargado, «Cancelar salida»
    a las 10:49:32 sobre DIV-28ABB16C: la fecha queda con `cancelada_at`, actor y motivo, la reserva con
    `cancelacion_origen = 'salida_cancelada'` y un reembolso del 100 % ($165.000). Primera ejecución de
    `salidas-cancelar` en producción. En el teléfono, «Mis reservas»: «Salida cancelada», «La agencia canceló esta
    salida», el motivo y «Te devolvemos el 100 %: $ 165.000 (reembolso de prueba pendiente)».
  - Hallazgo 1, **los reembolsos reales no salen**: Wompi responde a `POST /v1/refunds` con HTTP 422 «V1 refund API is
    not supported in sandbox environment. Please use V2 API for sandbox testing. Contact support for V2 migration
    guidance.». El pedido coincide con el contrato «Refunds V2 (Sandbox)» de docs.wompi.co (V1 es
    `POST /v1/transactions/:id/refunds`; la documentación no muestra otro selector de versión): lo más probable es que
    el comercio de sandbox necesite que Wompi le habilite V2. Para verlo, el cliente de Wompi ahora deja en el log el
    código HTTP y el `error` del cuerpo, o el fallo de red, sin pasarlo al cliente (7a27930; desplegadas
    `reservas-cancelar` v3 y `salidas-cancelar` v2, `verify_jwt = true`, 401 sin usuario). Quedan pendientes 7
    reembolsos de prueba (DIV-8BFA9B7A, 47774B50, 2B856A38, 322C76B7, E61B00A1, 9981B161 y 28ABB16C): se reintentan
    cuando Wompi habilite V2 (los de `salida_cancelada`, con «Reintentar reembolsos» del panel). La app ya dice la
    verdad: «reembolso de prueba pendiente».
  - Hallazgo 2, **el panel no se actualizaba**: Resumen, Planes y Ventas cargaban solo al montarse; con el panel abierto,
    una reserva hecha en la app no aparecía y «Fechas y cupos» no ofrecía «Cancelar salida» hasta apretar F5. Arreglo
    (e6043c1): `useRefreshOnFocus` recarga en silencio al volver a la ventana o a la pestaña, y «Fechas y cupos» se
    abre por id para ver las fechas nuevas. Vitest 84 archivos y 1218 pruebas, `tsc` limpio. No se vio en el navegador
    (las páginas están detrás del login de la agencia).
  - Por diseño: «Cancelar salida» solo aparece si la fecha tiene cupos ocupados; una vacía solo se elimina.
  - R14: no se canceló ninguna salida del seed. El ensayo usó una cuenta de viajero propia del usuario (no `@demo.com`)
    en lugar de una nueva; varias reservas suyas se cancelaron desde la app durante el ensayo. La fecha 17/12 queda
    cancelada en la nube (una cancelada no se elimina).
  - Sin verificar: que el 17/12 ya no se ofrezca en la app, WhatsApp (sin número), textos legales (T9), eliminar la
    cuenta en la nube, claro/oscuro y lector de pantalla. La nube corre `reservas-cancelar` y `salidas-cancelar` de
    esta rama hasta que se mergee.

- L14 (fuera del plan, pedido del usuario: respuestas de la agencia a las reseñas; 3 dic; orquestador; OK: «Sí, así»
  para el diseño y «Sí, súbela» para la nube). Pedido: «una agencia debería poder responder a una reseña», «solo una
  respuesta por reseña». Rama `feat/review-replies`, apilada sobre `feat/panel-refresh-and-sales-filters` (y esta sobre
  el PR #8).
  - Base, `0023_respuestas_resenas.sql`: tabla `review_replies` con `review_id` como clave primaria (una respuesta por
    reseña; `on delete cascade`), `texto` de 2 a 1000 caracteres sin contar los espacios de los bordes y `editada_at`.
    El trigger `fill_review_reply` fija la `agency_id` de la reseña; `guard_review_reply_update` solo deja cambiar el
    `texto` y marca `editada_at` solo si cambió. RLS: leen todos los autenticados (el mismo público que
    `reviews_select_all`); escribe solo la agencia dueña del plan; sin `delete` (se edita, no se borra). RPC
    `responder_resena` (security invoker, crea o edita). Pruebas SQL: 86 aserciones nuevas; `supabase test db` con 22
    archivos en PASS.
  - Panel: «Responder» o «Editar respuesta» en cada reseña de Reseñas, con el formulario dentro de la tarjeta. Si falla
    la lectura de respuestas, falla la carga de la página: sin eso, «Responder» aparecería en reseñas ya respondidas y
    publicar pisaría la respuesta anterior. Vitest 101 archivos y 1493 pruebas, `tsc` limpio.
  - App: «Respuesta de <agencia>» debajo de la reseña en la ficha del plan, con «· editada» si corresponde; el
    repositorio pide el embed `review_replies(texto, created_at, editada_at)`. Jest 187 suites y 2765 pruebas, `tsc`
    limpio.
  - Nube: `db push --remote --dry-run` listó solo la 0023 y `db push --remote --yes` la aplicó. Verificado con
    consultas de solo lectura: la versión 0023 en `schema_migrations`; las 5 columnas; RLS activo y 0 filas; las 3
    políticas, todas para `authenticated`; los 2 triggers; las FKs con `on delete cascade` y el check del texto. `anon`
    no tiene ningún permiso; `authenticated` puede leer, insertar `(review_id, agency_id, texto)` y editar solo `texto`,
    sin borrar. `responder_resena` e `is_review_agency_owner` solo las ejecuta `authenticated`. `pgrst_ddl_watch` está
    activo, así que PostgREST recargó su caché y conoce la relación con `reviews`. (`information_schema` no muestra los
    permisos al rol de solo lectura; se consultaron con `has_table_privilege` y `has_column_privilege`.)
  - Orden: la 0023 tenía que llegar a la nube antes que el APK. Sin la tabla, el embed falla y la ficha del plan no
    carga; el APK anterior no la pide, así que siguió funcionando.
  - APK release desde un commit suelto, 5ee5767 (el árbol de trabajo de la rama, sin rama ni stash; árbol 94cf672). No
    hubo cambios nativos desde 5e7f536 (`--no-prebuild`, 1 min 49 s, 34 MB, arm64-v8a, URL de la nube, sin clave
    secreta ni `service_role`). El bundle trae el embed y «Respuesta de ». Sin instalar: el teléfono no estaba conectado.
  - Sin verificar: la interfaz en pantalla (el panel está detrás del login; la app no está instalada todavía) y una
    respuesta real en la nube, que crearía datos en producción. Fuera de alcance: la marca «Respondida» en las reseñas
    recientes del Resumen (la RPC no devuelve el id de la reseña; requiere otro cambio en la base).
- L15 (fuera del plan, pedido del usuario: reseñas en la pantalla de la agencia; 3 dic; orquestador; OK: «A con lista
  completa» para el diseño y «Sí, subilas» para la nube). Pedido: «cuando voy a una agencia no puedo ver sus reseñas,
  me gustaría verlas y que indique a qué plan se le hizo esa reseña». Rama `feat/agency-reviews` sobre `main` (b453133,
  con los PR #8, #9 y #10 ya mergeados).
  - Diseño: canvas con tres opciones (A: resumen y las más recientes; B: filtro por plan; C: agrupadas por plan), la
    lista completa y cinco pantallas para compartir, con los datos reales de Café y Montaña Tours. Se eligió A con la
    lista completa.
  - Base, `0024_resenas_publicas.sql`: `resenas_publicas(p_agency_id, p_plan_id, p_limite, p_desde)` y
    `distribucion_resenas_agencia(p_agency_id)`, security definer y solo `authenticated`, con la visibilidad del
    catálogo (planes publicados de agencias habilitadas). El autor sale con `nombre_corto_viajero`: antes todas las
    reseñas ajenas firmaban «Viajero», porque `profiles_select_own` deja el embed `profiles(nombre)` en null. Pruebas
    SQL: 50 aserciones.
  - Base, `0025_resenas_edicion_segura.sql`, dos fallas de la 0001 reproducidas en local antes de corregirlas: el
    promedio del plan no se recalculaba al editar la calificación (el trigger era solo `insert or delete`), y un viajero
    podía cambiar `plan_id` y `booking_id` de su reseña por la API, es decir, moverla a otro plan o a la reserva de otra
    persona. Ahora el trigger corre también `after update of calificacion` y `authenticated` solo actualiza
    `calificacion` y `comentario`. Pruebas SQL: 37 aserciones; `supabase test db` con 24 archivos en PASS.
  - App: en la agencia, debajo de «Planes publicados», «Reseñas verificadas (N)» con el promedio, las barras de 5 a 1
    estrellas, las 3 más recientes con «Reseña del plan» (miniatura y título; abre el plan) y «Ver las N reseñas».
    Pantalla nueva `/agencia/[id]/resenas` con chips por plan, de a 20 con «Cargar más reseñas», estado vacío, error y
    recarga. La ficha del plan usa el mismo RPC, así que muestra los nombres cortos reales y la fecha. Jest 191 suites y
    2877 pruebas, `tsc` limpio.
  - Nube: `db push --remote --dry-run` listó solo la 0024 y la 0025, y `--yes` las aplicó. Verificado con consultas de
    solo lectura: `anon` no ejecuta ninguno de los dos RPC y `authenticated` sí; `authenticated` actualiza solo
    `calificacion` y `comentario` de `reviews`; el trigger es `AFTER INSERT OR DELETE OR UPDATE OF calificacion`;
    `pgrst_ddl_watch` está activo. El rol de solo lectura no puede llamar a los RPC (es lo esperado), así que los datos
    se verificaron en el teléfono.
  - APK release desde el commit suelto 26766eb (árbol 2ae76bc, 38 archivos sobre `main`; `--no-prebuild`, 1 min 13 s,
    34,5 MB, URL de la nube, sin clave secreta ni `service_role`). El bundle trae los RPC nuevos y ya no el embed de
    `reviews`. Instalado: la pantalla «Reseñas» de Café y Montaña Tours muestra 4.7, las 17 reseñas con nombre y plan, y
    ningún error en el log. El usuario confirmó: «me funcionó todo bien».
  - Orden: la 0024 tenía que llegar a la nube antes que el APK, porque la ficha del plan trata un error en las reseñas
    como error de toda la página. Pendiente: compartir agencias y planes (los diseños están en el mismo canvas); falta
    decidir el dominio y si el catálogo publicado se puede ver sin iniciar sesión.
- L16 (fuera del plan, pedidos del usuario sobre el formulario de planes; 3 dic; orquestador; OK: «Sí, con día» y «La
  gratis con OSM» para el diseño, y «Sí, subilas» para la nube). Pedidos: subir las fotos desde el panel en vez de pegar
  links, «lo más pequeñas posibles sin perder su calidad», con un límite de 5 por plan; dropdowns que se cortaban; un
  itinerario solo con hora, ordenado y con días para planes largos; el punto de encuentro desalineado y en un mapa
  gratuito. Rama `feat/plan-photo-upload` sobre `main` (bab7901, con el PR #11 ya mergeado).
  - Base, `0026_fotos_planes.sql`: el bucket `plan-photos` (creado en 0001 y sin usar) pasa a 2 MB y solo WebP o JPEG;
    cada agencia sube, cambia y borra solo en su carpeta, con nombres `<agencia>/<uuid>.<ext>` y `<uuid>-640.<ext>`
    (`es_foto_de_mi_agencia`), y `plans_fotos_maximo` limita a 5 fotos. Se ajustaron dos pruebas viejas (0010 y 0019)
    que daban por hecho el bucket sin límites. Pruebas SQL: 61 aserciones.
  - Base, `0027_punto_encuentro_mapa.sql`: `plans.punto_encuentro_lat` y `punto_encuentro_lng`, las dos o ninguna, con
    rangos válidos. La app las recibe sola por el `select('*')`. Pruebas SQL: 41 aserciones; `supabase test db` con 26
    archivos en PASS.
  - Panel, fotos: «Agregar fotos» o arrastrarlas; el navegador las achica (lado largo hasta 1600 px y una copia de
    tarjeta con lado corto hasta 640 px, WebP 0,8 con respaldo JPEG) y les quita el EXIF, que trae el GPS. Portada,
    reordenar, quitar, reintentar, contador «N de 5». Un archivo se borra de Storage recién al guardar. Probado en Chrome
    contra la base local: una foto de 4000 × 3000 y 1103 KB quedó en 180 KB más 59 KB, sin diferencia visible.
  - Panel, formulario: los desplegables se dibujan por encima de las tarjetas; el itinerario usa un campo de hora,
    ordena al salir del campo y, con más de un día, agrupa por «Día N» y bloquea guardar si un paso queda en un día que
    el plan ya no tiene; «Hora de salida» quedó alineada. Mapa de OpenStreetMap (Leaflet, cargado solo al abrirlo) y la
    dirección por Nominatim, con una consulta por pin, una por segundo para toda la app, caché y atribución. Vitest
    113 archivos y 1746 pruebas, `tsc` limpio.
  - App: las tarjetas chicas cargan la copia `-640` (si falla, la principal); el itinerario se agrupa por «Día N» en la
    ficha, la confirmación y el detalle de la reserva, y entiende el formato viejo «Día 1 - 07:30»; «Cómo llegar» abre
    Google Maps con las coordenadas (sin clave). Jest 194 suites y 2984 pruebas, `tsc` limpio.
  - Nube: `db push --remote --dry-run` listó solo la 0026 y la 0027, y `--yes` las aplicó. Verificado con consultas de
    solo lectura: límites del bucket, las cuatro políticas, el ayudante solo para `authenticated`, las cuatro
    restricciones y las dos columnas; el bucket estaba vacío y el plan con más fotos tenía 3, así que nada se rompió.
  - Sin verificar: Safari y Firefox, la rotación por EXIF y las fotos HEIC; la app en el teléfono (falta el APK). Los
    planes del seed no tienen coordenadas, así que «Cómo llegar» aparece cuando una agencia ubica su plan en el mapa.
  - Después, en la misma rama: un selector de hora propio (`TimeField`) con el diseño del panel, porque el nativo de
    Chrome no se puede estilizar. APK release desde 20044d5 instalado en el teléfono: «Jericó 2 días» muestra el
    itinerario agrupado en «Día 1» y «Día 2», leído del formato viejo «Día 1 - 07:00».
- L17 (fuera del plan, pedido del usuario: rediseñar la creación de planes; 3 dic; orquestador; OK: «B, índice
  lateral»). Pedido: «siento que está muy mal hecha, poco estructurada y se pierde espacio en los laterales». Rama
  `feat/plan-form-layout`, apilada sobre `feat/plan-photo-upload` (PR #12, abierto).
  - Medición previa en Chrome a 1440 px: el formulario usaba 820 px (el 57 % del ancho), con unos 305 px vacíos a cada
    lado; medía 2740 px de alto; «Encuentro, cancelación y fotos» ocupaba 1042 px y las fotos quedaban al final;
    «Guardar» se iba con el scroll.
  - Diseño: canvas con cuatro opciones que mantienen el sistema visual del panel (A: editor con vista previa del
    viajero; B: índice lateral con progreso; C: asistente por pasos; D: resumen con panel lateral). Se eligió B.
  - Panel: índice fijo con «N de 6 listas» y el estado de cada sección (lista, falta algo u opcional), que lleva a la
    sección y marca la que está a la vista; «Guardar» con su motivo de bloqueo en el índice. Seis secciones anchas: Lo
    esencial (categorías como botones y la hora de salida), Fotos, La experiencia (a dos columnas), Itinerario (un
    «Paso en el día N» por día), Punto de encuentro (el mapa al lado de la dirección, abierto si el plan ya tiene
    ubicación) y Cancelación y reembolsos (los campos al lado de lo que verá el viajero). En pantallas angostas el
    índice va arriba y una barra fija mantiene «Guardar» a mano. Vitest 118 archivos y 1906 pruebas, `tsc` limpio.
  - Verificado en Chrome contra la base local: a 1440 px el contenido mide 1066 px y, con el índice, usa cerca del
    92 % del ancho; el índice baja a la sección sin cambiar la ruta; a 375 px no hay desborde y «Guardar» sigue
    visible. Sin verificar: el tema claro, arrastrar fotos en cada ancho y pantallas de 360 px. Posible ajuste: en el
    celular el índice ocupa casi una pantalla antes del formulario.
