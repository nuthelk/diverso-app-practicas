# Sistema de diseño — Panel de agencias (Diverso)

Identidad «Bosque de niebla». Este documento se generó leyendo (solo lectura) las fuentes del panel; solo recoge valores
que existen en ellas. El artboard visual está en [`system.html`](./system.html).

Fuentes leídas:

- `apps/panel/src/app.css` — `@theme`, `@theme inline`, `:root`, `.dark` y las clases de componentes. Es la única fuente de los tokens visuales.
- `apps/panel/src/fonts.css` — `@font-face` de la fuente de la interfaz (paquete `@fontsource/atkinson-hyperlegible-next`, declarado en `apps/panel/package.json`, `^5.3.0`).
- `apps/panel/src/shared/ui/*.tsx` — Card, Metric, MetricsStrip, DataTable, StatusPill, Chips, Select, Field, Empty, PageHeader, Notice, SegmentedControl y `tones.ts`.
- `apps/panel/src/shared/lib/theme.ts` (solo la línea que alterna la clase `dark` en `<html>`).

## Temas

| Tema | Selector | Fuente |
| --- | --- | --- |
| Claro (por defecto) | `:root` (`color-scheme: light`) | `apps/panel/src/app.css` |
| Oscuro | `.dark` en `<html>` (`color-scheme: dark`); el variante de Tailwind es `@custom-variant dark (&:where(.dark, .dark *))` | `apps/panel/src/app.css` |

El panel **no usa** `[data-theme]`: el tema oscuro se activa con la clase `dark` (`apps/panel/src/shared/lib/theme.ts`). Ambos temas
definen exactamente los mismos nombres de token; los componentes los usan por nombre (`bg-surface`, `text-ink-2`,
`border-line`…) y nunca llevan colores sueltos.

## Colores — tema claro (`:root`)

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--fog` | `#edf0ea` | Niebla: fondo de página (`body`) | `apps/panel/src/app.css` |
| `--fog-2` | `#e1e7df` | Zonas hundidas: cabecera de tabla, hover de botones secundarios, píldora neutra | `apps/panel/src/app.css` |
| `--surface` | `#f9fbf7` | Tarjetas, campos, menús | `apps/panel/src/app.css` |
| `--line` | `#ccd6ca` | Bordes decorativos (tarjeta, líneas de tabla) | `apps/panel/src/app.css` |
| `--edge` | `#66786b` | Borde de controles (≥ 3:1): campo, botón secundario, chip | `apps/panel/src/app.css` |
| `--ink` | `#17261e` | Tinta principal (texto) | `apps/panel/src/app.css` |
| `--ink-2` | `#405146` | Tinta secundaria: etiquetas, ayudas, cabeceras de tabla | `apps/panel/src/app.css` |
| `--ink-3` | `#566659` | Tinta terciaria: placeholder (≥ 4,5:1) | `apps/panel/src/app.css` |
| `--forest` | `#1d382a` | El monte oscuro: barra superior, tarjeta de dinero (`.canopy`) | `apps/panel/src/app.css` |
| `--forest-2` | `#2b4b3a` | Borde de la tarjeta primaria sobre el monte | `apps/panel/src/app.css` |
| `--on-forest` | `#e8f0e4` | Texto principal sobre el monte | `apps/panel/src/app.css` |
| `--on-forest-2` | `#b9cdbe` | Texto secundario sobre el monte | `apps/panel/src/app.css` |
| `--fern` | `#3a6b43` | Helecho: acción principal, enlaces, barras, interruptor activo | `apps/panel/src/app.css` |
| `--on-fern` | `#ffffff` | Texto sobre helecho | `apps/panel/src/app.css` |
| `--moss` | `#6a8c4b` | Musgo: curvas de nivel (decorativo) | `apps/panel/src/app.css` |
| `--filled` | `#cbddb8` | Relleno de cupos reservados | `apps/panel/src/app.css` |
| `--heliconia` | `#b5361e` | Único acento cálido: hoy, urgente, hito activo, errores | `apps/panel/src/app.css` |
| `--on-heliconia` | `#ffffff` | Texto sobre heliconia | `apps/panel/src/app.css` |
| `--heliconia-bg` | `#fbe9e2` | Fondo tintado de error / hover de `.btn-danger` | `apps/panel/src/app.css` |
| `--peak` | `#9c6208` | Estrellas de reseñas | `apps/panel/src/app.css` |
| `--sandbox-bg` | `#f4e8c6` | «Modo de prueba», avisos y notas (fondo) | `apps/panel/src/app.css` |
| `--sandbox-ink` | `#55400a` | «Modo de prueba», avisos y notas (tinta) | `apps/panel/src/app.css` |
| `--halo` | `#0e5f7a` | Anillo de foco sobre claro | `apps/panel/src/app.css` |
| `--halo-forest` | `#a9dceb` | Anillo de foco sobre el monte (`.canopy`) | `apps/panel/src/app.css` |
| `--haze` | `rgb(255 255 255 / 0.65)` | Velo translúcido | `apps/panel/src/app.css` |

