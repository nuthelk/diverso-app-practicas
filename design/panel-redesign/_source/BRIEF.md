# Brief de diseño — rediseño total del panel de agencias

Este brief es la especificación de cada pantalla del canvas. Antes de escribir, lee `odd/tasks/panel-redesign.md`
hasta `## Log`, luego `base.css`, `kit.mjs` y la pantalla de referencia `screens/overview.mjs` (Resumen): copia sus
patrones, no inventes un estilo propio.

## Reglas

- Cada módulo `screens/<módulo>.mjs` exporta por defecto `{ '<archivo>.html': () => doc({...}) }` con los nombres
  exactos de `build.mjs`. Genera con `node build.mjs <módulo>` desde `_source/`; el comando falla si aparece una URL
  externa. **No edites** `base.css`, `kit.mjs`, `app.js` ni `build.mjs`: lo que necesites de más va en el `css` propio
  de la pantalla (`doc({ css })`). Si encuentras un error del kit, repórtalo en vez de esquivarlo.
- Pantallas del panel: `shell({ nav, active, title, body })`. Pantallas sin menú (acceso, fundamentos): incluye
  `sprite` al inicio del `body`.
- Textos de la interfaz en **español** (los de abajo son exactos cuando van entre comillas «»); identificadores, clases
  y nombres de variables en **inglés**. Comentarios en español.
- Datos: usa `PLANS`, `DEPARTURES`, `REVIEWS`, `AGENCY`, `TODAY` del kit. Hoy es **viernes 11 de diciembre de
  2026** (el 1 de diciembre es martes). Pesos colombianos con `money()` / `moneyBig()` («$ 165.000»). Comisión del
  10 %. Pagos por Wompi: tarjeta, PSE, Nequi, Daviplata y Bancolombia. Códigos de reserva tipo `DV-7Q4K2` (clase `mono`).
- Densidad: componentes compactos (filas de 44–52 px, controles de 30–40 px). Nada de tarjetas gigantes ni de
  tarjetas dentro de tarjetas. Una sola acción principal negra por pantalla.
- Color: solo tokens de `base.css`. Blanco y negro; el verde (`--accent`) solo para estados, cupos llenos e
  interruptores. Todo estado lleva texto (`badge`), nunca solo color.
- Tipografía: títulos y cifras con `var(--font-display)` (`.page-title`, `.kpi-value`, `.display`); texto con la
  fuente de la interfaz. Cifras alineadas a la derecha en tablas (`.r`).
- Accesibilidad: `<main>`, `<nav>`, `<header>`; `h1` único; `aria-labelledby` en tarjetas con título; botones de solo
  icono con `aria-label`; campos con `<label for>`; errores con `role="alert"`; foco visible (ya viene del CSS).
- Celular: el `shell` ya resuelve el menú. Revisa tu pantalla a 390 px de ancho mentalmente: usa `.hide-m` para
  columnas secundarias de tablas y deja que las grillas se apilen.
- Estados: cuando el brief pida estados, usa `mockStates([...], 'id')` y elementos con `data-when="id"` (el script
  muestra solo los del estado activo). Capas (paneles, diálogos): contenedor con `id`, `data-layer` y `hidden`; se
  abren con `data-open="id"` y se cierran con `data-close`.

## Kit (resumen de `kit.mjs`)

`doc({ title, theme: 'light'|'dark', railOpen, state, css, body })` · `shell({ nav: 'agency'|'admin', active, title, body })` ·
`pageHead({ eyebrow, crumb: { href, label }, title, sub, actions })` · `kpi({ label, value, delta, direction, note, spark })` ·
`sparkline([...])` · `seg([...] | [{ label, count, panel }], { label, pressed, size: 'sm' })` · `badge(tone, text)` con tone
`ok|warn|bad|info|solid|plain|outline` · `meter(sold, capacity)` · `seats(sold, capacity)` · `stars(value)` ·
`avatar(initials, tone: green|blue|amber|rose|ink, size: sm|lg)` · `cover(planId)` (portada ilustrada) ·
`topo({ width, height, peaks, seed })` (curvas de nivel) · `icon(name, size: xs|sm|lg)` (ver `ICONS`) · `freshness()` ·
`mockStates(states, current)` · `money(n)` · `moneyBig(n)` · `fmt(n)` · `brandMark(cls)` · `sprite`.

