# Página del plan: estadísticas, salidas y compradores

Rama `feat/plan-insights-page`. Implementa el artboard `design/plan-insights/02-plan-page.html` (elegido; `01-side-drawer.html`
y `03-sales-plan-band.html` quedan como alternativas). Backend nuevo en `supabase/migrations/0028_compradores_plan.sql`.

## Specs

- **S1** — Pedido de la persona usuaria: «me gustaria que al seleccionar un plan se despliegue un lugar de estadisticas,
  informacion de lo que han comprado y de los que van en X fechas y asi». Elegido: «02 · Página del plan» — una página
  propia `#/planes/:id` («Espacio para todo a la vez (cifras, salidas, gráficos y la tabla de compradores) y enlace propio
  para volver o compartir; suma un nivel de navegación y una ruta nueva (#/planes/:id).»), a la que se llega desde la
  tarjeta del plan en Planes.
- **S2** — «en ventas no estamos pudiendo ver la informacion de quienes compraron». Decisión: «toda su informacion,
  aunque inicialmente solo muestre el nombre corto». Se ve el nombre corto («Laura V.») y los datos completos solo al
  pedirlos con «Ver datos».
- **S3** — Decisión «Solo pagadas (recomendado)»: «Confirmadas y completadas de sus propias salidas. Las pendientes de
  pago y canceladas muestran solo el nombre corto: la política habla de datos «estrictamente necesarios para atender la
  reserva».»
- **S4** — Handoff: «Implement it in the project's real stack. Use the artboard as the visual spec: map its parts to the
  project's existing components and styles, and do not copy the artboard HTML verbatim. Take colors, typography,
  spacing, radius and shadows from design/system.md, the project's token source.» Partes del artboard: cabecera (volver a
  Planes, foto, título, estado, línea meta, «Editar» y «Fechas y cupos»), selector de período, franja de cifras
  («Ventas pagadas», «Viajeros», «Comisión», «Saldo a recibir», «Ocupación promedio»), «Próximas salidas» con
  «Ver quiénes van», «Ventas por mes», «Medios de pago», «Estado de las reservas», «Última reseña» y la tabla
  «Compradores» con «Ver datos».
- **S5** — Base legal (política v3, `apps/panel/src/features/legal/model/legal.ts:56-67`): «Compartir con la agencia que
  presta el servicio los datos estrictamente necesarios para atender la reserva (nombre, número de personas, fecha y
  contacto).» y «la agencia que presta el servicio verá la fecha de nacimiento y el documento solo de los viajeros de sus
  propias salidas, y solo para el seguro y la lista de viajeros. La foto de perfil no se comparte con las agencias.»
- **S6** — Decisión «Sí, cuando pasen los tests»: «La pruebo en local y la subo a diverso-app-practicas con supabase db
  push; el panel que usas ya apunta allí.»
- **S7** — Decisión «Primer commit de la rama»: «Los commiteo como feat(sales) al inicio de la rama, separados de la
  página del plan.»

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|----|-------|------|--------|--------|
| T1 | S7 | inline | hecho | `e9a2c76`, `19ee3ee` |
| T2 | S2, S3, S5 | worker backend | pendiente | |
| T3 | S1, S2, S3, S4 | worker panel | pendiente | |
| T4 | S2, S3, S5 | verificación independiente (Risk: item 2) + revisión RDD del commit de T2 | pendiente | |
| T5 | S6 | inline: `supabase db push` a la nube tras T2/T4 | pendiente | |
| T6 | S4 | inline: comparación visual con el artboard y handoff «implemented» | pendiente | |

- **T2** — Migración `0028_compradores_plan.sql` con las dos funciones del contrato y su prueba
  `supabase/tests/0028_compradores_plan.sql`.
- **T3** — Ruta `planes/:id`, página, datos, prueba de árbol de rutas y enlace desde la tarjeta de Planes.

## Contrato

### Base (T2)

`public.compradores_plan(p_plan_id uuid)` — `language sql stable security definer set search_path = public`.
Devuelve **todas** las reservas del plan (cualquier estado) solo si el plan es de una agencia cuya
`owner_user_id = auth.uid()`; si no, cero filas. Sin datos personales:

| columna | tipo | origen |
|---|---|---|
| `booking_id` | uuid | `bookings.id` |
| `codigo` | text | `bookings.codigo` |
| `plan_date_id` | uuid | `bookings.plan_date_id` |
| `fecha` | date | `plan_dates.fecha` |
| `nombre_corto` | text | `public.nombre_corto_viajero(profiles.nombre)` |
| `pax` | int | `bookings.pax` |
| `monto_total` | numeric | `bookings.monto_total` |
| `comision` | numeric | la de `agency_sales` (misma fórmula, una sola fuente) |
| `saldo_agencia` | numeric | la de `agency_sales` |
| `estado` | `public.booking_status` | `bookings.estado` |
| `metodo` | `public.payment_method` | `payments.metodo` (null sin pago) |
| `created_at` | timestamptz | `bookings.created_at` (cuándo se hizo la reserva) |
| `datos_disponibles` | boolean | `estado in ('confirmada','completada')` |

Orden: `fecha desc, created_at desc`. Permisos: `revoke all ... from public, anon, service_role;`
`grant execute ... to authenticated;`.

`public.datos_comprador(p_booking_id uuid)` — `security definer set search_path = public`, plpgsql. Devuelve una fila
`(booking_id uuid, nombre text, tipo_documento public.document_type, numero_documento text, fecha_nacimiento date,
telefono text, correo text)` con `profiles.nombre`, los datos de la 0019, `profiles.telefono` y `auth.users.email`.
Solo si la reserva es de una salida de un plan de una agencia con `owner_user_id = auth.uid()` **y** su estado es
`confirmada` o `completada`; en cualquier otro caso (otra agencia, no existe, pendiente de pago, cancelada) lanza
`DATOS_NO_DISPONIBLES`, el mismo error para todo, para no revelar si la reserva existe. Nunca devuelve `foto_path`.
Mismos permisos que la anterior.

### Panel (T3)

- Error `DATOS_NO_DISPONIBLES` en `shared/api/errors.ts`: «Los datos de este viajero no están disponibles: solo se
  comparten los de reservas pagadas de tus salidas.»
- Nota junto a los datos completos: «Datos compartidos para operar el viaje y el seguro (Ley 1581).» Teléfono y correo
  como texto plano, sin enlaces ni chat. La marca «Propuesta: requiere habilitar estos datos en la base» del artboard
  no va: ya no es una propuesta.
- Los datos completos se piden **uno a uno** al pulsar «Ver datos» (no se traen todos con la lista) y se olvidan al
  ocultarlos.
- Período (`SegmentedControl`): «30 días», «3 meses» (por omisión), «6 meses», «Desde el inicio» (el artboard dice
  «Desde que se publicó», pero la base no guarda cuándo se publicó un plan). Cuenta las reservas **hechas** en el
  período (`created_at`) y acota cifras, «Ventas por mes», «Medios de pago», «Estado de las reservas» y la tabla
  «Compradores». «Ocupación promedio» mide las salidas pasadas cuya fecha cae en el período. «Próximas salidas» no
  depende del período.
- «Última reseña»: `resenas_publicas(p_agency_id, p_plan_id, 1, 0)` (0024, ya permitida a `authenticated`).
- `DataTable` gana una prop opcional para una fila de detalle bajo una fila («Ver datos»); no cambia lo que ya hace.

## Log

- **L1** — Pedido original: «una cosa, en el panel, en ventas no estamos pudiendo ver la informacion de quienes
  compraron, tambien [Image #1] , me gustaria que al seleccionar un plan se despliegue un lugar de estadisticas,
  informacion de lo que han comprado y de los que van en X fechas y asi, puedes hacer un canva con varios diseños para
  elegir» ([Image #1]: la tarjeta del plan «Comuna 13 + cable tour completo» en Planes).
- **L2** — Datos del comprador: «toda su informacion, aunque inicialmente solo muestre el nombre corto».
- **L3** — Diseños en `design/plan-insights/`: `01-side-drawer.html`, `02-plan-page.html`, `03-sales-plan-band.html`.
  Elegido: `02-plan-page.html` (handoff «Implement the design artboard design/plan-insights/02-plan-page.html»); los
  otros dos son alternativas.
- **L4** — Decisiones: «Solo pagadas (recomendado)»; «Sí, cuando pasen los tests»; «Primer commit de la rama».
- **L5** — Evidencia: la política v3 ya declara compartir nombre, contacto, fecha de nacimiento y documento con la
  agencia de la salida (S5). La 0015 decía «nunca teléfono, correo, documento»: S2/S3/S5 la reemplazan para reservas
  pagadas. `resenas_publicas` ya está permitida a `authenticated` (0024:112-113). Docker Desktop estaba apagado; se
  arrancó para las pruebas de base.
- **L6** — T1: `e9a2c76 feat(sales): filter sales by plan and pick the booking status from a dropdown` y
  `19ee3ee fix(panel): give field labels the detail line height so side controls line up`.