## Colores — tema oscuro (`.dark`)

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--fog` | `#0e1612` | Fondo de página | `apps/panel/src/app.css` |
| `--fog-2` | `#141f19` | Zonas hundidas | `apps/panel/src/app.css` |
| `--surface` | `#18261f` | Tarjetas, campos, menús | `apps/panel/src/app.css` |
| `--line` | `#2a3d33` | Bordes decorativos | `apps/panel/src/app.css` |
| `--edge` | `#7c9684` | Borde de controles | `apps/panel/src/app.css` |
| `--ink` | `#e6efe8` | Tinta principal | `apps/panel/src/app.css` |
| `--ink-2` | `#b7c9bc` | Tinta secundaria | `apps/panel/src/app.css` |
| `--ink-3` | `#97ad9e` | Tinta terciaria | `apps/panel/src/app.css` |
| `--forest` | `#08100c` | El monte oscuro | `apps/panel/src/app.css` |
| `--forest-2` | `#14241b` | Borde de la tarjeta primaria sobre el monte | `apps/panel/src/app.css` |
| `--on-forest` | `#e6efe8` | Texto principal sobre el monte | `apps/panel/src/app.css` |
| `--on-forest-2` | `#a9bfaf` | Texto secundario sobre el monte | `apps/panel/src/app.css` |
| `--fern` | `#8fcb93` | Acción principal, enlaces, barras | `apps/panel/src/app.css` |
| `--on-fern` | `#0b1f11` | Texto sobre helecho | `apps/panel/src/app.css` |
| `--moss` | `#7fa35c` | Curvas de nivel | `apps/panel/src/app.css` |
| `--filled` | `#2d4b35` | Relleno de cupos reservados | `apps/panel/src/app.css` |
| `--heliconia` | `#ff8f70` | Acento cálido | `apps/panel/src/app.css` |
| `--on-heliconia` | `#2b0d06` | Texto sobre heliconia | `apps/panel/src/app.css` |
| `--heliconia-bg` | `#3a1a12` | Fondo tintado de error | `apps/panel/src/app.css` |
| `--peak` | `#f0b94d` | Estrellas de reseñas | `apps/panel/src/app.css` |
| `--sandbox-bg` | `#3a3116` | Modo de prueba / avisos (fondo) | `apps/panel/src/app.css` |
| `--sandbox-ink` | `#f0dda2` | Modo de prueba / avisos (tinta) | `apps/panel/src/app.css` |
| `--halo` | `#8bd3ea` | Anillo de foco | `apps/panel/src/app.css` |
| `--halo-forest` | `#8bd3ea` | Anillo de foco sobre el monte | `apps/panel/src/app.css` |
| `--haze` | `rgb(130 170 150 / 0.1)` | Velo translúcido | `apps/panel/src/app.css` |

### Alias de Tailwind (`@theme inline`)