Clases útiles de `base.css`: `grid` + `span-N` (12 columnas), `stack`, `row`, `card`, `card-head`, `card-title`,
`card-body`, `card-foot`, `kpis` (`style="--n:5"`), `hero`, `btn btn-primary|btn-secondary|btn-ghost|btn-danger`,
`btn-sm|btn-lg|btn-block`, `icon-btn` (`ghost`, `sm`), `tabs`, `chip`, `tag green|blue|amber|rose`, `field`, `label`,
`input`, `input-wrap lead|pre` (+ `affix`), `help`, `err`, `form-grid` (+ `full`), `check`, `switch` (`role="switch"`),
`notice ok|warn|bad`, `table` (+ `table-wrap`, `r`, `who`, `is-selected`, `compact`), `pager`, `list hover`, `datebox`,
`kv`, `bars` (+ `b hi|acc`, `bars-axis`, `gridlines`, `y-axis`, `tip`), `hbar`, `legend`, `donut`, `stack-bar`, `cal`,
`drawer` (+ `drawer-head|body|foot`, `scrim`), `thumb`, `cover`, `mono`, `subtle`, `muted`, `hide-m`, `sr-only`.

## Pantallas

### T3 · `auth.mjs` — 02 login, 03 registro, 04 onboarding (sin menú)

**02 Iniciar sesión (1440 × 900).** Dos columnas. Izquierda (≈44 %): arriba la marca (`brandMark` + «Diverso» /
«Panel de agencias») y un botón de icono de tema (`data-theme-cycle`); al centro el formulario (máx. 380 px):
`h1` «Entra a tu panel» (display, 32 px), «Publica planes, gestiona cupos y concilia tus pagos.», campo «Correo de la
agencia» (icono `mail`, placeholder «tucorreo@agencia.com»), campo «Contraseña» (icono `lock`, botón para mostrarla
con `data-reveal`), botón negro grande a todo el ancho «Entrar», y «¿Tu agencia aún no tiene cuenta? Créala aquí».
Abajo «© Diverso · Turismo de Antioquia» y «Términos y privacidad». Derecha: panel con margen de 16 px y radio de
28 px sobre `--hero`, con un `topo` grande (2–3 picos, muchos anillos, uno o dos resaltados), la frase «Vende
Antioquia al viajero correcto» (display, ~44 px, máx. 14ch), los tres beneficios con icono («Sello «Verificada RNT»
en tus planes», «Cupos por fecha en tiempo real, sin sobreventa», «Conciliación clara de tu comisión y del saldo a
dispersar») y una tarjeta flotante pequeña de ejemplo (superficie clara) con una salida: «Guatapé y Piedra del
Peñol», «sáb 12 dic · 7:00 a. m.», `seats(9, 12)` y la etiqueta «Ejemplo». Bajo 900 px el panel derecho desaparece.
Estados (`mockStates`): «Normal», «Error» (aviso `notice bad` con `role="alert"`: «Correo o contraseña incorrectos,
o no hay conexión. Intenta de nuevo.», los campos conservan lo escrito), «Entrando» (botón deshabilitado
«Entrando…», `aria-busy`).

**03 Crear cuenta (1440 × 900).** Mismo esqueleto. `h1` «Crea la cuenta de tu agencia», «Primero tu cuenta; después
registras tu agencia y la verificamos.», campos «Tu nombre», «Correo de la agencia», «Contraseña» (ayuda «Mínimo 6
caracteres.», botón para mostrarla), botón «Crear cuenta», «¿Ya tienes cuenta? Inicia sesión». Panel derecho: «Así
empiezas a vender» con 3 pasos numerados: «Registra tus datos» — «Nombre, RNT y matrícula mercantil de tu agencia.»;
«Verificamos» — «Revisamos tu RNT y te avisamos por correo.»; «Publica y vende» — «Crea planes con fechas y cupos, y
recibe pagos.». Estados: «Formulario», «Correo ya registrado» (error bajo el correo: «Ese correo ya tiene una
cuenta. Inicia sesión», con enlace), «Correo enviado» (reemplaza el formulario: icono `mail` en círculo, «Revisa tu
correo», «Te enviamos un enlace de confirmación a **contacto@ecoandes.co**. Ábrelo para activar tu cuenta.» y botón
secundario «Volver a iniciar sesión»).

