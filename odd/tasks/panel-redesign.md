# Rediseño total del panel de agencias — canvas e implementación

Canvas de diseño (artboards HTML, T1–T9) y su implementación en el panel React `apps/panel` (T10–T20).
Rama `feat/panel-redesign` (worktree `.worktrees/panel-redesign`, rebasada sobre `main`).
Especificación visual: los artboards `design/panel-redesign/NN-*.html` y su fuente `design/panel-redesign/_source/` (`base.css`, `kit.mjs`, `BRIEF.md`).

## Specs

- **S1** — «Necesito un rediseño total del panel de agencias, necesito que sea limpio, entendible para el usuario componentes que aprovechen el espacio, no componentes grandes exageradamente si no hay necesidad, necesito un panel moderno»
- **S2** — «la paleta de colores debe ser colores faciles a la vista del usuario blanco y oscuro/negro al cambiar de modo claro a oscuro»
- **S3** — «tipografia moderna que no sea de IA»
- **S4** — «quiero que todo el menu este en el lateral izquierdo, pequeño y que se extienda, con iconos»
- **S5** — «necesito que primero me hagas un canva de las pantallas con el rediseño total, desde el login»
- **S6** — «quiero que se atractivo al usuario.» / «queiro que te conviertas en el mejor diseñador ux/ui» / «uses las skill de diseño»
- **S7** — «te mostrare ejemplos pero no para que te bases enteramente en ellos»
- **S8** — «en este momento se esta haciendo un cambio de registro, asi que podemos ir haciendolo en otra rama» / «Escribe los diseños en feat/panel-redesign»
- **S9** — «implementemos el nuevo diseño y obvio hacemos el rebase de main»
- **S10** — Tipografía elegida: «Barlow en títulos + sistema en texto (Recomendado)» — «Fuente web autoalojada estilo DIN (@fontsource/barlow) en reemplazo de Atkinson; el texto usa la fuente nativa del equipo. Se ve igual en todos lados.»
- **S11** — Datos nuevos: «Agregar también los datos que falten» — «Incluye consultas o cálculos nuevos para tener todo lo del canvas; más trabajo y riesgo.» (pregunta: «El canvas muestra algunas cosas que hoy el panel no calcula, como la variación contra el período anterior, las líneas de tendencia o el filtro «Sin responder» en reseñas. ¿Qué hacemos con ellas?»)

## Tasks

