# Rediseño total del panel de agencias — canvas

Canvas de diseño (artboards HTML) con el rediseño total del panel de agencias de Diverso, desde el login.
Rama `feat/panel-redesign` (worktree `.worktrees/panel-redesign`); la implementación en React viene después.
Brief de diseño para quien escriba pantallas: `design/panel-redesign/_source/BRIEF.md`.

## Specs

- **S1** — «Necesito un rediseño total del panel de agencias, necesito que sea limpio, entendible para el usuario componentes que aprovechen el espacio, no componentes grandes exageradamente si no hay necesidad, necesito un panel moderno»
- **S2** — «la paleta de colores debe ser colores faciles a la vista del usuario blanco y oscuro/negro al cambiar de modo claro a oscuro»
- **S3** — «tipografia moderna que no sea de IA»
- **S4** — «quiero que todo el menu este en el lateral izquierdo, pequeño y que se extienda, con iconos»
- **S5** — «necesito que primero me hagas un canva de las pantallas con el rediseño total, desde el login»
- **S6** — «quiero que se atractivo al usuario.» / «queiro que te conviertas en el mejor diseñador ux/ui» / «uses las skill de diseño»
- **S7** — «te mostrare ejemplos pero no para que te bases enteramente en ellos»
- **S8** — «en este momento se esta haciendo un cambio de registro, asi que podemos ir haciendolo en otra rama» / «Escribe los diseños en feat/panel-redesign»

## Tasks

- [x] **T1** (S1–S4, S8) Fundamentos compartidos: `_source/base.css`, `app.js`, `kit.mjs`, `build.mjs` — inline — commit: 31e2782, 176840a
- [x] **T2** (S1–S6) Resumen de referencia: 05 claro, 06 oscuro con menú abierto, 07 celular (`screens/overview.mjs`) — inline — commit: 678d4f3
- [x] **T3** (S1–S6) Acceso: 02 login, 03 registro, 04 onboarding (`screens/auth.mjs`) — writer — commit: 13ceab1
- [x] **T4** (S1–S6) Planes: 08 planes, 09 fechas y cupos, 10 nuevo plan (`screens/plans.mjs`) — writer — commit: 8347573
- [x] **T5** (S1–S6) Plan: 11 página del plan, 12 salida (`screens/plan.mjs`) — writer — commit: d206c52
- [x] **T6** (S1–S6) Dinero: 13 ventas, 14 estadísticas, 15 liquidaciones, 16 cuenta para dispersiones (`screens/money.mjs`) — writer — commit: 0b6e448
- [x] **T7** (S1–S6) Agencia y admin: 17 reseñas, 18 perfil, 19 admin verificación (`screens/agency.mjs`, `screens/admin.mjs`) — writer — commit: af4bdfb
- [x] **T8** (S1–S3, S6) 01 Fundamentos del rediseño (`screens/foundations.mjs`) — writer — commit: 678d4f3
- [x] **T9** (S5, S6) Manifiesto, revisión visual y UX de los 19 artboards, abrir el canvas — inline — commit: 2271b02

## Log

- **L1** — Pedido original: «Necesito un rediseño total del panel de agencias, necesito que sea limpio, entendible para el usuario componentes que aprovechen el espacio, no componentes grandes exageradamente si no hay necesidad, necesito un panel moderno, la paleta de colores debe ser colores faciles a la vista del usuario blanco y oscuro/negro al cambiar de modo claro a oscuro, tipografia moderna que no sea de IA, quiero que todo el menu este en el lateral izquierdo, pequeño y que se extienda, con iconos necesito que primero me hagas un canva de las pantallas con el rediseño total, desde el login quiero que se atractivo al usuario. queiro que te conviertas en el mejor diseñador ux/ui uses las skill de diseño te mostrare ejemplos pero no para que te bases enteramente en ellos» (con tres imágenes de referencia: tablero kanban en tableta, panel financiero «Finstack» y panel oscuro «HDR» con login partido).
- **L2** — «en este momento se esta haciendo un cambio de registro, asi que podemos ir haciendolo en otra rama». Decisión: worktree `.worktrees/panel-redesign` con la rama `feat/panel-redesign` desde `main`; el cambio de registro sigue sin tocar en `feat/agency-signup`. El canvas solo lee `design/` de la carpeta principal, así que `design/panel-redesign` allí es una *junction* al worktree, excluida en `.git/info/exclude` (al commitear en el worktree hay que usar `git add -f design/panel-redesign`).
- **L3** — «Escribe los diseños en feat/panel-redesign» y «ya te di todos los permisos, prosigue».
- **L4** — Decisiones de diseño: base blanca / casi negra (`#0B0B0B`) con un solo acento verde heredero del «helecho» de la marca; DIN de sistema (Bahnschrift / DIN Alternate) para títulos y cifras y Segoe UI Variable / SF Pro para el texto (el canvas no admite fuentes remotas; en la app se autoaloja una fuente equivalente); riel de 72 px con iconos y tooltips que se extiende a 248 px; curvas de nivel como motivo de marca. Resumen validado en 1280 px claro y oscuro y en 390 px.
- **L5** — El canvas no sigue la *junction* (su lista de diseños no reconoce enlaces de directorio), así que se reemplazó por una **copia** de los HTML y `design.json` en `design/panel-redesign` de la carpeta principal (sigue excluida en `.git/info/exclude`). La fuente de verdad es el worktree: tras cada `node build.mjs` hay que volver a copiar los HTML y `design.json`. Los comentarios del canvas (`comments.json`) se escriben en la copia de la carpeta principal.
- **L6** — Revisión de T3–T8: los 19 artboards se generan sin errores ni URL externas. Correcciones del padre: `app.js` atrapaba todos los clics cuando `<html>` tenía `data-state` (ahora solo `.mock [data-state]`); cifras que no cuadraban (distribución de reseñas 104/13/5/1/1 = 4,8; reservas del plan 19/2/1 para 45 viajeros; Estadísticas con 144 viajeros en 62 reservas); `--ink-3` claro a `#696963` (4,7:1 sobre gris); días fuera del mes ocultos; alturas de artboard medidas. Pestaña Calidad del canvas: 0 problemas, 19/19 accesibles; quedan consejos de objetivos táctiles de 44 px, aceptados por ser un panel de escritorio denso. Verificado en el navegador: mostrar contraseña, estados del prototipo, menú extensible, tema, interruptor y cierre del panel con Escape. Pendiente conocido: la salida 12 muestra llegadas marcadas aunque el artboard es del día anterior (dato de demostración).
- **L7** — Corte de entrega: 9 commits en `feat/panel-redesign` (≈ 23 250 líneas). La mayor parte son los 19 HTML generados de `2271b02`; los fuentes revisables son ≈ 3 800 líneas repartidas en 8 commits por pantalla. Al publicar conviene revisar los fuentes y tratar los HTML como generados.
