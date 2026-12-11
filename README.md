# Diverso App

Marketplace de dos lados que conecta a los viajeros del Valle de Aburrá con agencias
turísticas antioqueñas **verificadas** (RNT + Cámara de Comercio). Implementación del
MVP definido en los Anexos 4–6 del proyecto de Ingeniería de Software
(Corporación Universitaria Iberoamericana).

> Eje central validado: **confianza y transparencia** — no visibilidad.
> "Los viajeros sí encuentran agencias, pero no confían en ellas ni en la
> información que publican, y por eso no cierran la compra."

## Qué incluye este MVP (Fase 1 del Anexo 6)

> **Todo el dinero es de prueba.** Los pagos van por **Wompi en modo prueba (sandbox)** con
> llaves `*_test_*` y datos de prueba: nunca se cobra ni se mueve dinero real. Las funciones
> del servidor se niegan a arrancar con llaves que no sean de prueba (ver [Guardia de solo
> modo prueba](#guardia-de-solo-modo-prueba)).

| Lado | App | Funciones |
|---|---|---|
| Viajero (B2C) | `apps/viajero` (React Native + Expo: Android, iOS y web) | Catálogo con buscador y filtros, comparador por número de viajeros, ficha estandarizada con precio final e itinerario, cupos en tiempo real, reserva + **pago con Wompi en modo prueba** (Web Checkout: tarjeta, PSE, Nequi, Daviplata y Bancolombia) con confirmación verificada en el servidor, mis reservas con **cancelación y reembolso de prueba según la ventana de cada plan** (24, 48 o 72 h), reseñas verificadas (solo quien viajó) |
| Agencia (B2B) | `apps/panel` (React 19 + TypeScript + Vite + React Router + Tailwind 4 / PWA) | Onboarding con verificación RNT y autorización de datos, **perfil de la agencia** (logo y datos de contacto editables —nombre, descripción, ciudad, teléfono, correo y WhatsApp—; el RNT y la matrícula se ven pero no se cambian; desde el menú de cuenta), **Resumen «Tablero operativo»** (por resolver, cifras del período y salidas con ocupación, pendientes y vendido; un ícono de calendario filtra por día, semana o rango y marca cuántos viajeros salen cada día y cada semana; «Ver todos» en Tus planes lleva a Planes y «Ver todas» en Reseñas recientes a la página de reseñas), **página Reseñas** (`#/resenas`: todas las reseñas de sus planes, de a 20 con «Cargar más»), **menú de cuenta único con tema Sistema / Claro / Oscuro**, **confirmación antes de publicar, despublicar o eliminar una fecha**, CRUD de planes con ficha estandarizada y **política de cancelación por horas (con notas opcionales)**, calendario de cupos, conciliación con comisión 12%, avisos de RNT por vencer o vencido, **Liquidaciones** (dispersión semanal y anticipos de prueba), **Cuenta para dispersiones** |
| Admin | ídem panel (rol admin) | Verificar con vigencia del RNT, rechazar con motivo, renovar vigencia, retirar verificación e historial auditable, **Admin dispersiones** (generar liquidaciones y anticipos, ejecutar la dispersión de prueba, bloquear o desbloquear el anticipo de una agencia) |

**Dispersión a agencias (modo prueba):** cada lunes (hora de Bogotá) se liquida a cada
agencia lo prestado la semana anterior (saldo menos comisión del 12 %), descontando los
anticipos ya entregados; las agencias con 10 o más servicios prestados y sin bloqueo reciben
un anticipo del 30 % del neto 48 horas antes de la salida. Todo queda registrado como
**«Dispersión de prueba»** con referencia `PRUEBA-…`: no se mueve dinero real (Wompi no
ofrece pagos a terceros con las llaves de comercio).

**Fuera de alcance (por ahora):** publicación en tiendas (Play Store / App Store; el APK se
descarga desde la landing, ver «Despliegue»), recomendador IA, suscripción sorpresa, gamificación, inventario
compartido entre agencias, alertas de temporada, bienestar corporativo y la **suscripción de
visibilidad**, que se construirá al cierre del piloto ampliado, antes de operar en 2027, con
la evidencia de ventas del piloto.

## Arquitectura

```
apps/viajero          → React Native + Expo (Android/iOS/Web), Expo Router, TypeScript — app del viajero
apps/panel            → React 19 + TypeScript + Vite + React Router (URLs #/) + Tailwind 4 (SPA/PWA) — panel B2B + admin
apps/landing          → Astro (sitio estático) — landing pública para descargar el APK
supabase/             → migraciones SQL, seed, pruebas SQL, Edge Functions de pagos y métricas
tools/iconos          → generador de los íconos de la app y de las webs (Pillow)
tools/release         → firma del APK de release con la llave de Diverso
```

- **Guías:** [`docs/guia/`](docs/guia/README.md) (índice). **Guía del panel:**
  [`apps/panel/ARQUITECTURA.md`](apps/panel/ARQUITECTURA.md) (Screaming Architecture por
  funcionalidad —`features/<dominio>/{api,model,hooks,components,pages}` más `shared/` y `app/`—,
  patrón Contenedor/Presentacional con hooks propios, rutas con React Router, estado global sin
  librerías, su sistema visual (tokens en `app.css` y componentes de `shared/ui`) y sus pruebas en
  `tests/unit/`).
- **App del viajero** (`apps/viajero/src`): arquitectura por funcionalidad en capas y patrón
  MVVM + Repository + inyección de dependencias por Context. `app/` tiene solo las rutas de Expo
  Router; cada `features/<f>/` tiene `views/` (pantallas que solo pintan), `view-models/` (hooks
  `useXxxViewModel` con el estado y los comandos) y carpetas por rol (`components/`, `hooks/`, `model/`,
  `navigation/`, `device/`; sin `utils/`); `ui/` es el sistema de diseño
  compartido, y `core/` es TypeScript puro, sin React.
- **Capa de datos del viajero** (`apps/viajero/src/core/data`): un *service*
  (`services/*-api.ts`: `BookingApiSupabase`, `CatalogApiSupabase`, `EdgeFunctionsApiSupabase`) solo
  hace las consultas a Supabase y devuelve filas; un *repository* (`repositories/*-repository.ts`)
  las convierte en modelos (`core/models/`), aplica las reglas de datos (ventana de 30 minutos,
  filtro de fecha del catálogo, reseñas de «Mis reservas»…) y traduce los fallos a `DiversoError`
  (`core/errors/`). `AuthRepository` y `ReviewRepository` usan el cliente directo, y `PaymentGateway`
  (`WompiPaymentGateway`) es la única interfaz. Nada en `core` crea el cliente por su cuenta: la
  raíz de composición (`src/composition/dependencias-reales.ts`) crea el `SupabaseClient` una vez,
  arma servicios y repositorios por constructor y los entrega con `DependenciesProvider`; las
  pantallas los piden con `useDependencies()` (en los tests se pasan repositorios falsos).
- **Backend:** Supabase (PostgreSQL + Auth + Storage + API REST auto-generada + Edge
  Functions), enfoque API-first como pide el Anexo 6.
- **Anti-sobreventa (el reto de ingeniería central):** la reserva vive en la RPC
  `create_booking`, que descuenta cupos con un `UPDATE` atómico condicional
  (`WHERE cupo_disponible >= pax`, decremento atómico condicional; no es bloqueo
  optimista con columna de versión). Si dos viajeros compiten por el último cupo,
  exactamente uno gana y el otro recibe `SIN_CUPO`. Exige además plan publicado, fecha
  futura y agencia habilitada. Probado con carrera real (test de integración + curl
  concurrente).
- **RLS por rol** en todas las tablas; la vista de conciliación usa
  `security_invoker` para que cada agencia solo vea sus ventas.
- **Reseñas verificadas:** solo se aceptan sobre reservas propias confirmadas con
  fecha ya pasada; `plan_id` y `viajero_id` se derivan de la reserva por trigger,
  nunca del cliente.

### Pagos con Wompi (modo prueba)

El viajero paga en la página de **Web Checkout de Wompi** (la app nunca ve datos de tarjeta,
cuentas ni claves). Los secretos viven solo en estas Edge Functions
(`supabase/functions/`, Deno/TypeScript; código común en `_shared/`):

| Función | Quién la llama | Qué hace |
|---|---|---|
| `pagos-iniciar` | App (JWT del viajero) | Valida que la reserva sea suya, esté `pendiente_pago` y su retención de 30 minutos no haya vencido; crea el intento de pago con referencia única y devuelve la URL del checkout firmada con el secreto de integridad (el monto no se puede alterar). Solo acepta URLs de retorno de la lista de permitidos. |
| `pagos-verificar` | App, al volver de Wompi (JWT del viajero) | Consulta la transacción **a Wompi desde el servidor** (con la llave privada), comprueba referencia, monto y moneda, y aplica el resultado. Devuelve `aprobado`, `rechazado`, `pendiente` o `error`. |
| `pagos-webhook` | Wompi (sin JWT) | Verifica el checksum del evento, vuelve a consultar la transacción a Wompi por su id y aplica solo lo que Wompi responde (firma inválida → 401 sin efectos; eventos desconocidos se ignoran con 200). Es idempotente. |
| `reservas-cancelar` | App (JWT del viajero) | Cancela según la política **congelada** en la reserva y, si corresponde reembolso de un pago aprobado, lo pide a Wompi (sandbox) y registra el resultado. |
| `salidas-cancelar` | Panel (JWT de la agencia dueña o del admin) | Cancela una salida con un motivo de 10 a 300 caracteres que verán los viajeros (`cancelar_salida`, 0021): todas sus reservas vivas, cada pago aprobado con un reembolso del **100 %**. Pide a Wompi los reembolsos pendientes de a 3 en paralelo (presupuesto de ~60 s); lo que falla o no alcanza queda `pendiente` y volver a llamar con la misma fecha lo reanuda sin duplicar (en el reintento el motivo se ignora). Devuelve los totales y el estado de cada reembolso. |
| `cuenta-eliminar` | App (JWT del viajero) | Elimina la cuenta de quien llama (nunca la de un id del cuerpo). Revisa `bloqueos_eliminacion_cuenta` (0022): una agencia o un admin → 403 `CUENTA_NO_ELIMINABLE`; una confirmada que no ha salido, una pendiente de pago vigente o un reembolso en curso → 409 `CUENTA_CON_PENDIENTES` con los códigos, sin tocar nada. Si se puede, borra **todas** las fotos de `profile-photos/<uid>/` por la API de Storage y después el usuario por la API admin de Auth (borrado definitivo): caen el perfil y los consentimientos, y reservas, pagos, reembolsos y reseñas quedan anónimos (la reseña firma «Viajero»). Un fallo responde 500 y reintentar termina el trabajo; un bloqueo que aparece entre la revisión y el borrado lo frena la guardia de `profiles` (409). No pasa por la guardia de solo modo prueba: no toca pagos. |

- **La confirmación del pago solo ocurre en el servidor.** Lo que dice la URL de retorno
  nunca se acepta: una reserva pasa a `confirmada` únicamente cuando el servidor obtiene de
  Wompi una transacción `APPROVED` con la referencia, el monto y la moneda esperados, mediante
  una función SQL que solo puede ejecutar `service_role`. El cliente no puede marcar pagos
  (las antiguas RPC `confirm_payment` y `cancel_booking` ya no existen).
- Un pago aprobado **después** de vencer la retención, o con un monto distinto al esperado,
  genera automáticamente una obligación de reembolso del 100 %.
- <a id="guardia-de-solo-modo-prueba"></a>**Guardia de solo modo prueba:** si alguna llave no
  empieza por su prefijo de prueba (`pub_test_`, `prv_test_`, `test_events_`,
  `test_integrity_`) o la API/checkout no son los de sandbox de Wompi, **todas** las funciones
  responden `503 {"error":"SOLO_MODO_PRUEBA"}` y no hacen nada. No hay configuración posible
  que las apunte a producción.
- **Móvil vs. web:** en Android/iOS el checkout se abre en un WebView y la app intercepta la
  URL de retorno `https://diverso.app/pago/resultado` (nunca se carga); en web se navega a
  Wompi y vuelve a `/pago/resultado`. Las rutas `/checkout/:planId/:fechaId`,
  `/reserva/:bookingId`, `/pago/resultado`, `/resena/:bookingId` y `/comparar?ids=a,b` llevan los
  ids en la URL y sobreviven a recargar la página; una URL desconocida muestra «No encontramos
  esta página».

### Migraciones

| Migración | Qué hace |
|---|---|
| `0001_schema.sql` | Esquema base, RLS, vistas y RPC iniciales |
| `0002_verificacion_cumplimiento.sql` | Vigencia del RNT, historial auditable y consentimientos Ley 1581 |
| `0003_pagos_wompi.sql` | Intentos de pago y reembolsos, política de cancelación por horas en `plans`, funciones de pago solo para `service_role`, `vista_previa_cancelacion`, cron de expiración; elimina `confirm_payment` y `cancel_booking` |
| `0004_dispersiones.sql` | Cuentas de pago de agencias, liquidaciones (semanales y anticipos) con sus ítems, funciones de generación/ejecución y crons |
| `0005_endurecimiento_pagos.sql` | Política congelada en cada reserva, regla de una reserva pendiente por fecha, reembolso por monto distinto, ventanas exactas, texto de política sincronizado con sus números, protección de fechas con reservas y versión legal `v2-2026-10` |
| `0006_politica_notas.sql` | `plans.politica_notas`: las frases de la política que no son reglas (p. ej. «Reprogramación gratuita por clima») nunca se pierden al regenerar el texto |
| `0007_notas_sin_politica.sql` | Las notas no pueden contener reglas de reembolso que contradigan los números (`NOTAS_CON_POLITICA`); `horas_antes` se trunca para mostrarlo |
| `0008_cancelar_antes_de_salir.sql` | `cancelar_reserva` y `vista_previa_cancelacion` rechazan con `RESERVA_YA_SALIO` una reserva viva cuyo viaje ya salió (`salida_at`); reintentar una cancelación ya hecha sigue siendo idempotente |
| `0011_busqueda_sin_tildes.sql` | Buscador sin tildes ni mayúsculas: extensión `unaccent`, `f_unaccent` (IMMUTABLE) y la columna generada `plans.busqueda`, sobre la que el catálogo filtra con un solo `ilike` (la app normaliza el texto con `normalizarBusqueda`) |
| `0012_reservar_antes_de_salir.sql` | `create_booking` rechaza con `FECHA_YA_SALIO` una fecha cuya salida (fecha + `plans.hora_salida`, hora de Bogotá) ya ocurrió; `crear_intento_pago` rechaza con `RESERVA_YA_SALIO` pagar una reserva cuya `salida_at` ya pasó; «hoy» es la fecha de Bogotá, no la UTC |
| `0013_checkout_vence_en_la_salida.sql` | `crear_intento_pago` firma la expiración del checkout de Wompi como el menor de `created_at + 30 min` y `salida_at`: una reserva hecha minutos antes de partir no se puede pagar después de la salida |
| `0015_quienes_van.sql` | Lectura para el panel de agencias, solo `authenticated` y solo para el dueño de la agencia: `quienes_van(uuid[])` (reservas `pendiente_pago`/`confirmada` de sus planes: código, nombre corto «Laura V.», personas, estado; sin teléfono, correo ni documento) y `resenas_recientes_agencia(int)` (últimas reseñas de sus planes, tope 20, con el mismo nombre corto) |
| `0016_nombre_corto_seguro.sql` | El nombre corto que ve la agencia descarta toda palabra con @ o dígitos y separa por cualquier espacio Unicode: un correo o teléfono escrito como nombre nunca llega al panel («Viajero» si no queda nada) |
| `0018_resenas_agencia.sql` | `resenas_agencia(p_limite, p_desde)`: todas las reseñas de los planes de la agencia, paginadas (límite 1–50, por defecto 20), con la misma privacidad y el mismo filtro por dueña que `resenas_recientes_agencia`, que no cambia (no hay `0017` en migraciones: ese número es de la prueba de editar datos de la agencia) |
| `0019_datos_viajero.sql` | Datos del viajero en `profiles` (`fecha_nacimiento`, `tipo_documento` del tipo `document_type`, `numero_documento`, `foto_path`) con sus checks y el guardia `guard_profile_datos` (`FECHA_NACIMIENTO_INVALIDA` si es futura en hora de Bogotá, `FOTO_PATH_INVALIDO` si no es una imagen propia que existe); bucket PRIVADO `profile-photos` (5 MB, png/jpeg/webp) en el que cada quien lee y escribe solo `<uid>/<archivo>`; versión legal `v3-2026-11` |
| `0020_foto_perfil_unica.sql` | Una sola foto por viajero: en `profile-photos` solo se sube (y se pisa) `<uid>/avatar`, sin extensión (`es_avatar_de_mi_perfil`), que es la cuota por usuario; las fotos de 0019 (`<uid>/<archivo>.<ext>`) se siguen leyendo y borrando, pero no se crean ni se pisan; un `foto_path` nuevo solo puede ser `<id>/avatar` si existe (`FOTO_PATH_INVALIDO`). Limpiar fotos va por la API de Storage: `storage.protect_delete()` bloquea el `delete` directo en SQL |
| `0021_salida_cancelada.sql` | La agencia cancela una salida: `plan_dates.cancelada_at`/`cancelada_por`/`motivo_cancelacion` (motivo de 10 a 300 caracteres) y `bookings.cancelacion_origen`/`motivo_cancelacion`, con la guardia `plan_dates_proteger_cancelacion` (por la API nadie pone, cambia ni quita la cancelación, y una fecha cancelada no se edita: `NO_AUTORIZADO`, `FECHA_CANCELADA`); `cancelar_salida` (solo `service_role`, la llama `salidas-cancelar`): la dueña o el admin cancela todas las reservas vivas, con un reembolso del 100 % de origen `cancelacion` por cada pago aprobado (el motor de liquidaciones ya descuenta el anticipo), devuelve los cupos y es idempotente; `vista_previa_cancelar_salida` (dueña o admin) para el diálogo del panel; `create_booking` rechaza una fecha cancelada (`FECHA_CANCELADA`) |
| `0022_cuenta_eliminable.sql` | La cuenta del viajero se puede eliminar (OK-5 A, reseñas i): `bookings.viajero_id` y `reviews.viajero_id` aceptan null con FK `on delete set null`, así que borrar el usuario de Auth anonimiza reservas y reseñas en la misma transacción (pagos, intentos, reembolsos y liquidaciones quedan iguales; `consents` cae en cascada; la reseña sigue publicada y la agencia la ve firmada «Viajero»); `cancelar_reserva`, `crear_intento_pago` y `vista_previa_cancelacion` dan `NO_ES_DUENO` a una reserva sin viajero o a un viajero nulo; `bloqueos_eliminacion_cuenta` (service_role o la propia sesión) dice si se puede; la guardia `profiles_proteger_eliminacion` impide borrar un perfil con una confirmada que no ha salido, una pendiente de pago vigente o un reembolso pendiente, también en cascada desde `auth.users` o desde el dashboard (`CUENTA_CON_RESERVAS_ACTIVAS`, `CUENTA_CON_REEMBOLSOS_EN_CURSO`) |
| `0023_respuestas_resenas.sql` | La agencia responde las reseñas de sus planes: tabla `review_replies` con **una** respuesta por reseña (llave primaria `review_id`, cae en cascada si el viajero borra su reseña; sigue si la cuenta del viajero se elimina), `agency_id` derivado del plan reseñado por el disparador `fill_review_reply` (lo que mande el cliente se ignora), `texto` recortado de 2 a 1000 caracteres y `editada_at` (null hasta que el texto cambia); `review_id`, `agency_id` y `created_at` no cambian (`RESPUESTA_INMUTABLE`). RLS: leen todos los autenticados, crea y edita solo la dueña de la agencia del plan (por la API solo se actualiza `texto`), nadie borra salvo `service_role`, anon nada; RPC `responder_resena` |
| `0024_resenas_publicas.sql` | Reseñas públicas para el viajero con el nombre del autor (el embed `profiles(nombre)` llegaba null para reseñas ajenas por `profiles_select_own`, así que todas firmaban «Viajero»): `resenas_publicas(p_agency_id, p_plan_id, p_limite, p_desde)` lista las reseñas de una agencia o de un plan (sin ninguno de los dos, ninguna fila) solo de planes publicados de agencias habilitadas (la regla de `plans_select_published`), con `nombre_corto_viajero` («Laura V.», «Viajero» si eliminó su cuenta), la primera foto del plan y la respuesta de la agencia, paginadas como `resenas_agencia`; `distribucion_resenas_agencia(p_agency_id)` da siempre 5 filas (5 a 1 estrellas) con su total. Solo `authenticated`; nunca `viajero_id`, `booking_id` ni contactos |
| `0025_resenas_edicion_segura.sql` | Editar una reseña ya no la mueve ni deja el promedio viejo (fallas de 0001 reproducidas en local): `reviews_refresh_rating` corre también `after update of calificacion`, así que editar la calificación recalcula `rating_promedio`/`reviews_count` del plan; por la API `authenticated` solo actualiza `calificacion` y `comentario` de `reviews` (antes podía cambiar `plan_id` y `booking_id` de su reseña: mudarla a otro plan o a la reserva de otra persona), anon ningún UPDATE. `reviews_update_own` no cambia; `fill_review_from_booking` ya pisaba `plan_id`/`viajero_id` al insertar y no cambia |
| `0026_fotos_planes.sql` | Fotos de los planes subidas desde el panel: el bucket público `plan-photos` (0001: sin límites, cualquier nombre en la carpeta de la dueña y sin borrado) admite solo `image/webp` e `image/jpeg` de hasta 2 MB; la dueña sube, pisa y borra solo nombres del contrato en la carpeta de su agencia, `<agency_id>/<uuid>.<ext>` (foto principal) y `<agency_id>/<uuid>-640.<ext>` (copia para tarjetas), con `<ext>` webp o jpg y `<uuid>` v4 en minúsculas (`es_foto_de_mi_agencia`; políticas `plan_photos_insert`, que reemplaza a `plan_photos_write`, `plan_photos_update` con `with check` y la nueva `plan_photos_delete`); viajero, admin y anónimo no escriben; `plan_photos_read` (lectura pública) no cambia. `plans.fotos` admite como máximo 5 fotos (check `plans_fotos_maximo`: SQLSTATE 23514) |
| `0027_punto_encuentro_mapa.sql` | Punto de encuentro en el mapa: `plans.punto_encuentro_lat` (`numeric(8,6)`) y `plans.punto_encuentro_lng` (`numeric(9,6)`), nulables y sin default (los planes existentes quedan sin pin; la dirección escrita sigue en `plans.punto_encuentro`). La agencia marca el pin en un mapa de OpenStreetMap desde el panel y la app del viajero lo usa para «Cómo llegar» (Google Maps). Checks (SQLSTATE 23514): `plans_punto_encuentro_coordenadas_completas` (las dos o ninguna), `plans_punto_encuentro_lat_rango` (-90 a 90) y `plans_punto_encuentro_lng_rango` (-180 a 180); se redondean a 6 decimales y una latitud de 100 o más (o de -100 o menos) ni cabe en la columna (22003). Sin cambios de permisos ni RPC: `plans` no tiene grants por columna ni guardias que filtren columnas, así que la dueña las edita con `plans_update_agency` como `punto_encuentro` y el viajero las lee con `plans_select_published` (también embebidas en sus reservas, `plans(*)`); ninguna RPC ni vista devuelve `punto_encuentro` con columnas explícitas |
| `0032_agency_signup.sql` | Registro de agencias desde el panel (`#/registro`): **una agencia por dueño**, con el índice único `agencies_owner_user_id_key` sobre `agencies(owner_user_id)` (una segunda inscripción da SQLSTATE 23505 sobre esa restricción; las agencias sin dueño, `null`, siguen pudiendo ser varias) que reemplaza al índice simple `agencies_owner_idx`; y **solo `profiles.rol = 'agencia'` inscribe una agencia**: `agencies_insert_own` conserva `owner_user_id = auth.uid()` y `estado_verificacion = 'pendiente'` y suma el rol (una cuenta de viajero recibe 42501, RLS, aunque se salte la interfaz). El RNT repetido sigue dando 23505 sobre `agencies_numero_rnt_key`. Sin cambios en otras políticas ni en el admin |

### RPC y tareas programadas

- `create_booking`: reserva y descuenta cupos de forma atómica; **una sola reserva pendiente
  de pago (no vencida) por viajero y fecha** (si ya existe responde
  `RESERVA_PENDIENTE_EXISTENTE` con el id existente); congela la política de cancelación del
  plan en la reserva (`politica_*`, `salida_at`), de modo que editar el plan después no cambia
  lo que se le prometió al viajero. **No reserva un viaje que ya salió**: si fecha +
  `hora_salida` del plan (Bogotá) es ≤ `now()` responde `FECHA_YA_SALIO` (`FECHA_PASADA` queda
  para fechas anteriores a hoy); la app tampoco ofrece esas fechas.
- `vista_previa_cancelacion(booking)`: lo que reembolsaría la política *ahora* (aplica,
  porcentaje, monto, horas antes, motivo); la usa el diálogo de cancelar. Si el viaje ya salió
  responde `RESERVA_YA_SALIO` (igual que `cancelar_reserva`).
- `expire_stale_bookings`: libera cupos de reservas sin pagar tras 30 minutos y vence sus
  intentos de pago; la ejecuta el cron (la app ya no la llama).
- `quienes_van(p_plan_date_ids uuid[])`: para el panel de agencias; devuelve (`plan_date_id`, `booking_id`,
  `codigo`, `nombre_corto`, `pax`, `estado`) de las reservas `pendiente_pago` y `confirmada` de esas fechas
  **solo si el plan es de la agencia de quien llama**; `nombre_corto` = primera palabra + inicial del último
  apellido («Laura V.», «Viajero» si no hay nombre); nunca teléfono, correo ni documento.
- `resenas_recientes_agencia(p_limite int default 3)`: últimas reseñas (`calificacion`, `comentario`,
  `nombre_corto`, `plan_titulo`, `created_at`) de los planes de la agencia de quien llama, la más nueva
  primero, tope 20. Ambas son `security definer`, `stable`, con `search_path` fijo y solo `authenticated`.
- `resenas_agencia(p_limite int default 20, p_desde int default 0)`: la página «Reseñas» del panel; las mismas columnas
  que `resenas_recientes_agencia` más `id` (llave de la lista), de los planes de la agencia de quien llama, la más
  nueva primero (`created_at desc, id desc`, así las páginas no se solapan), `p_limite` acotado a 1–50 y `p_desde`
  nunca negativo. Mismos permisos que las anteriores.
- `vista_previa_cancelar_salida(p_plan_date_id uuid)`: lo que el panel muestra antes de cancelar una salida (y, ya
  cancelada, el estado de cada reembolso): viajeros con nombre corto, personas, monto pagado, total a devolver y
  anticipo ya entregado. Solo la dueña o el admin (`authenticated`).
- `bloqueos_eliminacion_cuenta(p_user_id uuid default null)`: `{ eliminable, rol, reservas_activas, reembolsos_en_curso }`
  (códigos de reserva). La app la llama sin argumentos con su sesión; `cuenta-eliminar` con `service_role` y el id del
  JWT. No es eliminable un rol distinto de `viajero`, una confirmada que no ha salido, una pendiente de pago vigente
  (30 min) ni un reembolso `pendiente`. La guardia `profiles_proteger_eliminacion` aplica las mismas reglas (menos el
  rol) dentro de cualquier borrado del perfil.
- `responder_resena(p_review_id uuid, p_texto text)`: la agencia responde una reseña de sus planes; si ya tenía
  respuesta, reemplaza el texto (marca `editada_at` solo si cambió) y devuelve la fila de `review_replies`.
  `security invoker` (aplica el RLS de quien llama), solo `authenticated`. Errores: `NO_AUTENTICADO`,
  `RESENA_NO_EXISTE`, `NO_ES_TU_RESENA` (no es la dueña de la agencia del plan), `RESPUESTA_INVALIDA` (fuera de 2–1000
  caracteres, recortado). Las respuestas se leen directo de `review_replies` (o embebidas en `reviews`), o junto con
  la reseña en `resenas_publicas`.
- `resenas_publicas(p_agency_id uuid default null, p_plan_id uuid default null, p_limite int default 20, p_desde int default 0)`:
  las reseñas que ve el viajero, de una agencia o de un plan (filtros combinables; sin ninguno de los dos, ninguna
  fila), solo de planes `publicado` de agencias habilitadas (`agencia_habilitada`). Devuelve (`id`, `plan_id`,
  `plan_titulo`, `plan_foto` = primera foto del plan, `calificacion`, `comentario`, `nombre_corto`, `created_at`,
  `respuesta_texto`, `respuesta_created_at`, `respuesta_editada_at`); la respuesta de la agencia es null si no hay.
  `nombre_corto` = `nombre_corto_viajero` («Laura V.»; «Viajero» si la cuenta se eliminó); nunca `viajero_id`,
  `booking_id`, correo ni teléfono. Orden `created_at desc, id desc`, `p_limite` acotado a 1–50 y `p_desde` nunca
  negativo, como `resenas_agencia`.
- `distribucion_resenas_agencia(p_agency_id uuid)`: (`calificacion`, `total`) para 5, 4, 3, 2 y 1 estrellas, siempre
  5 filas en ese orden (0 donde no hay; una agencia inexistente o no habilitada da 5 filas en 0), con la misma
  visibilidad que `resenas_publicas`. Las dos son `security definer`, `stable`, con `search_path` fijo y solo
  `authenticated` (ni anon ni `service_role`).
- Solo `service_role` (las llama el servidor, no la app): `crear_intento_pago` (si el viaje de la
  reserva ya salió responde `RESERVA_YA_SALIO`, HTTP 409 en `pagos-iniciar`; el checkout vence a
  más tardar en la salida),
  `aplicar_resultado_pago`, `cancelar_reserva`, `registrar_resultado_reembolso` y `cancelar_salida` (la llama
  `salidas-cancelar` con el usuario del JWT como actor).
- Solo admin o `service_role`: `generar_liquidaciones`, `generar_anticipos`,
  `ejecutar_liquidacion`.
- **Crons (pg_cron):** `expirar-reservas-pendientes` cada 5 minutos, `anticipos-por-hora`
  cada hora y `liquidacion-semanal` los lunes a las 06:00 hora de Bogotá (11:00 UTC).

## Verificación de agencias y cumplimiento (migración 0002)

`supabase/migrations/0002_verificacion_cumplimiento.sql` agrega:

- **Vigencia del RNT:** `rnt_vigente_hasta`, `verificado_at`, `verificado_por` y
  `motivo_rechazo` en `agencies`. Una agencia solo vende si está *verificada y con RNT
  vigente* (`agencia_habilitada()`); se aplica en las políticas RLS del catálogo, al
  publicar planes y dentro de `create_booking`. Supuesto: renovación anual, por
  defecto hasta el 31 de marzo del año siguiente (confirmar con la normativa vigente).
- **Re-verificación automática:** si una agencia verificada cambia su RNT o su
  matrícula, vuelve a `pendiente` y sus planes se ocultan hasta revisarla.
- **Historial auditable:** `agency_verification_log` (registro, verificación,
  rechazo con motivo, re-verificación y renovaciones), visible para admin y dueño.
- **Ley 1581 de 2012:** autorización expresa (casillas no marcadas) en el registro
  del viajero y de la agencia; la evidencia se guarda en `consents` con versión y
  fecha. Si cambia la versión (`version_documentos_legales()`), la app y el panel
  piden aceptar de nuevo. Textos en `apps/panel/src/features/legal/model/legal.ts` y
  `apps/viajero/src/core/legal/legal-document.ts` (**borradores** para revisión jurídica).
- **Seguridad:** el rol `admin` ya no se puede pedir desde los metadatos del registro
  (solo `raw_app_meta_data`), y los viajeros ya no ven correos ni teléfonos de agencias
  pendientes o rechazadas.

| `0028_compradores_plan.sql` | Compradores de un plan para la página del plan del panel: `compradores_plan(p_plan_id)` lista todas las reservas del plan con nombre corto y `datos_disponibles`; `datos_comprador(p_booking_id)` da los datos completos de UNA reserva. La regla vive en `comprador_con_datos` (sin permisos para nadie): confirmadas siempre y completadas hasta 30 días después de la salida; todo lo demás responde `DATOS_NO_DISPONIBLES`, el mismo error para otra agencia, reserva inexistente, pendiente o cancelada. Solo `authenticated` y solo la agencia dueña; nunca la foto |
| `0029_registro_civil.sql` | `document_type` suma `rc` (Registro civil) para acompañantes menores de edad; va sola porque un valor nuevo de enum no se puede usar en la misma transacción que lo agrega |
| `0030_acompanantes.sql` | Datos de los acompañantes al comprar: `profiles.celular_emergencia`; tabla `booking_companions` (nombre completo, fecha de nacimiento, documento, celular —opcional para menores— y celular de emergencia; RLS: solo quien compra lee los suyos, nadie escribe directo); `guardar_acompanantes(p_booking_id, p_acompanantes, p_autorizacion)` valida y reemplaza los `pax - 1` acompañantes de una reserva propia pendiente y guarda la declaración de autorización (`bookings.autorizacion_acompanantes_at`); menor = menos de 18 años a la fecha de la salida (`cc` solo mayores, `rc` solo menores); celulares de Colombia o internacionales `+`. `crear_intento_pago` rechaza `PERFIL_INCOMPLETO` y `ACOMPANANTES_INCOMPLETOS`: la regla de datos obligatorios para pagar ya no vive solo en la app. `viajeros_reserva(p_booking_id)` da al panel quien compra y sus acompañantes con la regla de `comprador_con_datos`. Al borrar una cuenta se borran sus acompañantes. Versión legal `v4-2026-12` |

Pruebas SQL: ver [Pruebas](#pruebas) (siempre dentro de `begin … rollback`).

Los documentos legales están en la versión **`v4-2026-12`**: describen los pagos con Wompi
en modo prueba; la política de datos nombra la fecha de nacimiento, el documento y la foto de
perfil (0019) y, desde la v4, los datos de los acompañantes, el contacto de emergencia, la
declaración de autorización de quien compra y el trato de los menores de edad (0030). Quien aceptó
una versión anterior debe volver a aceptarla al entrar: la base, la app y el panel tienen que
estar en la misma versión o el consentimiento responde `VERSION_DESACTUALIZADA`.

## Configurar Wompi en modo prueba

Sin llaves la app arranca, pero **pagar responde `SOLO_MODO_PRUEBA`**. Para probar el
pago completo:

1. Crea una cuenta gratis en <https://comercios.wompi.co> e ingresa a la sección
   **Desarrolladores** (ambiente de pruebas / sandbox).
2. Copia la plantilla de variables (el archivo real está en `.gitignore`: **nunca lo subas ni
   pegues sus valores en un chat, issue o PR**):

   ```bash
   cp supabase/functions/.env.example supabase/functions/.env
   ```

3. Edita `supabase/functions/.env` y reemplaza los cuatro valores `REEMPLAZAR` por tus
   llaves **de prueba**:

   | Variable | Prefijo | Dónde está en Wompi |
   |---|---|---|
   | `WOMPI_PUBLIC_KEY` | `pub_test_` | Desarrolladores → Llaves del API |
   | `WOMPI_PRIVATE_KEY` | `prv_test_` | Desarrolladores → Llaves del API (secreta) |
   | `WOMPI_EVENTS_SECRET` | `test_events_` | Desarrolladores → Secretos para integración técnica → Eventos |
   | `WOMPI_INTEGRITY_SECRET` | `test_integrity_` | Desarrolladores → Secretos para integración técnica → Integridad |

   Deja `WOMPI_ENV=sandbox`, `WOMPI_API_URL=https://sandbox.wompi.co/v1` y
   `WOMPI_CHECKOUT_URL=https://checkout.wompi.co/p/` como vienen.
4. Con el stack corriendo (`supabase start`), sirve las funciones y déjalas abiertas:

   ```bash
   supabase functions serve --env-file supabase/functions/.env
   ```

   Si cambias el `.env`, reinicia este comando y espera el mensaje «Serving functions».

**Qué significa `SOLO_MODO_PRUEBA`:** es la guardia del servidor. Si alguna llave no tiene
prefijo de prueba, falta, o la URL de la API/checkout no es la de sandbox de Wompi, las cinco
funciones (`pagos-*`, `reservas-cancelar` y `salidas-cancelar`) responden `503 {"error":"SOLO_MODO_PRUEBA"}` y no
hacen nada (`cuenta-eliminar` no pasa por la guardia: no toca pagos). Si lo ves, revisa que
las cuatro llaves estén completas y sean de prueba.

**Webhook (opcional en local).** Wompi solo puede avisar a una URL pública; tu
`http://127.0.0.1:54331` no lo es. Por eso en local **el pago se confirma igual**: al volver
del checkout la app llama a `pagos-verificar`, que consulta la transacción a Wompi desde el
servidor (y existe el botón «Ya pagué, verificar» en la reserva pendiente). Si además quieres
recibir los eventos reales, expón el puerto 54331 con un túnel público (por ejemplo
`ngrok http 54331` o `cloudflared tunnel --url http://127.0.0.1:54331`; no vienen incluidos ni
se probaron en este repositorio) y registra en Wompi → Desarrolladores → *URL de eventos*:
`https://<tu-túnel>/functions/v1/pagos-webhook`. Ese túnel expone todo el API local mientras
esté abierto: ciérralo al terminar.

### Datos de prueba de Wompi (sandbox)

Se escriben en la página de pago de Wompi (la app también los muestra en el checkout).
Fuente: documentación de Wompi, sección «Datos de prueba en Sandbox»
(<https://docs.wompi.co>).

| Método | Resultado **aprobado** | Resultado **rechazado** |
|---|---|---|
| Tarjeta | `4242 4242 4242 4242` (vencimiento futuro, CVC de 3 dígitos cualquiera) | `4111 1111 1111 1111` (ídem) |
| Nequi | celular `3991111111` | celular `3992222222` |
| PSE | banco con código `1` | banco con código `2` |
| Daviplata | OTP `574829` | OTP `932015` |
| Bancolombia | se elige el resultado en la pantalla de simulación de Wompi | ídem |

## Despliegue

| Qué | Dónde | Cómo se publica |
|---|---|---|
| Panel de agencias | <https://diverso-panel.vercel.app> | Vercel, proyecto `diverso-panel` (raíz `apps/panel`) |
| Landing | <https://diverso-landing.vercel.app> | Vercel, proyecto `diverso-landing` (raíz `apps/landing`) |
| APK de la app del viajero | [GitHub Releases](https://github.com/nuthelk/diverso-app-practicas/releases/latest) | A mano, firmado con la llave de Diverso ([guía](apps/viajero/README.md#apk-de-release-firma-y-publicación)) |

- **Producción en Vercel:** los dos proyectos están conectados a este repositorio, en la cuenta `nuthelk`. Cada
  fusión a `main` publica los dos en producción, y cada PR recibe una URL de vista previa por proyecto.
- **Variables del panel:** `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY`, esta última con la llave **publicable** del
  proyecto de Supabase en la nube. Están en la configuración del proyecto en Vercel, para producción y vista previa.
  Nunca la llave `service_role`.
- **Variables de la landing:** no tiene variables de entorno; sus datos van en
  [`apps/landing/src/config/site.ts`](apps/landing/README.md).
- **Rutas del panel:** usa URLs con `#/`, así que no necesita reglas de reescritura en el hosting.

## Cómo correr (desarrollo local)

Requisitos: Docker Desktop corriendo, Node (para la app del viajero y el panel; se usó la 24),
Supabase CLI y, para probar en un teléfono, la app **Expo Go**. Los comandos con
`eval`/`(echo …)` están pensados para bash (en Windows, Git Bash).

```bash
cd diverso-app

# 1. Levantar el stack local (Postgres, Auth, REST, Studio en 127.0.0.1:54331)
supabase start
supabase db reset        # SOLO la primera vez: aplica migraciones + seed demo (¡borra tus datos locales!)
# Si ya tienes datos propios en la base local, usa en su lugar:
#   supabase migration up --local

# 2. Edge Functions de pagos (ver «Configurar Wompi en modo prueba»), en otra terminal
supabase functions serve --env-file supabase/functions/.env

# 3. App del viajero en web, en el puerto 8080
cd apps/viajero
npm install
cp .env.example .env     # ver «Configurar la app del viajero» abajo
npx expo start --web --port 8080              # abre http://localhost:8080

# 4. Panel de agencias (React 19 + TypeScript + Vite + React Router + Tailwind 4)
cd ../panel
npm install
npm run dev            # desarrollo con Vite (http://localhost:5173; URLs #/ruta)
npm run check          # chequeo de tipos (tsc --noEmit)
npm test               # pruebas (vitest)
npm run build          # producción → dist/ (servir con cualquier estático)
```

### Configurar la app del viajero

La app lee `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_KEY` de `apps/viajero/.env` (copia de
`.env.example`; `.env` no se versiona). El Supabase local de Diverso escucha en
**`http://127.0.0.1:54331`** (puerto `[api]` de `supabase/config.toml`; **54331, no el 54321** por
defecto de Supabase) y la key es la publicable que imprime `supabase status`. Sin `.env` la app usa
esos mismos valores locales (`apps/viajero/src/core/config/diverso-config.ts`). Expo incrusta las
variables `EXPO_PUBLIC_*` al empaquetar: si cambias el `.env`, reinicia `npx expo start`.

**¿Por qué el puerto 8080?** Después de pagar, Wompi devuelve al viajero a una URL de retorno
y el servidor solo acepta las de una lista de permitidos (para que nadie pueda redirigir el
resultado de un pago a un sitio ajeno). Por defecto: la app web local en los puertos **8080 y
3000** y `https://diverso.app/pago/resultado` (la URL que intercepta el WebView móvil). Con el
puerto por defecto de Expo (8081) el pago web se rechaza: si necesitas ese u otro puerto u origen,
defínelo en `supabase/functions/.env` (y reinicia `functions serve`); esa variable **reemplaza**
la lista por defecto, así que repite lo que sigas necesitando:

```bash
PAGOS_REDIRECT_ALLOWLIST=http://localhost:8081/,https://diverso.app/pago/resultado
```

(una entrada que termina en `/` autoriza cualquier ruta de ese origen; una con ruta exacta,
solo esa ruta).

### Probar en Android o iOS

```bash
cd apps/viajero
npx expo start         # escanea el QR con Expo Go (o pulsa «a» para abrir el emulador de Android)
```

El `127.0.0.1` del `.env` es el propio teléfono o emulador, no el PC, así que cambia
`EXPO_PUBLIC_SUPABASE_URL` y reinicia `npx expo start`:

- **Emulador de Android:** `http://10.0.2.2:54331` (el host del PC visto desde el emulador).
- **Celular con Expo Go (por USB o en la misma red WiFi):** la IP LAN del PC, por ejemplo
  `http://192.168.1.4:54331`; si el firewall de Windows bloquea, permite el puerto 54331 en entrada.

En Android e iOS el checkout de Wompi se abre en un WebView dentro de la app. Los builds
instalables (EAS) y su firma y publicación están fuera del alcance actual.

Los puertos del stack se movieron al rango 5433x (`supabase/config.toml`) para no
chocar con otros proyectos Supabase de la máquina.

### Cuentas demo (contraseña: `demo1234`)

En la app del viajero el botón «Usar cuenta demo» (rellena `viajero@demo.com`) solo aparece en
desarrollo (`__DEV__`, es decir, con `npx expo start`); en una build de producción no existe.

| Cuenta | Rol | Para ver |
|---|---|---|
| `viajero@demo.com` | Viajero | Catálogo, reservar, mis reservas (2 próximas + historial con reseñas); con fecha de nacimiento, cédula, celular y contacto de emergencia (paga sin pasar por «Completa tus datos»; con 2 o más personas, el checkout pide los datos de cada acompañante) |
| `santiago@demo.com` | Viajero | Segundo viajero con historial, sin los datos del paso 2 (ve «Completa tus datos» en Perfil y antes de pagar) |
| `graffiti@demo.com` | Agencia verificada | Panel completo: 3 planes, ventas reales del seed |
| `patrimonio@demo.com` | Agencia pendiente | Banner de "en verificación", planes en borrador |
| `ecoandes@demo.com` | Agencia verificada | 5 planes, más volumen |
| `admin@demo.com` | Admin | Verificación de agencias (aprobar la pendiente) |
| `camila@`, `juandavid@`, `mariana@`, `sebastian@`, `daniela@`, `andres@`, `laura@`, `esteban@` (`@demo.com`) | Viajeros | Autores de las reseñas demo: cada plan publicado tiene de 3 a 6 opiniones (2 a 5 ★) |

Las reseñas extra viven en `supabase/seed.sql`, entre `-- BEGIN opiniones_demo` y `-- END opiniones_demo`.
El bloque es idempotente; para cargarlo en una base ya sembrada sin `db reset`:

```bash
sed -n '/^-- BEGIN opiniones_demo/,/^-- END opiniones_demo/p' supabase/seed.sql \
  | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1 -1
```

## Pruebas

Desde la raíz del repo, con `supabase start` corriendo. Conteos de la última corrida completa:

| Suite | Comando | Pruebas |
|---|---|---|
| SQL 0002 (verificación y cumplimiento) | ver «Pruebas SQL» | 27 |
| SQL 0003 (pagos y reembolsos) | ver «Pruebas SQL» | 94 |
| SQL 0004 (dispersiones) | ver «Pruebas SQL» | 157 |
| SQL 0005 (endurecimiento) | ver «Pruebas SQL» | 81 |
| SQL 0006 (notas de política) | ver «Pruebas SQL» | 49 |
| SQL 0007 (notas sin reglas de reembolso) | ver «Pruebas SQL» | 62 |
| SQL 0008 (cancelar solo antes de la salida) | ver «Pruebas SQL» | 14 |
| SQL 0009 (agencias públicas) | ver «Pruebas SQL» | 24 |
| SQL 0011 (búsqueda sin tildes) | ver «Pruebas SQL» | 11 |
| SQL 0012 (no reservar ni pagar tras la salida) | ver «Pruebas SQL» | 24 |
| SQL 0013 (el checkout vence en la salida) | ver «Pruebas SQL» | 8 |
| SQL 0014 (RLS: reservas ajenas y consentimientos) | ver «Pruebas SQL» | 10 |
| SQL 0015 (quiénes van y reseñas recientes) | ver «Pruebas SQL» | 48 |
| SQL 0016 (nombre corto sin correos ni teléfonos) | ver «Pruebas SQL» | 15 |
| SQL 0017 (la dueña edita los datos de su agencia) | ver «Pruebas SQL» | 15 |
| SQL 0018 (todas las reseñas de la agencia, paginadas) | ver «Pruebas SQL» | 39 |
| SQL 0019 (datos del viajero, fotos de perfil y versión legal) | ver «Pruebas SQL» | 87 |
| SQL 0021 (la agencia cancela una salida) | ver «Pruebas SQL» | 90 |
| SQL 0022 (cuentas eliminables: historial anónimo, bloqueos y guardia) | ver «Pruebas SQL» | 74 |
| SQL 0023 (la agencia responde reseñas: una por reseña, RLS y `responder_resena`) | ver «Pruebas SQL» | 86 |
| SQL 0024 (reseñas públicas con nombre corto, respuesta y distribución) | ver «Pruebas SQL» | 50 |
| SQL 0025 (editar una reseña: promedio al día y sin mover plan ni reserva) | ver «Pruebas SQL» | 37 |
| SQL 0026 (fotos de los planes: bucket, nombres del contrato y máximo 5 por plan) | ver «Pruebas SQL» | 61 |
| SQL 0027 (punto de encuentro en el mapa: coordenadas completas, en rango y editables solo por la dueña) | ver «Pruebas SQL» | 41 |
| SQL 0032 (registro de agencias: una por dueño y solo rol `agencia` inscribe) | ver «Pruebas SQL» | 13 |
| Edge Functions, HTTP de punta a punta (mock de Wompi; incluye `salidas-cancelar` y `cuenta-eliminar`) | `python -I -B supabase/functions/_tests/test_pagos.py` | 57 |
| Vectores de Wompi (firmas, checksum, guardia, URL de retorno) | `node --test supabase/functions/_tests/vectores_wompi.test.ts` | 14 |
| Reembolsos de una salida cancelada (de a 3, presupuesto de tiempo, uno que falla) | `node --test supabase/functions/_tests/refund_batch.test.ts` | 4 |
| Eliminación de la cuenta (orden de los pasos, fallos de Storage o Auth, carrera con la guardia, adaptadores) | `node --test supabase/functions/_tests/account_deletion.test.ts` | 18 |
| Panel React (vitest) | `npm test --prefix apps/panel` | 1111 (80 archivos) |
| App del viajero (jest-expo + Testing Library) | `cd apps/viajero && npm test` | 1016 (89 suites), más `npm run typecheck` (`tsc --noEmit`) |
| Integración anti-sobreventa de la app del viajero | incluida en `npm test` | Solo con `SUPABASE_SERVICE_ROLE_KEY` en el entorno; sin ella se omite |

### Pruebas SQL: siempre dentro de `begin … rollback`

Los archivos de `supabase/tests/` crean y modifican datos. **Nunca los ejecutes sueltos con
`psql -f`** (una vez dejaron cambios en los datos demo): envuélvelos para que todo termine en
`rollback`, sin `supabase db reset`:

```bash
(echo 'begin;'; cat supabase/tests/0003_pagos_wompi.sql; echo 'rollback;')   | docker exec -i supabase_db_diverso-app psql -U postgres -v ON_ERROR_STOP=1
```

Cambia el nombre del archivo para las demás (`0002_verificacion_cumplimiento`,
`0004_dispersiones`, `0005_endurecimiento_pagos`, `0006_politica_notas`,
`0007_notas_sin_politica`, `0008_cancelar_antes_de_salir`, `0012_reservar_antes_de_salir`, `0013_checkout_vence_en_la_salida`, `0014_rls_resena_ajena`, `0015_quienes_van`, `0016_nombre_corto_seguro`, `0017_editar_datos_agencia`, `0018_resenas_agencia`, `0019_datos_viajero`, `0021_salida_cancelada`, `0022_cuenta_eliminable`, `0023_respuestas_resenas`, `0024_resenas_publicas`, `0025_resenas_edicion_segura`, `0026_fotos_planes`, `0027_punto_encuentro_mapa`, `0032_agency_signup`). Si una aserción
falla, `psql` se detiene con `FALLA: …` y el código de salida es distinto de 0; si pasan todas,
sale con 0 (los avisos «already a transaction in progress» de los archivos que traen su
propio `begin` son normales).

Todas juntas, con `supabase test db` (local; corre cada archivo con `pg_prove`). Cada archivo
trae su propio `begin` sin `commit` y termina con una salida TAP mínima (`1..1` / `ok 1`) que
solo se imprime si llegó al final sin error: así `pg_prove` marca `ok` o `FAIL` por archivo y no
queda nada guardado. Un archivo nuevo copia ese pie (ver el final de cualquiera).

### Pruebas HTTP de pagos y humo con el mock de Wompi

No necesitan llaves reales: `test_pagos.py` levanta un Wompi falso
(`supabase/functions/_tests/mock_wompi.py`) y sirve las funciones él mismo con
`WOMPI_ENV=mock` (cierra primero tu propio `functions serve` si lo tienes abierto). Crea
viajeros, agencias, un admin, planes, reservas y fotos de perfil desechables y los borra al terminar, también las
reservas que quedaron anónimas al eliminar una cuenta (no usa las cuentas demo para cancelar salidas ni para eliminar
cuentas). El mock puede simular un Wompi caído para los reembolsos (`refund_force: "unavailable"`, o solo
para algunas transacciones con `refund_force_tx`).

```bash
python -I apps/viajero/scripts/smoke_pago_mock.py            # humo: pago aprobado (4242…) y rechazado (4111…), con cancelación y reembolso
python -I apps/viajero/scripts/smoke_pago_mock.py --servir   # solo deja el mock y las funciones servidos hasta Ctrl+C
```

### Pruebas de la app del viajero

```bash
cd apps/viajero
npm test               # jest-expo + Testing Library; tests en tests/ (espejo de src/)
npm run typecheck      # tsc --noEmit
```

Las pruebas no necesitan Supabase, salvo la de integración:

```bash
eval "$(supabase status -o env | sed 's/^/export SUPABASE_/')"   # bash: exporta SUPABASE_SERVICE_ROLE_KEY, SUPABASE_API_URL…
cd apps/viajero && npx jest tests/integration
```

- `tests/integration/anti-sobreventa.test.ts` — integración contra el Supabase local: carrera por
  el último cupo (nunca se sobrevende), una sola reserva pendiente por fecha
  (`RESERVA_PENDIENTE_EXISTENTE`), y que `confirm_payment`/`cancel_booking` ya no existen y las
  funciones de pago son solo del servidor. Lo que escribe en la base lo limpia con la llave
  `service_role`, que se lee **solo** de `SUPABASE_SERVICE_ROLE_KEY` (nunca va en el repo); sin
  esa variable el archivo entero se omite. La URL sale de `EXPO_PUBLIC_SUPABASE_URL` o, si no
  está, de `http://127.0.0.1:54331`.

Qué cubre cada carpeta de `apps/viajero/tests/` (espejo de `src/`):

| Carpeta | Qué prueba |
|---|---|
| `core/` | TypeScript puro: modelos y enums de la base, errores, utilidades de fecha, moneda, hora de Bogotá y búsqueda, documentos legales, comparación, configuración, y los *services* y *repositories* de `data/` con un Supabase falso |
| `ui/` | Sistema de diseño: tokens claro/oscuro, tipografía, transiciones, `ThemeProvider` y componentes compartidos (`Text`, plan, precio y puntaje, calificación, avatar…) |
| `features/` | Por funcionalidad (`auth`, `catalog`, `plan`, `agencies`, `checkout`, `bookings`, `profile`, `legal`, `shell`, `compartido`): los view models con `renderHook` y repositorios falsos, y las vistas con Testing Library; además, los providers globales de sesión y consentimiento |
| `router/` | Las reglas de navegación como funciones puras: `sesionRedirect`, la tabla de rutas y `volverSeguro` |
| `app/` | Las rutas de Expo Router montadas de punta a punta: arranque, cada ruta con sus parámetros, el layout real y el guard de consentimiento |
| `composition/` | La raíz de composición: que las pantallas reciben los repositorios por Context |
| `integration/` | La anti-sobreventa contra el Supabase local (arriba) |
| `support/` | Ayudas compartidas, no son pruebas: repositorios, Supabase y router falsos, montaje de pantallas |

### Métricas

Las consultas de la métrica Norte y de la tabla 18 del Anexo 8 están versionadas en
[`supabase/metricas/`](supabase/metricas/README.md) (solo lectura); ahí está cómo ejecutarlas.

## Modelo de datos (resumen)

`profiles` (rol) · `agencies` (RNT, matrícula, estado_verificacion, comisión 12%)
· `plans` (ficha estandarizada: incluye, itinerario jsonb, precio final COP,
política de cancelación por horas + `politica_notas`) · `plan_dates` (cupo_total/cupo_disponible por fecha)
· `bookings` (con la política congelada al reservar) · `payment_attempts` (intentos de pago,
solo servidor) · `payments` (pago aprobado, con id y método de la transacción de Wompi)
· `refunds` · `agency_payout_accounts` (cuenta para dispersiones, protegida por RLS)
· `liquidaciones` y `liquidacion_items` · `reviews` (unique por booking)
· vista `agency_sales` (comisión y saldo). Las RPC y funciones programadas están en
[Arquitectura](#rpc-y-tareas-programadas).

## Decisiones y notas

- **App del viajero:** Expo SDK 58 (`expo ~58.0.26`), React Native 0.88.1 y React 19.3.0, con
  Expo Router (rutas tipadas) y TypeScript `strict` (versiones en `apps/viajero/package.json`).
- **Tokens de diseño del viajero** (`apps/viajero/src/ui/theme/`): `temaClaro` y `temaOscuro`
  (`tema.ts`, con el `ColorScheme` de `colores.ts`), `DiversoColors` (los colores que no están en el
  `ColorScheme`: dorado de las estrellas, píldoras de estado, «pocos cupos», fondos sobre foto),
  `AppText` (escala de tamaños de letra, `tipografia.ts`), `AppRadios` y `AppInsets` (radios y
  espaciados repetidos, `medidas.ts`), sombras y movimiento; las pantallas leen el tema activo con
  `useTheme()` (`ThemeProvider`). No se escriben colores, tamaños de letra ni radios sueltos en los
  componentes.
- **Pasarela en modo prueba** (decisión del usuario): `WompiPaymentGateway` (en
  `apps/viajero/src/core/data/repositories/payment-gateway.ts`, detrás de la abstracción `PaymentGateway`) inicia y verifica el pago
  llamando a las Edge Functions; la plataforma opera solo con transacciones de prueba hasta
  que se decida lo contrario.
- **Marca:** el colibrí de la primera versión de la app. La máscara maestra
  (`apps/viajero/assets/logo_diverso.png`, negro + alfa) la dibuja `DiversoLogo`
  teñida con el color que pida cada pantalla; el panel usa una copia como máscara CSS
  (`apps/panel/public/logo_diverso.png`). Todos los íconos salen de esa máscara, ave blanca
  sobre `#0E6E4F`: `python -I -B tools/iconos/generar_iconos.py` (requiere Pillow) regenera los de
  Expo en `apps/viajero/assets/` (ícono, ícono adaptativo de Android, pantalla de arranque clara y
  oscura y favicon web, que lee `app.json`) y los del panel (favicon y PWA); la zona segura y los
  márgenes por plataforma están documentados en el script.
  La pantalla de arranque muestra solo el colibrí grande, sin círculo ni fondo
  (`splash-colibri.png` verde sobre blanco en claro y `splash-colibri-oscuro.png` menta en oscuro).
- **Ley 1581/2012:** autorización expresa con evidencia en `consents` (ver migración 0002);
  política y términos legibles en la app (`/legal/...`) y en el panel (`#/legal/...`).
  **PCI-DSS:** la plataforma no almacena datos de tarjeta: se digitan en la página de Wompi.
- **Seed:** 12 agencias (11 verificadas), 30 planes con destinos y precios reales
  de Antioquia (Guatapé, Jardín, Jericó, Santa Fe, Río Claro, Comuna 13…),
  ~610 fechas futuras con cupos y historial con reseñas.
