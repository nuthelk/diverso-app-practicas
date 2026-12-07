# Datos de los acompañantes al comprar

Rama `feat/companions-at-checkout`. Cuando una persona registrada compra un plan para varias personas, la app pide los
datos de cada acompañante antes de pagar; la base los valida y la agencia los ve con la regla de la 0028.

## Specs

- **S1** — Pedido: «cuando un usuario desde la app ya registrado compra un plan para varias personas deberiamos de pedir
  la informacion de las demas personas, se necesita
  Nombre completo:
  Fecha de nacimiento
  tipo de documento
  Docuemnto de identidad
  Celular
  Celular de contacto de emergencia»
- **S2** — Decisión «Antes de pagar (recomendado)»: «Obligatorios para pagar, igual que los del comprador hoy. La lista de
  la agencia siempre queda completa; la compra tiene un paso más.»
- **S3** — Decisión «Sí, a todos (recomendado)»: «Quien compra también viaja: se agrega el contacto de emergencia a sus
  datos de viajero, así la lista tiene lo mismo para todos.»
- **S4** — Decisión «Se permiten (recomendado)»: «Se agrega Registro civil como documento; el celular del menor es
  opcional y el de emergencia obligatorio; el comprador declara ser su representante o tener su autorización.»
- **S5** — Decisión «Política v4 + declaración al comprar (recomendado)»: «Texto nuevo sobre acompañantes y menores en la
  política (todos re-aceptan una vez) y una casilla en el pago: «Tengo autorización de mis acompañantes…».»

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|----|-------|------|--------|--------|
| T1 | S1-S5 | worker base: migraciones 0029/0030, pruebas SQL, `pagos-iniciar` | hecho | `1f2dde7`, `8931aa9` |
| T2 | S1-S5 | worker app del viajero: datos del comprador, paso de acompañantes, declaración, política v4 | hecho | `8ee3129`, `e5160c7`, `67935a1`, `c8acac3` |
| T3 | S1, S3, S5 | worker panel: «Ver datos» con acompañantes y emergencia, política v4 | hecho | `ec1b7ae`, `67935a1`, `c8acac3` |
| T4 | S1-S5 | verificación independiente (Risk: items 1, 2, 3) + revisión RDD | hecho: verificación PASS, RDD aprobada (L6) | `8931aa9`, ver L6 |
| T5 | S5 | inline: subir 0029/0030 a la nube solo con confirmación explícita y junto con app y panel en v4 | hecho tras el merge del PR #15 (`d4b77b6`); ver L4 de `departure-page.md` | — |

## Contrato

### Reglas comunes (base, app y panel dicen lo mismo)

- **Viajeros de una reserva:** quien compra (su perfil) + `pax - 1` acompañantes.
- **Acompañante:** `nombre` (nombre completo: al menos dos palabras, 3–120 caracteres), `fecha_nacimiento` (no futura en
  America/Bogota, desde 1900-01-01), `tipo_documento` (`cc`, `ce`, `ti`, `pasaporte`, `ppt`, `rc`), `numero_documento`
  (normalizado sin espacios, puntos ni guiones, en mayúsculas, `^[A-Z0-9]{4,20}$`; solo dígitos salvo pasaporte, igual que
  `documentNumberProblem`), `celular` y `celular_emergencia`.
- **Menor de edad:** menos de 18 años **a la fecha de la salida** (`plan_dates.fecha`). Su `celular` es opcional; el de
  emergencia es obligatorio. `cc` solo para mayores de edad; `rc` (Registro civil) solo para menores.
- **Celulares de acompañantes y de emergencia:** celular colombiano `^3\d{9}$` (se acepta con prefijo 57 y se guarda en
  10 dígitos) o internacional `^\+[1-9]\d{7,14}$`. El celular del comprador (`profiles.telefono`) no cambia su regla.
- **Contacto de emergencia del comprador:** `profiles.celular_emergencia`, misma regla de celular; pasa a ser parte de los
  datos obligatorios para pagar (`hasTravelerDetails`).
- **Declaración (pax > 1):** casilla obligatoria al guardar acompañantes: «Declaro que mis acompañantes me autorizaron a
  compartir sus datos con Diverso y con la agencia de este plan para el viaje y el seguro, o que soy su madre, padre o
  representante legal si son menores de edad.» Se guarda como `bookings.autorizacion_acompanantes_at`.

### Base (T1)

- `0029_registro_civil.sql`: `alter type public.document_type add value if not exists 'rc';` sola en su archivo (un
  valor nuevo de enum no se puede usar en la misma transacción que lo agrega).