- [x] **T1** (S1–S4, S8) Fundamentos compartidos: `_source/base.css`, `app.js`, `kit.mjs`, `build.mjs` — inline — commit: 25a15c0, d1662d2
- [x] **T2** (S1–S6) Resumen de referencia: 05 claro, 06 oscuro con menú abierto, 07 celular (`screens/overview.mjs`) — inline — commit: 6712d04
- [x] **T3** (S1–S6) Acceso: 02 login, 03 registro, 04 onboarding (`screens/auth.mjs`) — writer — commit: 4fdd791
- [x] **T4** (S1–S6) Planes: 08 planes, 09 fechas y cupos, 10 nuevo plan (`screens/plans.mjs`) — writer — commit: 85a047c
- [x] **T5** (S1–S6) Plan: 11 página del plan, 12 salida (`screens/plan.mjs`) — writer — commit: 0144985
- [x] **T6** (S1–S6) Dinero: 13 ventas, 14 estadísticas, 15 liquidaciones, 16 cuenta para dispersiones (`screens/money.mjs`) — writer — commit: d1c9ac5
- [x] **T7** (S1–S6) Agencia y admin: 17 reseñas, 18 perfil, 19 admin verificación (`screens/agency.mjs`, `screens/admin.mjs`) — writer — commit: 2830939
- [x] **T8** (S1–S3, S6) 01 Fundamentos del rediseño (`screens/foundations.mjs`) — writer — commit: 6712d04
- [x] **T9** (S5, S6) Manifiesto, revisión visual y UX de los 19 artboards, abrir el canvas — inline — commit: 3e5e839
- [x] **T10** (S9) Rebase de `feat/panel-redesign` sobre `main` (68e8637, con el registro de agencias) — inline — sin conflictos
- [ ] **T11** (S1–S3, S10) Tokens y estilos compartidos: `apps/panel/src/app.css` con los valores de `base.css` (claro y oscuro), renombre de tokens a roles (mapa en L9) en todo `apps/panel/src` y `apps/panel/tests`, clases compartidas rediseñadas, Barlow en lugar de Atkinson (`fonts.css`, `package.json`), `tokens.test.ts` y `shared-styles.test.tsx` al día — writer — commit: —
- [ ] **T12** (S1, S6) Componentes de `shared/ui` con el nuevo aspecto (Card, Metric, MetricsStrip, DataTable, StatusPill, Chips, Select, TimeField, Field, SegmentedControl, Dialog, ConfirmDialog, Notice, PageHeader, Page, Empty, Avatar, Toast, Skeleton) y sus tests — writer — commit: —
- [ ] **T13** (S4, S2) Menú lateral: `Shell`, `navigation`, `AccountMenu`, `AdminHeader` → riel de 72 px con iconos que se extiende a 248 px (estado recordado en el dispositivo), barra inferior y menú deslizable en celular, tema y cuenta en el riel; tests — writer — commit: —
- [ ] **T14** (S1, S5, S6) Acceso: `AuthLayout`, Login, Registro, Starter, Onboarding, Consentimiento y Legal según artboards 02–04 — writer — commit: —
- [ ] **T15** (S1, S6, S11) Resumen según 05–07, con variación contra el período anterior y tendencias — writer — commit: —
- [ ] **T16** (S1, S6, S11) Planes, Fechas y cupos y formulario del plan según 08–10 — writer — commit: —
- [ ] **T17** (S1, S6, S11) Página del plan y Salida según 11–12 — writer — commit: —
- [ ] **T18** (S1, S6, S11) Ventas, Estadísticas, Liquidaciones (con detalle) y Cuenta para dispersiones según 13–16 — writer — commit: —
- [ ] **T19** (S1, S6, S11) Reseñas, Perfil de la agencia y Admin (agencias y dispersiones) según 17–19 — writer — commit: —
- [ ] **T20** (S1–S6, S9–S11) Verificación final: `check`, `test` y `build` completos, comparación visual con los artboards en claro, oscuro y celular, handoff del canvas — inline + verify — commit: —

## Log

