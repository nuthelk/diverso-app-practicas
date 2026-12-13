# Página de la salida: lista de viajeros, impresión y check-in

Rama `feat/departure-page`. Implementa el artboard `design/departure-day/01-departure-page.html` (elegido; `02-guide-mobile.html`
y `03-printable-manifest.html` quedan como alternativas). Backend nuevo en `supabase/migrations/0031_salida_viajeros.sql`.

## Specs

- **S1** — Handoff: «Implement the design artboard design/departure-day/01-departure-page.html … Use the artboard as the
  visual spec: map its parts to the project's existing components and styles, and do not copy the artboard HTML
  verbatim. Take colors, typography, spacing, radius and shadows from design/system.md, the project's token source.»
  Artboard: «01 · Página de la salida (oficina)» — «Todo en un lugar: lista completa con check-in, descargas y avisos con
  historial; pensada para escritorio, en el celular del guía es densa y la tabla necesita ~960 px.»
- **S2** — Decisión de alcance «Lista + imprimir/CSV + check-in (recomendado)»: «La lista de viajeros con acompañantes,
  imprimir/PDF (impresión del navegador) y CSV, y el check-in guardado en la base. Los avisos quedan para una fase con
  notificaciones push.»
- **S3** — Pedido que origina el diseño: «que ves que hace falta? para que en panel de agencia sea realnmente util» →
  propuesta aprobada «Día de la salida»: lista de viajeros para el seguro y el guía, check-in el día de la salida.
- **S4** — Reglas de datos vigentes (0028 y 0030): datos completos solo de reservas pagadas (confirmadas; completadas
  hasta 30 días después de la salida), pendientes de pago con nombre corto, canceladas fuera de la lista; nunca la foto;
  teléfono y correo como texto plano; nota «Datos compartidos para operar el viaje y el seguro (Ley 1581).»
- **S5** — Pedido de la agencia (rama `feat/per-person-checkin`): un acompañante no tenía control de llegada, solo la nota
  «Llega con …». Cada persona se marca por separado (llegó / no se presentó), sea quien compra o un acompañante.

## Tasks