**04 Registrar la agencia (1440 × 1120).** Pantalla enfocada, sin riel: barra superior con la marca, botón de tema,
«Mariana Ruiz» y «Cerrar sesión» (fantasma). Contenido centrado (máx. 1080 px) en dos columnas: izquierda (≈280 px,
fija) con los pasos verticales numerados «Registra tus datos» (actual, círculo negro), «Verificamos», «Publica y
vende», cada uno con una línea de descripción; derecha: `h1` «Registra tu agencia», «Completa los datos de tu
agencia. Con el RNT vigente verificamos que puedes vender planes turísticos.», y una tarjeta con secciones separadas
por divisores: «Datos legales» (Nombre de la agencia *, Número de RNT * con ayuda «De 4 a 8 dígitos.» y placeholder
«Ej. 85421», Matrícula mercantil * con placeholder «Ej. 02345678-9»); «Contacto» (Ciudad *, Teléfono *, Correo de
contacto *, WhatsApp opcional con placeholder «+57…»); «Presentación» (Descripción, opcional); dos casillas: «Acepto
la Política de privacidad y el tratamiento de mis datos.» y «Acepto los Términos y condiciones para agencias.» (los
nombres de documento como enlaces). Pie de la tarjeta: «Te avisaremos por correo cuando verifiquemos tu agencia.» y
botón «Enviar a verificación». Estados: «Formulario», «Faltan datos» (aviso «Para enviar falta completar Número de
RNT y Ciudad.» con `role="alert"`; esos dos campos con `.invalid` y su error).

### T4 · `plans.mjs` — 08 planes, 09 fechas y cupos, 10 nuevo plan

**08 Planes (1440 × 1060).** `shell` activo `planes`. Encabezado «Planes», sub «5 planes · 4 publicados»; acciones:
búsqueda «Buscar plan» (240 px), `seg` «Todos 5 / Publicados 4 / Sin publicar 1», botón «Nuevo plan». Grilla de
tarjetas de 3 columnas: portada `cover(id)` de 150 px con `badge` arriba a la izquierda («Publicado» ok / «Sin
publicar») y botón de icono `dots` arriba a la derecha («Más acciones de …»); cuerpo: título (2 líneas máx.),
«Guatapé · Día completo», precio en display + «por persona», `stars` + promedio + (reseñas), «Próximas salidas» como
`chip`s («sáb 12 · 9/12», «sáb 19 · 3/12», «+3»); pie: `switch` «Publicado», botón pequeño secundario «Fechas y
cupos» (`data-open="dates"`), botón de icono «Editar» y enlace «Ver plan». El parapente (sin fechas) muestra en lugar
de los chips «Agrega fechas para publicarlo.» con botón «Agregar fechas». Sexta celda: recuadro punteado «Crear un
plan» que lleva a `#/planes/nuevo`. Incluye el panel de 09 oculto.

**09 Fechas y cupos (1440 × 900).** Igual que 08 con el panel lateral (`drawer`, `scrim`) abierto. Cabecera: «Fechas
y cupos», el título del plan y botón cerrar. Cuerpo: «Agregar una fecha» (Fecha de salida + Cupo + «Agregar» en una
fila); «Agregar varias fechas» desplegable (`details`): Desde, Hasta, «Cupo por salida», ayuda «Se crea una salida
por día entre las dos fechas.» y botón «Crear salidas»; «Próximas fechas» (6): fila con `datebox`, hora, barra de
cupos, control de cupo (menos / número / más) y quitar; quitar está deshabilitado en fechas con ventas, con el motivo
visible al pasar o enfocar: «Tiene reservas pagadas». Pie: «Cancelar» y «Guardar cambios».