- **L1** — Pedido original: «Necesito un rediseño total del panel de agencias, necesito que sea limpio, entendible para el usuario componentes que aprovechen el espacio, no componentes grandes exageradamente si no hay necesidad, necesito un panel moderno, la paleta de colores debe ser colores faciles a la vista del usuario blanco y oscuro/negro al cambiar de modo claro a oscuro, tipografia moderna que no sea de IA, quiero que todo el menu este en el lateral izquierdo, pequeño y que se extienda, con iconos necesito que primero me hagas un canva de las pantallas con el rediseño total, desde el login quiero que se atractivo al usuario. queiro que te conviertas en el mejor diseñador ux/ui uses las skill de diseño te mostrare ejemplos pero no para que te bases enteramente en ellos» (con tres imágenes de referencia: tablero kanban en tableta, panel financiero «Finstack» y panel oscuro «HDR» con login partido).
- **L2** — «en este momento se esta haciendo un cambio de registro, asi que podemos ir haciendolo en otra rama». Decisión: worktree `.worktrees/panel-redesign` con la rama `feat/panel-redesign` desde `main`; el cambio de registro sigue sin tocar en `feat/agency-signup`. El canvas solo lee `design/` de la carpeta principal, así que `design/panel-redesign` allí es una *junction* al worktree, excluida en `.git/info/exclude` (al commitear en el worktree hay que usar `git add -f design/panel-redesign`).
- **L3** — «Escribe los diseños en feat/panel-redesign» y «ya te di todos los permisos, prosigue».
- **L4** — Decisiones de diseño: base blanca / casi negra (`#0B0B0B`) con un solo acento verde heredero del «helecho» de la marca; DIN de sistema (Bahnschrift / DIN Alternate) para títulos y cifras y Segoe UI Variable / SF Pro para el texto (el canvas no admite fuentes remotas; en la app se autoaloja una fuente equivalente); riel de 72 px con iconos y tooltips que se extiende a 248 px; curvas de nivel como motivo de marca. Resumen validado en 1280 px claro y oscuro y en 390 px.
- **L5** — El canvas no sigue la *junction* (su lista de diseños no reconoce enlaces de directorio), así que se reemplazó por una **copia** de los HTML y `design.json` en `design/panel-redesign` de la carpeta principal (sigue excluida en `.git/info/exclude`). La fuente de verdad es el worktree: tras cada `node build.mjs` hay que volver a copiar los HTML y `design.json`. Los comentarios del canvas (`comments.json`) se escriben en la copia de la carpeta principal.
- **L6** — Revisión de T3–T8: los 19 artboards se generan sin errores ni URL externas. Correcciones del padre: `app.js` atrapaba todos los clics cuando `<html>` tenía `data-state` (ahora solo `.mock [data-state]`); cifras que no cuadraban (distribución de reseñas 104/13/5/1/1 = 4,8; reservas del plan 19/2/1 para 45 viajeros; Estadísticas con 144 viajeros en 62 reservas); `--ink-3` claro a `#696963` (4,7:1 sobre gris); días fuera del mes ocultos; alturas de artboard medidas. Pestaña Calidad del canvas: 0 problemas, 19/19 accesibles; quedan consejos de objetivos táctiles de 44 px, aceptados por ser un panel de escritorio denso. Verificado en el navegador: mostrar contraseña, estados del prototipo, menú extensible, tema, interruptor y cierre del panel con Escape. Pendiente conocido: la salida 12 muestra llegadas marcadas aunque el artboard es del día anterior (dato de demostración).
- **L7** — Corte de entrega: 9 commits en `feat/panel-redesign` (≈ 23 250 líneas). La mayor parte son los 19 HTML generados de `3e5e839`; los fuentes revisables son ≈ 3 800 líneas repartidas en 8 commits por pantalla. Al publicar conviene revisar los fuentes y tratar los HTML como generados.
- **L8** — Pedido de implementación: «implementemos el nuevo diseño y obvio hacemos el rebase de main». Decisiones del usuario: tipografía «Barlow en títulos + sistema en texto (Recomendado)»; datos «Agregar también los datos que falten». Rebase hecho sin conflictos (base `68e8637`). Línea base en el worktree tras `npm ci`: `npm run check` sin errores; `vitest run` 136 archivos, 2206 tests en verde.
- **L9** — Reglas de implementación para T11–T19.
  - **Tokens por rol** (viejo → nuevo, en `app.css`, clases de Tailwind y tests): `fog`→`canvas`, `fog-2`→`sunken`, `forest`→`hero`, `forest-2`→`hero-line`, `on-forest`→`on-hero`, `on-forest-2`→`on-hero-2`, `fern`→`primary`, `on-fern`→`on-primary`, `moss`→`accent`, `filled`→`bar`, `heliconia`→`bad`, `on-heliconia`→`on-bad`, `heliconia-bg`→`bad-soft`, `peak`→`star`, `sandbox-bg`→`warn-soft`, `sandbox-ink`→`warn`, `halo`→`focus`, `halo-forest`→`focus-on-hero`; sin cambio de nombre: `surface`, `line`, `edge`, `ink`, `ink-2`, `ink-3`, `ok`, `on-ok`, `haze`. Nuevos, con los valores de `base.css`: `surface-2`, `hover`, `line-strong`, `ink-4`, `primary-hover`, `accent-soft`, `on-accent`, `accent-bright`, `ok-soft`, `warn`, `info`, `info-soft`, `knob`, `bar-hi`, `c1`–`c5`, `tint-*`. Valores: los de `design/panel-redesign/_source/base.css` (claro en `:root`, oscuro en `.dark`).
  - **Tipografía**: `--font-display` Barlow autoalojada (`@fontsource/barlow`, 500 y 600) con respaldo Bahnschrift / DIN Alternate; `--font-sans` la pila del sistema (Segoe UI Variable, -apple-system, SF Pro, Roboto). Se quita `@fontsource/atkinson-hyperlegible-next`.
  - **Comportamiento**: se conservan rutas, textos, nombres accesibles, guardas y flujos; solo cambian los textos que el artboard define distinto. El riel recuerda si está abierto con la clave nueva `diverso-panel-rail`.
  - **Tests**: las aserciones atadas a clases viejas se reescriben para el diseño nuevo, preferiblemente por rol y texto; ninguna cobertura de comportamiento se pierde. Identificadores en inglés; textos y descripciones de tests en español.
  - **Datos (S11)**: cálculos en el cliente o consultas nuevas desde el `api/` de cada feature sobre tablas y RPC existentes; si algo exige migración o RPC nueva, se detiene y se reporta antes de escribirla.