- `0030_acompanantes.sql`:
  - `profiles.celular_emergencia text` con check de formato.
  - `bookings.autorizacion_acompanantes_at timestamptz`.
  - Tabla `public.booking_companions`: `id uuid pk`, `booking_id uuid not null references bookings on delete cascade`,
    `orden smallint not null` (1..pax-1, `unique (booking_id, orden)`), `nombre`, `fecha_nacimiento`, `tipo_documento`,
    `numero_documento`, `celular` (null solo si es menor), `celular_emergencia`, `created_at`. Checks de formato.
    RLS activada: el viajero de la reserva lee las suyas; nadie escribe directo (todo por RPC).
  - `guardar_acompanantes(p_booking_id uuid, p_acompanantes jsonb, p_autorizacion boolean)` — `security definer`,
    `search_path` fijo, solo `authenticated`. Exige: la reserva es de `auth.uid()` (si no: `RESERVA_NO_EXISTE`), está
    `pendiente_pago` y no venció (`RESERVA_NO_EDITABLE`), el arreglo trae exactamente `pax - 1` (`ACOMPANANTES_CANTIDAD`),
    cada uno cumple las reglas (`ACOMPANANTE_INVALIDO`), y `p_autorizacion` es true si `pax > 1`
    (`AUTORIZACION_REQUERIDA`). Reemplaza los acompañantes de la reserva en una transacción y fija
    `autorizacion_acompanantes_at = now()`.
  - `crear_intento_pago`: además de lo que ya revisa, rechaza con `PERFIL_INCOMPLETO` si al comprador le falta fecha de
    nacimiento, documento, celular o celular de emergencia, y con `ACOMPANANTES_INCOMPLETOS` si la reserva tiene menos de
    `pax - 1` acompañantes o le falta la autorización. `supabase/functions/pagos-iniciar` traduce los dos códigos para la
    app.
  - `viajeros_reserva(p_booking_id uuid)` — para el panel, misma regla y mismo error que `datos_comprador`
    (`public.comprador_con_datos` y `DATOS_NO_DISPONIBLES`): filas `(orden int, rol text ('comprador'|'acompanante'),
    nombre, tipo_documento, numero_documento, fecha_nacimiento, celular, celular_emergencia, correo)` — orden 0 es quien
    compra (correo de `auth.users`), 1..n los acompañantes (correo null). Nunca la foto. `datos_comprador` no se toca.
  - `version_documentos_legales()` → `'v4-2026-12'`.

### App del viajero (T2)

- «Datos del viajero» (`/registro/datos`): suma «Celular de contacto de emergencia».
- Checkout con `pax > 1`: paso «Tus acompañantes» antes de pagar, un formulario por acompañante (nombre completo, fecha de
  nacimiento, tipo y número de documento, celular —«opcional para menores de edad»—, celular de contacto de emergencia),
  la casilla de declaración y luego el pago. Reutiliza los validadores de `core/models/traveler-details.ts` y
  `DocumentTypeSelect` (con «Registro civil»). Guarda con `guardar_acompanantes` después de `create_booking` y antes de
  abrir el pago; los errores de la base se muestran en español.
- Política v4: `LEGAL_VERSION = 'v4-2026-12'` y los párrafos de abajo.

### Panel (T3)

- «Ver datos» usa `viajeros_reserva`: quien compra con su contacto de emergencia y, debajo, cada acompañante con sus
  datos («Menor de edad» cuando aplique). Sigue la nota «Datos compartidos para operar el viaje y el seguro (Ley 1581).»
- Política v4: `LEGAL_VERSION = 'v4-2026-12'` y los mismos párrafos.

### Política v4 (texto igual en app y panel)

- En los datos que se recogen, después del párrafo de «Viajeros, para poder pagar una reserva»: «Acompañantes: si
  reservas para varias personas, te pedimos de cada acompañante el nombre completo, la fecha de nacimiento, el tipo y
  número de documento, el celular (opcional para menores de edad) y un celular de contacto de emergencia. También te
  pedimos un celular de contacto de emergencia tuyo.»
- En las autorizaciones: «Al ingresar los datos de tus acompañantes declaras que te autorizaron a compartirlos con
  Diverso y con la agencia que presta el servicio, o que eres su madre, padre o representante legal si son menores de
  edad. Los usamos solo para atender la reserva, el seguro de viaje y la lista de viajeros.»