`@theme inline` expone 23 colores como utilidades (`bg-fog`, `text-ink-2`, `border-line`, `ring-line`…) apuntando a las
variables anteriores. No existe alias para `--halo-forest` ni `--haze`.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--color-fog` | `var(--fog)` | `bg-fog` | `apps/panel/src/app.css` |
| `--color-fog-2` | `var(--fog-2)` | `bg-fog-2` | `apps/panel/src/app.css` |
| `--color-surface` | `var(--surface)` | `bg-surface` | `apps/panel/src/app.css` |
| `--color-line` | `var(--line)` | `border-line` | `apps/panel/src/app.css` |
| `--color-edge` | `var(--edge)` | `border-edge` | `apps/panel/src/app.css` |
| `--color-ink` | `var(--ink)` | `text-ink` | `apps/panel/src/app.css` |
| `--color-ink-2` | `var(--ink-2)` | `text-ink-2` | `apps/panel/src/app.css` |
| `--color-ink-3` | `var(--ink-3)` | `text-ink-3` | `apps/panel/src/app.css` |
| `--color-forest` | `var(--forest)` | `bg-forest` | `apps/panel/src/app.css` |
| `--color-forest-2` | `var(--forest-2)` | `border-forest-2` | `apps/panel/src/app.css` |
| `--color-on-forest` | `var(--on-forest)` | `text-on-forest` | `apps/panel/src/app.css` |
| `--color-on-forest-2` | `var(--on-forest-2)` | `text-on-forest-2` | `apps/panel/src/app.css` |
| `--color-fern` | `var(--fern)` | `bg-fern`, `text-fern` | `apps/panel/src/app.css` |
| `--color-on-fern` | `var(--on-fern)` | `text-on-fern` | `apps/panel/src/app.css` |
| `--color-moss` | `var(--moss)` | `text-moss` | `apps/panel/src/app.css` |
| `--color-filled` | `var(--filled)` | `bg-filled` | `apps/panel/src/app.css` |
| `--color-heliconia` | `var(--heliconia)` | `bg-heliconia`, `text-heliconia` | `apps/panel/src/app.css` |
| `--color-on-heliconia` | `var(--on-heliconia)` | `text-on-heliconia` | `apps/panel/src/app.css` |
| `--color-heliconia-bg` | `var(--heliconia-bg)` | `bg-heliconia-bg` | `apps/panel/src/app.css` |
| `--color-peak` | `var(--peak)` | `text-peak` | `apps/panel/src/app.css` |
| `--color-sandbox-bg` | `var(--sandbox-bg)` | `bg-sandbox-bg` | `apps/panel/src/app.css` |
| `--color-sandbox-ink` | `var(--sandbox-ink)` | `text-sandbox-ink` | `apps/panel/src/app.css` |
| `--color-halo` | `var(--halo)` | `ring-halo` | `apps/panel/src/app.css` |

### Variable auxiliar

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--focus-halo` | `var(--halo-forest)` | Dentro de `.canopy` sustituye el color del anillo de foco (`:focus-visible` usa `var(--focus-halo, var(--halo))`) | `apps/panel/src/app.css` |

### Contraste verificado

Calculado con los valores de arriba (WCAG 2.x). Todos los pares de uso real superan AA en ambos temas.

| Par (texto sobre fondo) | Claro | Oscuro |
| --- | --- | --- |
| `--ink` / `--surface` | 15,14 | 13,38 |
| `--ink-2` / `--surface` | 8,12 | 9,05 |
| `--ink-3` / `--surface` (placeholder) | 5,86 | 6,58 |
| `--on-fern` / `--fern` (botón primario) | 6,24 | 9,14 |
| `--fern` / `--surface` (enlace) | 6,00 | 8,33 |
| `--on-heliconia` / `--heliconia` (urgente, «Hoy») | 5,98 | 8,10 |
| `--heliconia` / `--heliconia-bg` (error) | 5,09 | 7,05 |
| `--sandbox-ink` / `--sandbox-bg` | 8,10 | 9,55 |
| `--on-forest` / `--forest` | 10,91 | 16,40 |
| `--on-forest-2` / `--forest` | 7,59 | 9,87 |
| `--edge` / `--surface` (borde de control, ≥ 3:1) | 4,52 | 4,91 |
| `--halo` / `--surface` (anillo de foco) | 6,87 | 9,43 |

## Tipografía