**10 Nuevo plan (1440 × 1500).** `shell` activo `planes`. Encabezado con volver a «Planes», «Nuevo plan», sub «Los
campos con * son obligatorios.», acciones «Cancelar» (fantasma) y «Guardar plan». Tres columnas: índice fijo de
secciones (≈200 px) con estado (completa / actual), formulario al centro y vista previa fija (≈320 px). Secciones,
cada una en su tarjeta con título y una línea de ayuda: **Esenciales** (Título del plan *, Destino *, Precio final *
con prefijo COP y ayuda «Lo que paga el viajero. Tu saldo es el precio menos la comisión del 10 %.», Duración, Hora
de salida *); **Experiencia** (Resumen corto, Descripción completa); **Itinerario** (paradas editables con hora y
texto, asa para reordenar y quitar; «Agregar parada»); **Punto de encuentro** («Dirección o referencia» + mapa
ilustrado con un pin, sin imágenes externas); **Fotos** (4 miniaturas `cover`, la primera con «Portada»; acciones con
`aria-label`: «Usar como portada», «Mover antes», «Mover después», «Quitar foto»; recuadro punteado «Subir fotos»);
**Cancelación** («Cancelación gratuita hasta (horas antes) *», interruptor «Reembolso parcial» y «Porcentaje» de 1 a
99, «Notas»). Vista previa: «Así lo verá el viajero» con portada, título, lugar · duración, precio «por persona» y
sello «Verificada RNT»; debajo el aviso «Después de guardar podrás agregar fechas y cupos.».

### T5 · `plan.mjs` — 11 página del plan, 12 salida

**11 Página del plan (1440 × 1320).** `shell` activo `planes`. Volver a «Planes»; título del plan de Guatapé; sub
con `badge` «Publicado», «Guatapé · Día completo», «$ 165.000», estrellas 4,9 (58); acciones «Fechas y cupos»,
«Editar plan», botón de icono `dots`. Cifras (`--n:5`): «Ventas pagadas» $ 7.425.000, «Viajeros» 45, «Comisión»
$ 742.500, «Saldo a recibir» $ 6.682.500, «Ocupación promedio» 81 %. Fila: «Ventas por mes» (barras jul–dic, el mes
actual resaltado con `tip`) en 8 columnas; en 4 columnas «Estado de las reservas» (`stack-bar` + leyenda: Pagadas 45,
Pendientes de pago 4, Canceladas 3) y «Medios de pago» (`hbar`: Tarjeta 42 %, PSE 27 %, Nequi 18 %, Daviplata 8 %,
Bancolombia 5 %). Fila: «Compradores» (Comprador con correo debajo, Fecha del viaje, Personas, Monto, Estado, Datos
con botón «Ver datos»; 7 filas y `pager`) en 8 columnas; en 4: «Próximas salidas» (3, con cupos) y «Última reseña».

**12 Salida (1440 × 1000).** `shell` activo `planes`. Volver a «Guatapé y Piedra del Peñol»; eyebrow «Salida»;
título «Sábado 12 de diciembre · 7:00 a. m.»; sub: punto de encuentro «Estación Poblado del Metro» y «9 de 12
cupos». Acciones: «Descargar CSV», «Descargar PDF», «Imprimir manifiesto» (secundarios) y «Cancelar salida»
(peligro, abre un diálogo). Franja de 4 cifras: «Viajeros» 9 (en 5 reservas), «Llegaron» 4 de 9 (con barra),
«Cupos libres» 3, «Recaudado» $ 1.485.000. Tarjeta «Lista de viajeros» con búsqueda «Buscar viajero» y `seg`
«Todos / Llegaron / Faltan»: columnas Viajero (nombre + código de reserva), Personas, Documento, Edad, Contacto,
Emergencia (nombre y teléfono), Estado, Llegada (si llegó: «Llegó 6:48 a. m.» con opción de deshacer; si no: botón
«Marcar llegada»). Una reserva de 3 personas muestra sus 2 acompañantes como subfilas. Diálogo (oculto) «Cancelar
salida» con «Motivo (lo verán los viajeros)», botones «Volver» y «Cancelar salida».