- En menores: «Los datos de niñas, niños y adolescentes se tratan respetando sus derechos prevalentes (Ley 1581, art. 7):
  solo pedimos los indispensables para el viaje y el seguro.»
- Reemplaza el párrafo «Cuando el panel de agencias lo permita…» por: «La agencia que presta el servicio ve la fecha de
  nacimiento, el documento, el celular y el contacto de emergencia de los viajeros de sus propias salidas, incluidos tus
  acompañantes, solo para el seguro y la lista de viajeros, y deja de verlos 30 días después del viaje. La foto de perfil
  no se comparte con las agencias.»

### Despliegue

Subir la versión legal obliga a todos a aceptar de nuevo. La base de la nube no puede pasar a `v4-2026-12` antes que el
panel y la app que se usan contra ella, o vuelve el error «Los documentos legales cambiaron» (L4 de
`plan-insights-page.md`). T5 se hace solo con confirmación explícita y avisando ese orden.

## Log

- **L1** — Pedido original: «creo que debemos de hacer alguna modificacion primero en la app y como funciona la compra,
  pues cuando un usuario desde la app ya registrado compra un plan para varias personas deberiamos de pedir la
  informacion de las demas personas, se necesita / Nombre completo: / Fecha de nacimiento / tipo de documento /
  Docuemnto de identidad / Celular / Celular de contacto de emergencia».
- **L2** — Decisiones: «Antes de pagar (recomendado)»; «Sí, a todos (recomendado)»; «Se permiten (recomendado)»;
  «Política v4 + declaración al comprar (recomendado)».
- **L3** — Evidencia (exploración): la regla «datos obligatorios para pagar» solo vive en la app
  (`features/checkout/traveler-details-gate.ts`, fail-open); `create_booking` (0021) y `crear_intento_pago` (0022) no
  revisan el perfil. No existe contacto de emergencia en ningún lado. `isValidPhone` solo acepta celulares de Colombia.
  `document_type` no tiene registro civil. La política v3 no habla de datos de terceros ni de menores acompañantes.
- **L4** — Criterios aplicados por el orquestador (no pedidos, derivados de L3): validación en la base, celulares
  internacionales solo para acompañantes y emergencia, edad a la fecha de la salida, `viajeros_reserva` nueva en vez de
  cambiar `datos_comprador`.
- **L5** — Evidencia de T1-T4:
  - Base local reseteada (`supabase db reset`, con OK de la persona usuaria): las 28 pruebas SQL pasan, 0030 con 147
    comprobaciones, 0019 con 85; `test_pagos.py` 59 OK; `node --test supabase/functions/_tests/*.test.ts` 42/42.
  - App del viajero: `npm install` instaló lo que el lockfile ya declaraba (`expo-image-picker`, Manrope; el lockfile no
    cambió); jest 197 suites, 3084 tests; `tsc --noEmit` exit 0. Panel: 2019 tests, `check` y `build` sin errores.
  - Verificación independiente: PASS en S1-S5 (abuso del JSON, acceso directo a la tabla, edad a la fecha de la salida,
    celulares, borrado de cuenta, REST anónimo, paridad legal). Se agregaron sus tres pruebas (`8931aa9`).
  - Decisiones de los workers que se mantienen: con `pax = 1` no se registra declaración; al borrar una cuenta se borran
    los acompañantes de sus reservas (trigger `bookings_borrar_acompanantes`); el seed le da contacto de emergencia a
    `viajero@demo.com` para que siga pagando sin «Completa tus datos».
  - La verificación encontró que la sección 4 de la política seguía diciendo «Otros viajeros y las agencias no pueden
    consultarlos»: se corrigió en app y panel (`c8acac3`). Quedan como advertencias menores: la base acepta `rc` en el
    perfil del comprador por la API (la app lo oculta) y un nombre enviado como objeto JSON se guarda como texto.
- **L6** — Revisión RDD: el rango completo (75 archivos, ~4200 líneas) excedió el presupuesto de contexto de los
  revisores (`lens_context_budget_exceeded`); se revisó el commit de alto riesgo `1f2dde7` solo (lineage
  `review-65a7d62b13fd7a1b`, lentes risk y reliability): **aprobada** y acusada. Hallazgos no bloqueantes, atendidos en
  la prueba 0030 (149 comprobaciones): R3-001 (que quien compra pueda guardar su `celular_emergencia` con su sesión:
  comprobado y fijado), R3-002 (la fecha de la declaración se lleva al 2000 antes de los rechazos para que la aserción
  detecte cambios), R3-003 (borrado real de la cuenta: cubierto por `8931aa9`).