**Fuente real de la interfaz: Atkinson Hyperlegible Next** (autoalojada con `@fontsource/atkinson-hyperlegible-next`, licencia
OFL 1.1; subconjuntos `latin` y `latin-ext`; pesos 400, 600 y 700; `font-display: swap`; solo `woff2`). Una sola familia para
texto, títulos y cifras. El artboard `system.html` usa solo una pila de fuentes del sistema (sin fuentes remotas), por lo que sus
tamaños de letra son idénticos pero la forma de los glifos difiere.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--font-sans` | `"Atkinson Hyperlegible Next", Calibri, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif` | Toda la interfaz, títulos y cifras | `apps/panel/src/app.css` |
| `--text-note` | `12px` | Notas, píldoras, `.section-label`, cabeceras de tabla | `apps/panel/src/app.css` |
| `--text-note--line-height` | `1.5` | Interlineado de `text-note` | `apps/panel/src/app.css` |
| `--text-detail` | `14px` | Detalle: etiquetas de campo, ayudas, chips, `.btn-sm` | `apps/panel/src/app.css` |
| `--text-detail--line-height` | `1.45` | Interlineado de `text-detail` (también el alto de `.field-label`) | `apps/panel/src/app.css` |
| `--text-body` | `16px` | Cuerpo, campos, botones, tabla | `apps/panel/src/app.css` |
| `--text-body--line-height` | `1.5` | Interlineado de `text-body` | `apps/panel/src/app.css` |
| `--text-lead` | `18px` | Texto destacado | `apps/panel/src/app.css` |
| `--text-lead--line-height` | `1.45` | Interlineado de `text-lead` | `apps/panel/src/app.css` |
| `--text-section` | `22px` | Títulos de sección y de tarjeta (`h2`), cifra pequeña de `Metric` | `apps/panel/src/app.css` |
| `--text-section--line-height` | `1.25` | Interlineado de `text-section` | `apps/panel/src/app.css` |
| `--text-page` | `28px` | Título de pantalla (`h1` de `PageHeader`), cifra de `Metric` desde `sm` | `apps/panel/src/app.css` |
| `--text-page--line-height` | `1.15` | Interlineado de `text-page` | `apps/panel/src/app.css` |
| `--text-figure-lg` | `36px` | Cifra grande | `apps/panel/src/app.css` |
| `--text-figure-lg--line-height` | `1.1` | Interlineado de `text-figure-lg` | `apps/panel/src/app.css` |

Reglas tipográficas (de `apps/panel/src/app.css`):

- `body`: `font-size: var(--text-body)`, `line-height: 1.5`, `font-variant-numeric: lining-nums`.
- `h1`–`h4`: `font-weight: 700`, `line-height: 1.2`, `font-family: var(--font-sans)`.
- `.section-label`: `--text-note`, peso 700, `letter-spacing: 0.08em`, mayúsculas, color `--ink-2`.
- `.figure`: peso 600, `font-variant-numeric: lining-nums tabular-nums` (precios, fechas, horas y cifras).
- `.ledger th`: `--text-note`, peso 700, `letter-spacing: 0.06em`, mayúsculas.

## Espaciado

`app.css` **no declara tokens de espaciado**: usa la escala por defecto de Tailwind v4 (clases como `p-5`, `px-4`, `gap-1.5`) y
valores en píxeles dentro de las clases de componente. Valores en píxeles observados en `apps/panel/src/app.css`:

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `gap` de `.pill` | `4px` | Separación ícono–texto en la píldora | `apps/panel/src/app.css` |
| `margin-bottom` de `.field-label` | `6px` | Etiqueta–campo | `apps/panel/src/app.css` |
| `gap` de `.btn`, `.chip`, `.sandbox` | `8px` | Ícono–texto | `apps/panel/src/app.css` |
| `padding` de `.field` | `9px 14px` | Relleno interior del campo | `apps/panel/src/app.css` |
| `padding` de `.btn` | `9px 20px` | Relleno del botón | `apps/panel/src/app.css` |
| `padding` de `.btn-sm` | `6px 16px` | Botón de fila o aviso | `apps/panel/src/app.css` |
| `padding` de `.chip` | `6px 16px` | Relleno del chip | `apps/panel/src/app.css` |
| `padding` de `.ledger th`, `.ledger td` | `10px 12px` | Celdas; la primera y la última columna llevan `20px` a los bordes | `apps/panel/src/app.css` |
| `min-height` de `.field`, `.btn`, `.icon-button` | `44px` | Área táctil mínima | `apps/panel/src/app.css` |
| `min-height` de `.btn-sm`, `.chip` | `40px` | Área táctil de controles pequeños | `apps/panel/src/app.css` |

En componentes (Tailwind): `Card` usa cabecera `px-5 pt-4 pb-3` y cuerpo `p-5`; `Metric` usa `px-4 py-4 sm:px-5`; `Notice` usa `px-4 py-3`.
Breakpoint propio: `--breakpoint-wide`.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--breakpoint-wide` | `86rem` | Ancho desde el que el Resumen pone la semana y «Quiénes van» lado a lado | `apps/panel/src/app.css` |