### T6 · `money.mjs` — 13 ventas, 14 estadísticas, 15 liquidaciones, 16 cuenta para dispersiones

**13 Ventas (1440 × 1080).** `shell` activo `ventas`. «Ventas»; acciones en una fila: «Desde» y «Hasta» (fechas
compactas), «Todos los planes» (select), `seg` «Todas / Pagadas / Pendientes / Canceladas», `freshness()`. Cifras
(`--n:3`): «Ventas pagadas» $ 9.504.000, «Comisión (10 %)» $ 950.400, «Saldo a recibir» $ 8.553.600, con nota «Del 11
nov al 11 dic de 2026 · 52 reservas». Tabla «Detalle por reserva»: Código, Plan, Fecha, Viajeros, Monto, Comisión,
Saldo, Estado (Pagada / Pendiente de pago / Cancelada); 12 filas y `pager` «1–12 de 52». Estados: «Con ventas»,
«Sin resultados» (en lugar de la tabla: «No hay ventas entre el 1 y el 7 de diciembre.» y «Ver los últimos 30 días»).

**14 Estadísticas (1440 × 1200, `theme: 'dark'`).** `shell` activo `estadisticas`. `seg` «Período»: «7 días / 30 días /
90 días / Este año / Personalizado» (90 días activo). Cifras (`--n:5`): «Ingresos netos» $ 24.318.000, «Reservas
pagadas» 148, «Viajeros» 412, «Ocupación promedio» 76 %, «Calificación promedio» 4,8. Fila: «Ingresos netos por
semana» (13 barras, eje Y, semana actual resaltada con `tip`) en 8; «Métodos de pago» (`donut` con `--c1..--c5` +
leyenda) en 4. Fila: «Ocupación por plan» (`hbar` por plan con % y vendidos/cupo) en 6; «Cancelaciones» (3,4 %, «5 de
148 reservas», por plan) en 3; «Calificaciones» (4,8 y distribución 5★ a 1★ con conteos) en 3.

**15 Liquidaciones (1440 × 1000).** `shell` activo `liquidaciones`. «Liquidaciones», sub «Cada semana liquidamos tus
ventas pagadas y dispersamos el saldo a tu cuenta.». Fila: cifras (`--n:2`) «Pendiente de dispersar» $ 2.315.400
(«Próximo pago: lunes 14 dic») y «Dispersado (prueba)» $ 18.204.900 en 8; tarjeta «Cuenta de destino» (Bancolombia
···· 4821 · EcoAndes Viajes SAS, enlace «Cambiar cuenta») en 4. Lista y detalle: tabla «Liquidaciones de la agencia»
(Periodo, Tipo, Neto, A pagar, Estado; fila seleccionada) en 7; detalle en 5: «Liquidación semanal · 30 nov – 6
dic» con `kv` Bruto, Comisión, Neto, Anticipos ya entregados, A pagar (total) y «Detalle por reserva» compacto.

**16 Cuenta para dispersiones (1440 × 900).** `shell` activo `cuenta`. «Cuenta para dispersiones», sub «A esta
cuenta enviamos el saldo de tus ventas.». Tarjeta «Datos de la cuenta» (7 columnas): Banco (select), Número de
cuenta, Titular, Número de documento; pie con «Cancelar» y «Guardar cuenta». A la derecha (5): «Cómo te pagamos» en
3 pasos («Vendes» — «El viajero paga con Wompi: tarjeta, PSE, Nequi, Daviplata o Bancolombia.»; «Liquidamos» — «Cada
semana sumamos tus ventas pagadas y descontamos la comisión del 10 %.»; «Dispersamos» — «Enviamos el saldo a esta
cuenta.») y aviso «Modo de prueba: las dispersiones no mueven dinero real.».

### T7 · `agency.mjs` — 17 reseñas, 18 perfil · `admin.mjs` — 19 admin