| ID | Specs | Ruta | Estado | Commit |
|----|-------|------|--------|--------|
| T1 | S2, S4 | worker base: `0031_salida_viajeros.sql` y su prueba | hecho | `f38f9dc`, `417b0cc` |
| T2 | S1-S4 | worker panel: ruta `salidas/:id`, página, imprimir/PDF, CSV, check-in, enlaces de entrada | hecho | `078f516`, `c9030be`, `b6efe8a`, ver L6 |
| T3 | S2, S4 | verificación independiente (Risk: item 2) + revisión RDD | hecho (L5, L6) | — |
| T4 | S1 | inline: comparación visual con el artboard y handoff «implemented» | hecho (L5) | — |
| T5 | S2 | inline: subir 0031 a la nube con confirmación explícita | hecho (aplicada en la nube desde el PR #16) | — |
| T6 | S5 | check-in por persona: `0033_per_person_checkin.sql`, su prueba y el panel (rama `feat/per-person-checkin`) | hecho en local; falta subir 0033 a la nube (antes que el panel) con confirmación explícita | |

## Contrato

### Base (T1) — `0031_salida_viajeros.sql`

- `bookings.llegaron smallint` (null = sin registrar; 0 = no se presentó; 1..pax = llegaron) y
  `bookings.checkin_at timestamptz`, con check `llegaron between 0 and pax`.
- `lista_viajeros_salida(p_plan_date_id uuid)` — `security definer`, `search_path` fijo, solo `authenticated`. Solo si la
  fecha es de un plan de una agencia con `owner_user_id = auth.uid()`; si no, `DATOS_NO_DISPONIBLES` (mismo error para
  fecha ajena o inexistente). Devuelve una fila por viajero de cada reserva no cancelada de esa salida, ordenadas por
  reserva (`created_at`) y luego `orden`:
  `booking_id, codigo, estado, pax, llegaron, checkin_at, datos_disponibles, orden, rol ('comprador'|'acompanante'),
  nombre, tipo_documento, numero_documento, fecha_nacimiento, celular, celular_emergencia, correo`.
  Con `datos_disponibles = public.comprador_con_datos(estado, fecha)`: si es false, la reserva trae **una sola** fila
  (orden 0) con `nombre` = `nombre_corto_viajero(...)` y todos los datos personales en null. Si es true, la fila 0 es quien
  compra (datos del perfil y correo de `auth.users`) y las filas 1..n sus acompañantes (`booking_companions`, correo null).
  Nunca `foto_path`. No reemplaza a `viajeros_reserva` ni a `compradores_plan`.
- `registrar_asistencia(p_booking_id uuid, p_llegaron int)` — `security definer`, `search_path` fijo, solo
  `authenticated`. La reserva tiene que ser de una salida de la agencia de quien llama (si no: `RESERVA_NO_EXISTE`),
  estar `confirmada` o `completada` (si no: `CHECKIN_NO_PERMITIDO`), `p_llegaron` entre 0 y `pax`
  (`LLEGADAS_INVALIDAS`), y la fecha de hoy en America/Bogota entre el día de la salida y 2 días después
  (`CHECKIN_FUERA_DE_FECHA`). Guarda `llegaron` y `checkin_at = now()`. `p_llegaron` null borra el registro (vuelve a
  «sin registrar»).

### Base (T6) — `0033_per_person_checkin.sql`: check-in por persona

Reemplaza lo que dice el contrato de 0031 sobre dónde vive la llegada; 0031 no se edita.

- `booking_checkins(booking_id, orden, llego boolean not null, checkin_at timestamptz not null)`, clave
  `(booking_id, orden)`, `on delete cascade` con la reserva. Un registro por **cupo**: `orden` 0 = quien compra,
  1..pax−1 = acompañantes (el mismo `orden` de `booking_companions`). `llego` true = llegó, false = no se presentó; **sin
  fila = sin registrar**. Cubre también los cupos pagados sin acompañante registrado (reservas anteriores a 0030, las de
  la demo, cuentas eliminadas). No guarda datos personales. RLS activo **sin políticas** y sin permisos para `anon` ni
  `authenticated`: nadie la lee ni la escribe directo.
- **Regla del total**: `bookings.llegaron` y `bookings.checkin_at` se conservan como total mantenido, para que lo que ya
  los lee no cambie. Tras cada escritura, en la misma transacción (`recalcular_llegadas`, interna): `llegaron` = cupos con
  `llego = true`, o null si ningún cupo de la reserva está registrado (0 = todos los registrados son «no se presentó»);
  `checkin_at` = `now()` de la última escritura, o null.
- `registrar_asistencia_persona(p_booking_id uuid, p_orden int, p_llego boolean)` — `security definer`, `search_path` fijo,
  solo `authenticated`. Mismas compuertas, códigos y precedencia de `registrar_asistencia`: `RESERVA_NO_EXISTE`,
  `CHECKIN_NO_PERMITIDO`, `LLEGADAS_INVALIDAS` (aquí: `p_orden` nulo o fuera de 0..pax−1) y `CHECKIN_FUERA_DE_FECHA`.
  `p_llego` null borra el registro de ese cupo. Repetir el mismo valor no mueve la hora del cupo. Bloquea la fila de la
  reserva (`for update`) antes de escribir: dos pestañas sobre cupos distintos de la misma reserva no corrompen el total.
- `registrar_asistencia(p_booking_id, p_llegaron)` (0031) **sigue vigente** con las mismas compuertas, pero ahora reescribe
  los cupos: los primeros `p_llegaron` cupos llegaron y los demás no; null los borra todos. El total sale de ahí, así
  que las dos representaciones no pueden discrepar. El panel la usa para «Marcar todos» (`p_llegaron = pax`).
- Copia inicial: cada `llegaron` ya guardado se convierte en sus cupos con esa misma regla y la hora de la reserva (solo
  reservas sin ningún cupo; repetir la migración no cambia nada).
- `lista_viajeros_salida` devuelve las 16 columnas de 0031 y, al final, `llego boolean`, `llego_at timestamptz` (lo de esa
  persona) y `registrado boolean`. Una reserva con datos trae **siempre `pax` filas**: un cupo sin acompañante registrado
  sale con `registrado = false`, rol `acompanante` y `nombre` y demás datos personales en null. Sin datos (sin pagar, o
  completada hace más de 30 días) sigue la única fila de nombre corto, con el total y `llego`/`llego_at` en null. Cambiar el
  tipo de retorno obligó a `drop function` + `create`; nada más en la base depende de ella.
- Despliegue: 0033 **antes** que el panel nuevo (el panel viejo sigue funcionando contra 0033; el nuevo no funciona
  contra 0031).

### Panel (T6): check-in por persona

Reemplaza la viñeta «Check-in por reserva» de T2.

- Cada fila de la tabla es una persona con su control en «Llegada»: quien compra, cada acompañante y cada cupo sin datos
  («Acompañante N», «Sin datos · Acompañante de …»). «Marcar llegada» → «Llegó 6:48 a. m.» + «Deshacer»; «No se presentó»
  queda pulsado (`aria-pressed`) y se quita con «Deshacer» o pulsándolo de nuevo. Nombres accesibles con la persona:
  «Marcar la llegada de …», «Deshacer el registro de …», «No se presentó: …», grupo «Llegada de …». Ya no existe la nota
  «Llega con …» ni el ajuste − / +.
- «Marcar todos» (fila de quien compra): una sola llamada a `registrar_asistencia(reserva, pax)`. Solo en reservas de
  varias personas, con alguien sin registrar y nadie en «No se presentó» (no pisa una ausencia anotada).
- Guardado optimista por cupo con vuelta atrás y el motivo en la fila de la persona; una petición a la vez por cupo.
- Cifras, filtro y pie siguen leyendo el total de la reserva. CSV: una fila por cupo y la última columna pasa de
  «Llegaron» (total de la reserva repetido) a «Llegó» de esa persona («Sí», «No» o vacío); un cupo sin datos va como
  «Sin datos». La planilla impresa no cambia: sus casillas siguen en blanco para marcar a mano.

### Panel (T2)

- Ruta `salidas/:id` (id de `plan_dates`) dentro de `PanelLayout`, con su envoltorio de `useParams` y su caso en el test
  del árbol de rutas.
- Entradas: en la página del plan, cada fila de «Próximas salidas» suma «Abrir salida» (`#/salidas/<id>`); en el
  Resumen, cada salida del período también.
- Página: migas «Planes / <plan> / <fecha>»; cabecera con fecha y hora grandes, plan, punto de encuentro, ocupación
  («9 de 13 · 4 libres»), estado («Hoy», «Faltan N días», «Ya salió»); acciones «Imprimir lista» (`window.print()`),
  «Descargar» (PDF = la misma impresión, con el texto «Elige "Guardar como PDF"»; CSV) y nada de «Enviar aviso».
- Tabla «Lista de viajeros» a todo el ancho: una fila por reserva con quien compra y, debajo, sus acompañantes; columnas
  Viajero (nombre completo y código; nombre corto en las pendientes), Personas, Documento, Edad (a la fecha de la
  salida; «Menor de edad» si < 18), Contacto (celular y correo), Emergencia, Estado, Llegada. Pendientes: «Sin datos
  hasta que pague». Reservas viejas sin todos los acompañantes: «Faltan los datos de N acompañantes».
- Check-in por reserva: «Llegaron N de M» con − / +, «No se presentó» (0) y «Sin registrar» (null); solo en pagadas;
  deshabilitado fuera de la ventana con el motivo («El check-in se abre el día de la salida»). Errores de la base en
  español. Pie: «7 viajeros confirmados · 4 de 7 llegaron · 2 por pagar».
- CSV: `;` como separador, BOM UTF-8, una fila por viajero (pagadas; pendientes solo con nombre corto), comillas y
  saltos de línea escapados; nombre `lista-viajeros-<plan>-<fecha>.csv`.
- Impresión: hoja clara sin la barra del panel ni los controles; encabezado con agencia, RNT, plan, fecha, punto de
  encuentro y «Generada el …»; columnas «Llegó» y «Firma» vacías para completar a mano.
- Nota de Ley 1581 junto a los datos. Responsive: bajo 820 px la tabla pasa a tarjetas.

## Log

- **L1** — Handoff: «Implement the design artboard design/departure-day/01-departure-page.html» (título «01 · Página de la
  salida (oficina)»).
- **L2** — Decisiones: «Lista + imprimir/CSV + check-in (recomendado)»; los avisos necesitan un canal de entrega (push o
  correo) y quedan para otra fase.
- **L3** — Criterios del orquestador: tabla a todo el ancho (sin la columna de avisos cabe sin desbordar), ventana de
  check-in del día de la salida a 2 días después, CSV con `;` y BOM para Excel en español, `llegaron` null/0/N en vez de
  una tabla aparte.
- **L4** — Antes de empezar: PR #15 (acompañantes) mergeado en `d4b77b6`; 0029 y 0030 aplicadas en la nube con
  confirmación explícita (`supabase db push --remote=hecolvotcawnxmndzuxd --yes`); verificado: versión legal
  `v4-2026-12`, `guardar_acompanantes`, `viajeros_reserva` y `booking_companions` responden 42501 a anon, sin migraciones
  pendientes.
- **L5** — Evidencia:
  - El CSV neutraliza fórmulas (`=`, `+`, `-`, `@`, tabulador, retorno) con un apóstrofo: inyección de CSV detectada al
    revisar lo que entregó el worker.
  - Comparación visual a 1440 px en el panel local (5175) contra la base local, con datos de demostración `DIV-DEMO01..03`
    en una salida de hoy del Graffiti tour: cabecera, ocupación, tabla con acompañantes (menor con Registro civil),
    pendiente sin datos, pie de totales; la tabla ocupa 1358 px sin desbordar. El check-in «+» dos veces guardó
    `llegaron = 2` en la base.
  - Verificación independiente: base PASS (rechazos uniformes, permisos, ventana, sin cambios en otras columnas);
    bloqueo B1 (cuenta eliminada con reserva pagada → `nombre` null → la página se rompía) corregido en la base
    (`417b0cc`, «Viajero»); A1 (completadas de hace más de 30 días con texto de pendiente y aviso falso de acompañantes)
    corregido (`b6efe8a`).
- **L6** — Revisión RDD del rango completo (lineage `review-349c5847e1a44bd8`, risk y reliability): **aprobada**.
  Hallazgos no bloqueantes corregidos después: R1-001 (CSV: campos con coma entre comillas para Excel con `,`), R3-001
  (la recarga silenciosa no pisa un check-in en curso y el rollback no pisa un valor más nuevo), R3-002 (descarga del CSV
  con el enlace en el documento y la URL liberada después), R3-003 (la ventana y el estado se actualizan cada minuto y al
  cruzar la medianoche de Bogotá). Panel: 2128 tests.
- **L7** — Check-in por persona (S5, T6): migración `0033_per_person_checkin.sql` y prueba
  `supabase/tests/0033_per_person_checkin.sql` (70 aserciones) en la base local; `0031_salida_viajeros.sql` de pruebas
  actualizada solo donde cambió el contrato (columnas de la lista y los cupos sin datos de una cuenta eliminada). Carrera
  comprobada con tres sesiones sobre cupos distintos de la misma reserva: se ponen en fila y el total queda en 2 de 3.
  0033 **no** está en la nube.