Puntos de corte de `@media` usados en CSS: `820px` (la tabla pasa a tarjetas), `1180px` y `640px` (columnas de `.strip`).

## Radios

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--radius-leaf` | `6px 20px 6px 20px` | «Hoja»: `Notice` (`rounded-leaf`); la fuente la describe para tarjetas y menús | `apps/panel/src/app.css` |
| `--radius-leaf-sm` | `4px 14px 4px 14px` | `.card`, `.strip`, lista de `Select` | `apps/panel/src/app.css` |
| `--radius-leaf-lg` | `8px 30px 8px 30px` | Hoja grande | `apps/panel/src/app.css` |
| `--radius-bud` | `50% 50% 50% 8px` | «Brote»: ícono de `Empty` y de `Notice` | `apps/panel/src/app.css` |
| `--radius-pill` | `999px` | Botones, chips, píldoras, `SegmentedControl`, interruptor | `apps/panel/src/app.css` |
| `--radius-field` | `12px` | Campos (`.field`) | `apps/panel/src/app.css` |

## Sombras

`app.css` **no declara tokens de sombra** (el diseño es plano, con bordes). Solo hay tres usos sueltos:

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `.field:focus` box-shadow | `0 0 0 3px color-mix(in srgb, var(--halo) 25%, transparent)` | Anillo suave de foco del campo | `apps/panel/src/app.css` |
| `.switch::after` box-shadow | `0 1px 3px rgb(0 0 0 / 0.3)` | Pulgar del interruptor | `apps/panel/src/app.css` |
| `shadow-xl shadow-black/20` | clase de Tailwind (el valor numérico lo resuelve Tailwind; no está en las fuentes) | Lista flotante de `Select` | `apps/panel/src/shared/ui/Select.tsx` |

Foco global (`:focus-visible`): `outline: 3px solid var(--focus-halo, var(--halo)); outline-offset: 3px`. Las capas flotantes usan
`z-[80]` (diálogos) y `z-[85]` (listas de `Select` y `TimeField`).

## Componentes — clases compartidas (`apps/panel/src/app.css`)

| Clase | Regla | Fuente |
| --- | --- | --- |
| `.field` | `min-height: 44px`, radio `--radius-field`, borde `1px solid var(--edge)`, fondo `--surface`, `padding: 9px 14px`, `--text-body`. Foco: borde `--halo` + anillo de 3 px. `aria-invalid='true'`: borde `--heliconia`. Placeholder `--ink-3` | `apps/panel/src/app.css` |
| `.field-label` | Bloque, `--text-detail`, peso 700, color `--ink-2`, `margin-bottom: 6px` | `apps/panel/src/app.css` |
| `.switch` | Interruptor 42×24 px, pastilla; activo `--fern` | `apps/panel/src/app.css` |
| `.btn` | Base: `min-height: 44px`, radio `--radius-pill`, `padding: 9px 20px`, peso 700; deshabilitado `opacity: 0.55` | `apps/panel/src/app.css` |
| `.btn-primary` | Fondo `--fern`, texto `--on-fern`; hover `brightness(1.12)` | `apps/panel/src/app.css` |
| `.btn-secondary` | Borde `--edge`, fondo `--surface`, texto `--ink`; hover `--fog-2` | `apps/panel/src/app.css` |
| `.btn-danger` | Borde y texto `--heliconia`; hover fondo `--heliconia-bg` | `apps/panel/src/app.css` |
| `.btn-urgent` | Fondo `--heliconia`, texto `--on-heliconia`; acción urgente o destructiva ya decidida | `apps/panel/src/app.css` |
| `.btn-text` | Sin borde, texto `--ink-2`, `padding: 7px 12px`; acción discreta de una fila | `apps/panel/src/app.css` |
| `.btn-sm` | `min-height: 40px`, `padding: 6px 16px`, `--text-detail` | `apps/panel/src/app.css` |
| `.icon-button` | Botón redondo 44×44 px, borde `--edge`, fondo `--surface` | `apps/panel/src/app.css` |
| `.link` | Peso 700, color `--fern`, subrayado con `text-underline-offset: 4px` | `apps/panel/src/app.css` |
| `.chip` | Filtro píldora `min-height: 40px`, borde `--edge`, texto `--ink-2`; elegido (`aria-pressed='true'` o radio marcado): fondo y borde `--fern`, texto `--on-fern` | `apps/panel/src/app.css` |
| `.section-title` | `flex`, `--text-section`, `line-height: 1.25` | `apps/panel/src/app.css` |
| `.section-label` | Etiqueta pequeña en mayúsculas (ver Tipografía) | `apps/panel/src/app.css` |
| `.figure` | Cifras con ancho fijo | `apps/panel/src/app.css` |
| `.ledger` | Tabla: cabecera `--fog-2` con líneas `--line`, filas con línea fina, hover `--fog-2` al 60 %, `.num` alineado a la derecha | `apps/panel/src/app.css` |
| `.ledger-stack` | Bajo 820 px la fila pasa a tarjeta: celda `data-primary` arriba y las demás «título: valor» (`data-th`) | `apps/panel/src/app.css` |
| `.strip` | Franja de cifras: grilla de `--strip-columns` (5 por defecto), borde `--line`, fondo `--surface`, radio `--radius-leaf-sm`; las `.card` internas pierden radio y quedan separadas por líneas | `apps/panel/src/app.css` |
| `.card` | Radio `--radius-leaf-sm`, borde `1px solid var(--line)`, fondo `--surface` | `apps/panel/src/app.css` |
| `.pill` | Radio `--radius-pill`, `padding: 1px 10px`, `--text-note`, peso 700 | `apps/panel/src/app.css` |
| `.pill-ok` | Fondo `--fern` al 10 %, texto `--fern` | `apps/panel/src/app.css` |
| `.pill-warning` | Fondo `--sandbox-bg`, texto `--sandbox-ink` | `apps/panel/src/app.css` |
| `.pill-error` | Fondo `--heliconia-bg`, texto `--heliconia` | `apps/panel/src/app.css` |
| `.pill-neutral` | Fondo `--fog-2`, texto `--ink-2` | `apps/panel/src/app.css` |
| `.pill-today` | Fondo `--heliconia`, texto `--on-heliconia` («Hoy», único acento cálido sobre una fecha) | `apps/panel/src/app.css` |
| `.canopy` | Contexto sobre el monte oscuro: foco `--halo-forest` y píldoras translúcidas con texto `--on-forest` | `apps/panel/src/app.css` |
| `.sandbox` | Indicador «Modo de prueba»: píldora con borde de trazos, fondo `--sandbox-bg`, texto `--sandbox-ink` | `apps/panel/src/app.css` |
| `.skip-link` | «Saltar al contenido»: aparece solo con foco de teclado | `apps/panel/src/app.css` |
| `.appear` / `.breathe` | Animaciones de entrada (0,35 s) y de carga (1,4 s); se anulan con `prefers-reduced-motion: reduce` | `apps/panel/src/app.css` |

## Componentes — React (`apps/panel/src/shared/ui/`)

| Componente | Estructura y reglas de uso | Fuente |
| --- | --- | --- |
| `Card` | `<section class="card">`. Con `title`: cabecera `px-5 pt-4 pb-3` con `border-b border-line`, `h2.text-section`, `action` a la derecha y `description` (`text-detail text-ink-2`); queda con `overflow-hidden`. Sin título, exige `label` (nombre accesible). `flush` quita el relleno `p-5` del cuerpo (tablas, listas con divisores) | `apps/panel/src/shared/ui/Card.tsx` |
| `Metric` | Dentro de `<dl>`: `.card px-4 py-4 sm:px-5` con `<dt>` (`text-detail font-bold text-ink-2`) y `<dd>` con la cifra (`.figure text-section sm:text-page font-bold`) y `sub` opcional. `tone`: `neutral`, `accent`/`ok` (`text-fern`), `warning` (`text-sandbox-ink`). `primary`: tarjeta `.canopy border-forest-2 bg-forest text-on-forest` | `apps/panel/src/shared/ui/Metric.tsx` |
| `MetricsStrip` | `<dl class="strip">` con `--strip-columns` (5 por defecto; 3 bajo 1180 px si hay más de 3 cifras; 2 bajo 640 px) | `apps/panel/src/shared/ui/MetricsStrip.tsx` |
| `DataTable` | `.ledger-stack` > `table.ledger` con `<caption class="sr-only">`, `th scope="col"`, columnas `num` (derecha) y `primary` (encabeza la tarjeta en móvil); `empty` y `footer` opcionales; roles ARIA explícitos para conservar la semántica al ser `display: block` | `apps/panel/src/shared/ui/DataTable.tsx` |
| `StatusPill` | `<span class="pill pill-{tone}">`; el estado (valores de Supabase, p. ej. `pendiente_pago`) se traduce a texto y a tono `ok`, `warning`, `error` o `neutral`; un estado desconocido se muestra tal cual en `neutral` | `apps/panel/src/shared/ui/StatusPill.tsx` |
| `Chips` | `role="group"` con `aria-label` y un `button.chip` por opción con `aria-pressed`; `count` opcional con `tabular-nums`; `flex flex-wrap gap-1.5` | `apps/panel/src/shared/ui/Chips.tsx` |
| `Select` | Dropdown propio: `button.field` con `aria-haspopup="listbox"`, `aria-expanded`, chevron que rota 180° al abrir. La lista (`ul[role=listbox]`) flota en `<body>`: `appear fixed z-[85] max-h-60 rounded-leaf-sm border border-line bg-surface py-1 shadow-xl shadow-black/20`; opción `px-3.5 py-2.5 text-body`, elegida `bg-fog-2 font-bold text-fern` con check. Teclado: ↓/↑ abren y mueven, Inicio/Fin, Enter/espacio eligen, Escape cierra | `apps/panel/src/shared/ui/Select.tsx` |
| `Field` | `<div>` con `label.field-label` ligada al control por `htmlFor`; `control(attrs)` recibe `id`, `aria-describedby`, `aria-invalid`; `help` en `text-detail text-ink-2` y `error` en `ErrorAlert text-detail` | `apps/panel/src/shared/ui/Field.tsx` |
| `Empty` | Centrado, `px-6 py-12 sm:px-10 sm:py-16`; ícono 56 px (`size-14 rounded-bud bg-fog-2 text-fern ring-1 ring-line`), `h3.text-section`, mensaje `text-body text-ink-2` (máx. `max-w-sm`) y acción opcional | `apps/panel/src/shared/ui/Empty.tsx` |
| `PageHeader` | `<header>` flex: enlace `.link` de «volver», `h1.text-page` con `beside` (píldora), contexto `text-body text-ink-2` (`max-w-[68ch]`) y `action` a la derecha | `apps/panel/src/shared/ui/PageHeader.tsx` |
| `Notice` | Franja `rounded-leaf border px-4 py-3 text-body` con brote de ícono 36 px (`rounded-bud`) y acción opcional. Tonos (`tones.ts`): `info` `bg-fog-2 text-ink border-line`; `warning` `bg-sandbox-bg text-sandbox-ink`; `error` `bg-heliconia-bg text-heliconia border-heliconia`. El `warning` es el aviso por defecto | `apps/panel/src/shared/ui/Notice.tsx`, `apps/panel/src/shared/ui/tones.ts` |
| `SegmentedControl` | `role="radiogroup"` en cápsula `rounded-pill border border-edge bg-fog-2 p-[3px]`; cada `button[role=radio]` con `min-h-[38px] text-detail font-bold`; elegido `bg-fern text-on-fern`. Solo el elegido entra con Tab; las flechas mueven la elección y el foco | `apps/panel/src/shared/ui/SegmentedControl.tsx` |

## Recuento de tokens

| Grupo | Cantidad |
| --- | --- |
| Colores (tema claro) | 25 |
| Colores (tema oscuro) | 25 (mismos nombres) |
| Alias de color de Tailwind (`@theme inline`) | 23 |
| Variable auxiliar de foco | 1 |
| Tipografía (`--font-sans` + 7 tamaños + 7 interlineados) | 15 |
| Espaciado (tokens declarados) | 0 (más 10 valores observados y `--breakpoint-wide`) |
| Radios | 6 |
| Sombras (tokens declarados) | 0 (3 usos sueltos) |
| Componentes React documentados | 12 |
| Clases de componente compartidas | 31 |

## No capturado

- Valor numérico de `shadow-xl` (lo resuelve Tailwind, no figura en las fuentes).
- Escala de espaciado por defecto de Tailwind v4 (no redeclarada en `app.css`); solo se documentan los valores presentes en las fuentes.
- Componentes de `shared/ui/` fuera del alcance pedido (`Dialog`, `ConfirmDialog`, `Toast`, `TimeField`, `Avatar`, `Logo`, `Icon`, `Skeleton`, `Spinner`, `ErrorAlert`, `PageSkeleton`, `RefreshDataButton`, `Page`).