**17 Reseñas (1440 × 1100).** `shell` activo `resenas`. «Reseñas»; acciones «Todos los planes» (select) y `seg`
«Todas / Sin responder 2 / Respondidas». Izquierda (4, fija): 4,8 grande + estrellas + «124 reseñas», distribución
5★ 98, 4★ 19, 3★ 5, 2★ 1, 1★ 1, y promedio por plan. Derecha (8): reseñas con avatar, nombre, estrellas, plan · fecha
y texto completo; respondidas con bloque sangrado «Tu respuesta» + «Editar»; sin responder, una abierta con área
«Escribe tu respuesta» y «Publicar respuesta», y las demás con botón «Responder». Sin reseñas: «Aún no tienes
reseñas» (no hace falta mostrarlo).

**18 Perfil de la agencia (1440 × 1000).** `shell` activo `perfil`. «Perfil de la agencia», sub «Así te ven los
viajeros en la app.». Izquierda (4): logo (avatar grande «EA») con «Cambiar logo», nombre, ciudad, `badge`
«Verificada RNT» con `kv` «RNT 85421», «Vigente hasta 31 mar 2027», «Matrícula mercantil 02345678-9» y la nota «El
RNT y la matrícula los revisa el equipo de Diverso; no se editan aquí.». Derecha (8): «Datos de la agencia» (Nombre
de la agencia, Ciudad, Teléfono, Correo de contacto, WhatsApp opcional, Descripción) con «Guardar cambios».

**19 Admin · Verificación de agencias (1440 × 1000).** `shell({ nav: 'admin', active: 'agencias' })`. «Verificación
de agencias»; búsqueda «Buscar agencias» con placeholder «Nombre, RNT o ciudad». `seg` «Qué agencias ver»: «Por
verificar 3 / RNT por renovar 1 / Verificadas 12 / Rechazadas 2 / Todas 18». Lista (7): Agencia (iniciales + nombre +
ciudad), RNT, Enviada, Estado; filas: Pueblos Patrimonio Travel (90118, Jardín, seleccionada), Oeste Antioqueño
Expediciones (Santa Fe de Antioquia), Aventura Claro Expediciones (Puerto Triunfo). Ficha (5): nombre + `badge`
«Por verificar», `kv` con RNT, Matrícula mercantil, Ciudad, Teléfono, Correo, WhatsApp, Enviada; descripción; campo
«RNT vigente hasta»; botones «Verificar agencia» y «Rechazar» (peligro); nota «Revisa el RNT en el Registro Nacional
de Turismo antes de verificar.». Debajo, a todo el ancho: «Anticipos por agencia» (Agencia, Cuenta para dispersiones
—«Sin cuenta» como `badge warn` cuando falta—, Anticipos).

### T8 · `foundations.mjs` — 01 fundamentos (1440 × 1640, sin menú)

Tablero de documentación del sistema, limpio y atractivo. Encabezado «Diverso · Panel de agencias» / «Fundamentos del
rediseño». Secciones: **Principios** (4 tarjetas cortas: «Blanco y negro, un acento», «Compacto, no apretado», «Cifras
en DIN», «El estado siempre con texto»); **Color**: dos paneles lado a lado, claro y oscuro (un contenedor con
`data-theme="dark"` recibe los tokens oscuros), con muestras y valor hex de canvas, surface, sunken, line, ink, ink-2,
ink-3, primary, accent, ok, warn, bad, info y hero; **Tipografía**: muestras de display (Bahnschrift / DIN Alternate)
y de texto (Segoe UI Variable / SF Pro), escala usada (28, 27, 15, 14, 13, 12) y la nota «En la app se autoaloja una
fuente web equivalente de la familia DIN para que se vea igual en todos los equipos.»; **Componentes**: botones
(principal, secundario, fantasma, peligro, pequeño), campos (normal, con error), segmentado, pestañas, etiquetas de
estado (Pagada, Pendiente de pago, Cancelada, Por verificar, Verificada RNT), interruptor, cupos (9/12 y lleno), fila
de tabla, aviso; **Navegación**: el riel cerrado (72 px) y abierto (248 px) lado a lado como muestras estáticas
(recrea en el `css` de la pantalla las reglas de `html.rail-open` para la muestra abierta).
