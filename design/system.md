# Sistema de diseño — Panel de agencias (Diverso)

Identidad del rediseño del panel: base blanca (claro) y casi negra (oscuro) con un solo acento verde; títulos y cifras en Barlow y
texto en la fuente del sistema. Este documento se generó leyendo (solo lectura) las fuentes del panel; solo recoge valores que
existen en ellas. El artboard visual está en [`system.html`](./system.html).

Fuentes leídas:

- `apps/panel/src/app.css` — `@theme`, `@theme inline`, `:root`, `.dark`, las clases de componente y el bloque de impresión. Es la única fuente de los tokens visuales.
- `apps/panel/src/fonts.css` — `@font-face` de Barlow (paquete `@fontsource/barlow`, declarado en `apps/panel/package.json`, `^5.3.1`).
- `apps/panel/src/shared/ui/*.tsx` — Card, Metric, MetricsStrip, DataTable, StatusPill, Chips, Select, Field, Empty, PageHeader, Notice, SegmentedControl, Sparkline, Meter, Stars, Topography, Avatar, Dialog, Toast, Page, Skeleton, Pager y `tones.ts`.
- `apps/panel/src/shared/ui/rail/*.tsx` — el riel lateral: PanelFrame, Rail, RailItem, RailFooter, ThemeControl y MobileBars.
- `apps/panel/src/shared/lib/theme.ts` y `apps/panel/src/shared/lib/rail.ts` — la preferencia de tema y el estado del riel.
- `apps/panel/index.html` — solo la lectura de la clave del tema antes del primer render.

## Temas

| Tema | Selector | Fuente |
| --- | --- | --- |
| Claro (por defecto) | `:root` (`color-scheme: light`) | `apps/panel/src/app.css` |
| Oscuro | `.dark` en `<html>` (`color-scheme: dark`); el variante de Tailwind es `@custom-variant dark (&:where(.dark, .dark *))` | `apps/panel/src/app.css` |
| Impresión | `@media print` fuerza una hoja clara y horizontal (`color-scheme: light`) y redefine en `:root, .dark` solo estos tokens: `--canvas`, `--surface`, `--surface-2`, `--sunken`, `--line`, `--edge`, `--ink`, `--ink-2`, `--ink-3`, `--primary`, `--ok`, `--bad`, `--warn-soft`, `--warn` | `apps/panel/src/app.css` |

El panel **no usa** `[data-theme]`: el tema oscuro se activa con la clase `dark` en `<html>`, que alterna `applyTheme()` de
`apps/panel/src/shared/lib/theme.ts`.

- **Preferencia del tema**: clave `diverso-panel-theme` en `localStorage`, con los valores `system` (por defecto, sigue `prefers-color-scheme: dark`), `light` y `dark`. Los valores viejos `sistema`, `claro` y `oscuro` se leen y se migran. El script de `apps/panel/index.html` aplica la clase antes del primer render.
- **Riel lateral**: clave `diverso-panel-rail` en `localStorage`; `open` lo deja extendido (248 px) y cualquier otro valor, o nada, contraído (72 px). Fuente: `apps/panel/src/shared/lib/rail.ts`.
- Ambos temas definen exactamente los mismos nombres de token. Los nombres son de **rol**, no de color: lo que cambia entre temas es el valor. Los componentes los usan por nombre (`bg-surface`, `text-ink-2`, `border-line`…) y no llevan colores sueltos.

## Colores — tema claro (`:root`)

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--canvas` | `#f4f4f1` | Fondo de página (`body`); barra superior del celular (al 90 %); texto del globo del riel | `apps/panel/src/app.css` |
| `--surface` | `#ffffff` | Tarjetas, campos, menús, diálogos, riel | `apps/panel/src/app.css` |
| `--surface-2` | `#fafaf8` | Tarjetas hundidas: cabecera y pie de tabla, fila al pasar el puntero, aviso informativo | `apps/panel/src/app.css` |
| `--sunken` | `#efefeb` | Pistas (`.seg`, `Meter`), píldora neutra, esqueletos, ícono de `Empty`, avatar neutro | `apps/panel/src/app.css` |
| `--hover` | `#f2f2ef` | Fondo al pasar el puntero: botón secundario, `.btn-text`, chip, renglón del riel, opción de `Select` | `apps/panel/src/app.css` |
| `--line` | `#e7e7e3` | Bordes decorativos: tarjeta, líneas de tabla, separadores del riel | `apps/panel/src/app.css` |
| `--line-strong` | `#d6d6d1` | Separadores fuertes: botón secundario, chip, `.icon-button`, estrella apagada, asa del riel | `apps/panel/src/app.css` |
| `--edge` | `#8b8b85` | Borde de controles (≥ 3:1): `.field`; fondo del interruptor apagado | `apps/panel/src/app.css` |
| `--ink` | `#121212` | Tinta principal (texto); barra de `Meter`; globo del riel y `Toast` | `apps/panel/src/app.css` |
| `--ink-2` | `#53534e` | Tinta secundaria: etiquetas, texto de botones de baja jerarquía, renglón inactivo del riel | `apps/panel/src/app.css` |
| `--ink-3` | `#696963` | Tinta terciaria (≥ 4,5:1): placeholder, ayudas, `.section-label`, cabeceras de tabla | `apps/panel/src/app.css` |
| `--ink-4` | `#a3a39d` | Tinta deshabilitada (decorativa) | `apps/panel/src/app.css` |
| `--primary` | `#121212` | Acción principal (negro en claro, casi blanco en oscuro): `.btn-primary`, chip elegido, renglón activo del riel | `apps/panel/src/app.css` |
| `--on-primary` | `#ffffff` | Texto sobre `--primary` | `apps/panel/src/app.css` |
| `--primary-hover` | `#2b2b2b` | Fondo de `.btn-primary` al pasar el puntero | `apps/panel/src/app.css` |
| `--hero` | `#121212` | Bloque oscuro: tarjeta de dinero (`Metric primary`) y barra superior | `apps/panel/src/app.css` |
| `--on-hero` | `#f4f4f1` | Texto principal sobre el bloque oscuro; fondo de las píldoras sobre `.hero` (al 14 %) | `apps/panel/src/app.css` |
| `--on-hero-2` | `#a9a9a3` | Texto secundario sobre el bloque oscuro | `apps/panel/src/app.css` |
| `--hero-line` | `rgb(255 255 255 / 0.09)` | Borde y líneas sobre el bloque oscuro; anillos de `Topography` | `apps/panel/src/app.css` |
| `--accent` | `#1c7a4a` | Único acento de color (verde): interruptor encendido, selección, marcas | `apps/panel/src/app.css` |
| `--accent-soft` | `#e5f2ea` | Fondo suave del acento | `apps/panel/src/app.css` |
| `--on-accent` | `#ffffff` | Texto o perilla sobre `--accent` | `apps/panel/src/app.css` |
| `--accent-bright` | `#37b874` | Acento claro sobre el bloque oscuro: anillos destacados de `Topography`, punto de pendientes del riel contraído | `apps/panel/src/app.css` |
| `--ok` | `#1c7a4a` | Éxito (hecho, pagado, confirmado): texto de `.pill-ok`, variación que sube en `Metric` | `apps/panel/src/app.css` |
| `--ok-soft` | `#e5f2ea` | Fondo de `.pill-ok` | `apps/panel/src/app.css` |
| `--on-ok` | `#ffffff` | Texto sobre `--ok` | `apps/panel/src/app.css` |
| `--warn` | `#8a5300` | «Modo de prueba», avisos y notas (tinta); `.pill-warning` | `apps/panel/src/app.css` |
| `--warn-soft` | `#fbefd6` | «Modo de prueba», avisos y notas (fondo) | `apps/panel/src/app.css` |
| `--bad` | `#b42318` | Hoy, urgente, errores: `.btn-urgent`, `.pill-error`, `.pill-today`, campo inválido, variación que baja | `apps/panel/src/app.css` |
| `--bad-soft` | `#fcebe8` | Fondo tintado de error; hover de `.btn-danger`; halo de campo inválido | `apps/panel/src/app.css` |
| `--on-bad` | `#ffffff` | Texto sobre `--bad` | `apps/panel/src/app.css` |
| `--info` | `#1f5aa6` | Informativo (tinta) | `apps/panel/src/app.css` |
| `--info-soft` | `#e7effa` | Informativo (fondo) | `apps/panel/src/app.css` |
| `--star` | `#a66300` | Estrellas de reseñas (`Stars`) | `apps/panel/src/app.css` |
| `--focus` | `#2563eb` | Anillo de foco sobre claro y borde del campo enfocado | `apps/panel/src/app.css` |
| `--focus-on-hero` | `#7ea6ff` | Anillo de foco sobre el bloque oscuro (`.hero`) | `apps/panel/src/app.css` |
| `--knob` | `#ffffff` | Perilla del interruptor apagado | `apps/panel/src/app.css` |
| `--bar` | `#e3e3de` | Relleno de las barras de las gráficas | `apps/panel/src/app.css` |
| `--bar-hi` | `#121212` | Barra destacada de las gráficas | `apps/panel/src/app.css` |
| `--c1` | `#121212` | Serie 1 de las gráficas | `apps/panel/src/app.css` |
| `--c2` | `#1c7a4a` | Serie 2 de las gráficas | `apps/panel/src/app.css` |
| `--c3` | `#6f6f69` | Serie 3 de las gráficas | `apps/panel/src/app.css` |
| `--c4` | `#b9b9b3` | Serie 4 de las gráficas | `apps/panel/src/app.css` |
| `--c5` | `#e3e3de` | Serie 5 de las gráficas | `apps/panel/src/app.css` |
| `--tint-green` | `#e5f2ea` | Fondo de etiqueta o avatar verde | `apps/panel/src/app.css` |
| `--tint-green-ink` | `#1c6b42` | Tinta de etiqueta o avatar verde | `apps/panel/src/app.css` |
| `--tint-blue` | `#e6eefb` | Fondo de etiqueta o avatar azul | `apps/panel/src/app.css` |
| `--tint-blue-ink` | `#1f4f94` | Tinta de etiqueta o avatar azul | `apps/panel/src/app.css` |
| `--tint-amber` | `#fbefd6` | Fondo de etiqueta o avatar ámbar | `apps/panel/src/app.css` |
| `--tint-amber-ink` | `#7a4a00` | Tinta de etiqueta o avatar ámbar | `apps/panel/src/app.css` |
| `--tint-rose` | `#fbe8ea` | Fondo de etiqueta o avatar rosa | `apps/panel/src/app.css` |
| `--tint-rose-ink` | `#9b2335` | Tinta de etiqueta o avatar rosa | `apps/panel/src/app.css` |
| `--haze` | `rgb(255 255 255 / 0.65)` | Velo translúcido (sin alias de Tailwind) | `apps/panel/src/app.css` |

## Colores — tema oscuro (`.dark`)

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--canvas` | `#0b0b0b` | Fondo de página (`body`); barra superior del celular (al 90 %); texto del globo del riel | `apps/panel/src/app.css` |
| `--surface` | `#141414` | Tarjetas, campos, menús, diálogos, riel | `apps/panel/src/app.css` |
| `--surface-2` | `#181818` | Tarjetas hundidas: cabecera y pie de tabla, fila al pasar el puntero, aviso informativo | `apps/panel/src/app.css` |
| `--sunken` | `#1f1f1f` | Pistas (`.seg`, `Meter`), píldora neutra, esqueletos, ícono de `Empty`, avatar neutro | `apps/panel/src/app.css` |
| `--hover` | `#1c1c1c` | Fondo al pasar el puntero: botón secundario, `.btn-text`, chip, renglón del riel, opción de `Select` | `apps/panel/src/app.css` |
| `--line` | `#242424` | Bordes decorativos: tarjeta, líneas de tabla, separadores del riel | `apps/panel/src/app.css` |
| `--line-strong` | `#333333` | Separadores fuertes: botón secundario, chip, `.icon-button`, estrella apagada, asa del riel | `apps/panel/src/app.css` |
| `--edge` | `#6e6e69` | Borde de controles (≥ 3:1): `.field`; fondo del interruptor apagado | `apps/panel/src/app.css` |
| `--ink` | `#f2f2ef` | Tinta principal (texto); barra de `Meter`; globo del riel y `Toast` | `apps/panel/src/app.css` |
| `--ink-2` | `#b3b3ad` | Tinta secundaria: etiquetas, texto de botones de baja jerarquía, renglón inactivo del riel | `apps/panel/src/app.css` |
| `--ink-3` | `#8f8f89` | Tinta terciaria (≥ 4,5:1): placeholder, ayudas, `.section-label`, cabeceras de tabla | `apps/panel/src/app.css` |
| `--ink-4` | `#5e5e59` | Tinta deshabilitada (decorativa) | `apps/panel/src/app.css` |
| `--primary` | `#f2f2ef` | Acción principal (negro en claro, casi blanco en oscuro): `.btn-primary`, chip elegido, renglón activo del riel | `apps/panel/src/app.css` |
| `--on-primary` | `#0e0e0e` | Texto sobre `--primary` | `apps/panel/src/app.css` |
| `--primary-hover` | `#d9d9d4` | Fondo de `.btn-primary` al pasar el puntero | `apps/panel/src/app.css` |
| `--hero` | `#10251a` | Bloque oscuro: tarjeta de dinero (`Metric primary`) y barra superior | `apps/panel/src/app.css` |
| `--on-hero` | `#eaf4ee` | Texto principal sobre el bloque oscuro; fondo de las píldoras sobre `.hero` (al 14 %) | `apps/panel/src/app.css` |
| `--on-hero-2` | `#9db8a8` | Texto secundario sobre el bloque oscuro | `apps/panel/src/app.css` |
| `--hero-line` | `rgb(255 255 255 / 0.07)` | Borde y líneas sobre el bloque oscuro; anillos de `Topography` | `apps/panel/src/app.css` |
| `--accent` | `#4cc38a` | Único acento de color (verde): interruptor encendido, selección, marcas | `apps/panel/src/app.css` |
| `--accent-soft` | `#122a1d` | Fondo suave del acento | `apps/panel/src/app.css` |
| `--on-accent` | `#06120b` | Texto o perilla sobre `--accent` | `apps/panel/src/app.css` |
| `--accent-bright` | `#4cc38a` | Acento claro sobre el bloque oscuro: anillos destacados de `Topography`, punto de pendientes del riel contraído | `apps/panel/src/app.css` |
| `--ok` | `#4cc38a` | Éxito (hecho, pagado, confirmado): texto de `.pill-ok`, variación que sube en `Metric` | `apps/panel/src/app.css` |
| `--ok-soft` | `#122a1d` | Fondo de `.pill-ok` | `apps/panel/src/app.css` |
| `--on-ok` | `#06120b` | Texto sobre `--ok` | `apps/panel/src/app.css` |
| `--warn` | `#e9b25a` | «Modo de prueba», avisos y notas (tinta); `.pill-warning` | `apps/panel/src/app.css` |
| `--warn-soft` | `#2a2010` | «Modo de prueba», avisos y notas (fondo) | `apps/panel/src/app.css` |
| `--bad` | `#f28b7d` | Hoy, urgente, errores: `.btn-urgent`, `.pill-error`, `.pill-today`, campo inválido, variación que baja | `apps/panel/src/app.css` |
| `--bad-soft` | `#2e1512` | Fondo tintado de error; hover de `.btn-danger`; halo de campo inválido | `apps/panel/src/app.css` |
| `--on-bad` | `#2b0c08` | Texto sobre `--bad` | `apps/panel/src/app.css` |
| `--info` | `#82aef0` | Informativo (tinta) | `apps/panel/src/app.css` |
| `--info-soft` | `#14223a` | Informativo (fondo) | `apps/panel/src/app.css` |
| `--star` | `#e9b25a` | Estrellas de reseñas (`Stars`) | `apps/panel/src/app.css` |
| `--focus` | `#7ea6ff` | Anillo de foco sobre claro y borde del campo enfocado | `apps/panel/src/app.css` |
| `--focus-on-hero` | `#7ea6ff` | Anillo de foco sobre el bloque oscuro (`.hero`) | `apps/panel/src/app.css` |
| `--knob` | `#f2f2ef` | Perilla del interruptor apagado | `apps/panel/src/app.css` |
| `--bar` | `#2a2a2a` | Relleno de las barras de las gráficas | `apps/panel/src/app.css` |
| `--bar-hi` | `#f2f2ef` | Barra destacada de las gráficas | `apps/panel/src/app.css` |
| `--c1` | `#f2f2ef` | Serie 1 de las gráficas | `apps/panel/src/app.css` |
| `--c2` | `#4cc38a` | Serie 2 de las gráficas | `apps/panel/src/app.css` |
| `--c3` | `#8f8f89` | Serie 3 de las gráficas | `apps/panel/src/app.css` |
| `--c4` | `#4a4a46` | Serie 4 de las gráficas | `apps/panel/src/app.css` |
| `--c5` | `#2c2c2a` | Serie 5 de las gráficas | `apps/panel/src/app.css` |
| `--tint-green` | `#122a1d` | Fondo de etiqueta o avatar verde | `apps/panel/src/app.css` |
| `--tint-green-ink` | `#7ed3a6` | Tinta de etiqueta o avatar verde | `apps/panel/src/app.css` |
| `--tint-blue` | `#14223a` | Fondo de etiqueta o avatar azul | `apps/panel/src/app.css` |
| `--tint-blue-ink` | `#9cc0f5` | Tinta de etiqueta o avatar azul | `apps/panel/src/app.css` |
| `--tint-amber` | `#2a2010` | Fondo de etiqueta o avatar ámbar | `apps/panel/src/app.css` |
| `--tint-amber-ink` | `#efc27a` | Tinta de etiqueta o avatar ámbar | `apps/panel/src/app.css` |
| `--tint-rose` | `#2e1519` | Fondo de etiqueta o avatar rosa | `apps/panel/src/app.css` |
| `--tint-rose-ink` | `#f2a3ae` | Tinta de etiqueta o avatar rosa | `apps/panel/src/app.css` |
| `--haze` | `rgb(255 255 255 / 0.06)` | Velo translúcido (sin alias de Tailwind) | `apps/panel/src/app.css` |

### Alias de Tailwind (`@theme inline`)

`@theme inline` expone 51 colores como utilidades (`bg-surface`, `text-ink-2`, `border-line`, `ring-focus`…) con un único patrón: `--color-<nombre>: var(--<nombre>)` (fuente: `apps/panel/src/app.css`). Tokens sin alias: `--focus-on-hero`, `--haze`.

### Variables auxiliares

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--focus-ring` | `var(--focus-on-hero)` | Se declara en `.hero`: dentro del bloque oscuro sustituye el color del anillo de foco (`:focus-visible` usa `var(--focus-ring, var(--focus))`); `Dialog` lo fija a `var(--focus)` | `apps/panel/src/app.css` |
| `--strip-columns` | `5` | Valor por defecto de las columnas de `.strip` (`MetricsStrip` lo fija con su prop `columns`) | `apps/panel/src/app.css` |

## Tipografía

**Títulos y cifras: Barlow** (autoalojada con `@fontsource/barlow`, licencia OFL 1.1; pesos 500 y 600; subconjuntos `latin` y
`latin-ext`; `font-display: swap`; solo `woff2`; `apps/panel/src/fonts.css`). **Texto: la fuente del sistema**, sin descarga. El
artboard `system.html` no puede cargar la web font, así que dibuja los títulos y las cifras con el respaldo de `--font-display`
(`"Bahnschrift", "DIN Alternate"` y la pila de `--font-sans`): los tamaños son idénticos y la forma de los glifos difiere.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--font-sans` | `"Segoe UI Variable Text", "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, "Helvetica Neue", Arial, sans-serif` | Texto de la interfaz: la fuente del sistema, sin descarga | `apps/panel/src/app.css` |
| `--font-display` | `"Barlow", "Bahnschrift", "DIN Alternate", var(--font-sans)` | Títulos (`h1`–`h4`) y cifras (`.figure`): Barlow autoalojada, con DIN del sistema mientras baja | `apps/panel/src/app.css` |
| `--text-note` | `12px` | Notas, píldoras, `.section-label`, cabeceras de tabla, `.btn-sm`, `.seg-sm`, contador del riel | `apps/panel/src/app.css` |
| `--text-note--line-height` | `1.5` | Interlineado de `text-note` | `apps/panel/src/app.css` |
| `--text-detail` | `13px` | Detalle: etiquetas de campo, ayudas, `.btn`, `.chip`, `.seg`, descripción de tarjeta, renglón del riel, `Notice` | `apps/panel/src/app.css` |
| `--text-detail--line-height` | `1.45` | Interlineado de `text-detail` | `apps/panel/src/app.css` |
| `--text-body` | `14px` | Cuerpo: campos, tabla (`.ledger`), título de `Card`, opciones de `Select` | `apps/panel/src/app.css` |
| `--text-body--line-height` | `1.5` | Interlineado de `text-body` | `apps/panel/src/app.css` |
| `--text-lead` | `16px` | Texto destacado: título de `Empty`, marca «Diverso» del riel, título de la barra del celular, signo `$` de `Metric` | `apps/panel/src/app.css` |
| `--text-lead--line-height` | `1.45` | Interlineado de `text-lead` | `apps/panel/src/app.css` |
| `--text-section` | `18px` | Títulos de sección (`.section-title`) y de diálogo; cifra de `Metric` bajo `sm` | `apps/panel/src/app.css` |
| `--text-section--line-height` | `1.3` | Interlineado de `text-section` | `apps/panel/src/app.css` |
| `--text-page` | `28px` | Título de pantalla (`h1` de `PageHeader`) | `apps/panel/src/app.css` |
| `--text-page--line-height` | `1.15` | Interlineado de `text-page` | `apps/panel/src/app.css` |
| `--text-figure-lg` | `27px` | Cifra de `Metric` desde `sm` | `apps/panel/src/app.css` |
| `--text-figure-lg--line-height` | `1.15` | Interlineado de `text-figure-lg` | `apps/panel/src/app.css` |

Reglas tipográficas (de `apps/panel/src/app.css`):

- `html`: `font-family: var(--font-sans)`.
- `body`: `font-size: var(--text-body)`, `line-height: 1.5`, `font-variant-numeric: lining-nums`.
- `h1`–`h4`: `font-family: var(--font-display)`, peso `600`, `line-height: 1.2`, `letter-spacing: -0.01em`.
- `.section-title`: `var(--font-display)`, `--text-section`, peso `600`, `line-height: var(--text-section--line-height)`.
- `.section-label`: `--text-note`, peso `600`, `letter-spacing: 0.02em`, color `--ink-3`.
- `.figure`: `var(--font-display)`, peso `500`, `letter-spacing: -0.01em`, `font-variant-numeric: lining-nums tabular-nums` (precios, fechas, horas y cifras).
- `.ledger th`: `--text-note`, peso `600`, color `--ink-3`.

## Espaciado

`app.css` **no declara tokens de espaciado**: usa la escala por defecto de Tailwind v4 (clases como `p-4.5`, `px-3.5`, `gap-1.5`) y
valores en píxeles dentro de las clases de componente. Valores en píxeles observados en `apps/panel/src/app.css`:

| Clase | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `.field` padding | `8px 12px` | Relleno interior del campo (alto mínimo `40px`) | `apps/panel/src/app.css` |
| `.field-label` margin-bottom | `6px` | Etiqueta–campo | `apps/panel/src/app.css` |
| `.btn` padding | `6px 14px` | Relleno del botón (alto mínimo `36px`, `gap: 8px`) | `apps/panel/src/app.css` |
| `.btn-sm` padding | `4px 11px` | Botón de una fila o de un aviso (alto mínimo `30px`, `gap: 6px`) | `apps/panel/src/app.css` |
| `.btn-text` padding | `6px 12px` | Acción discreta de una fila | `apps/panel/src/app.css` |
| `.icon-button` tamaño | `36px` | Botón cuadrado de solo ícono (`36px` × `36px`) | `apps/panel/src/app.css` |
| `.chip` padding | `4px 12px` | Relleno del chip (alto mínimo `30px`, `gap: 6px`) | `apps/panel/src/app.css` |
| `.seg` padding | `3px` | Relleno de la pista segmentada (`gap: 2px`) | `apps/panel/src/app.css` |
| `.seg > button` padding | `0 12px` | Relleno de cada opción (alto mínimo `30px`, `gap: 6px`); `.seg-sm`: `0 10px` y `26px` | `apps/panel/src/app.css` |
| `.switch` tamaño | `38px` | Interruptor de `38px` × `22px`; perilla de `16px` a `3px` del borde | `apps/panel/src/app.css` |
| `.pill` padding | `0 9px` | Relleno de la píldora (alto mínimo `22px`, `gap: 6px`, punto de `6px`) | `apps/panel/src/app.css` |
| `.sandbox` padding | `4px 14px` | «Modo de prueba» (alto mínimo `30px`, `gap: 8px`) | `apps/panel/src/app.css` |
| `.ledger th` padding | `9px 12px` | Cabecera de tabla | `apps/panel/src/app.css` |
| `.ledger td` padding | `8px 12px` | Celda de tabla; la primera y la última columna llevan `18px` a los bordes | `apps/panel/src/app.css` |
| `.section-title` gap | `10px` | Separación dentro del título de sección | `apps/panel/src/app.css` |

En componentes (Tailwind): `Card` usa cabecera `px-4.5 py-3.5` y cuerpo `p-4.5` (`px-4.5 pb-4.5` con título); `Metric` usa `px-3.5 py-3 sm:px-4.5 sm:py-4`; `Notice` usa `px-3.5 py-3`; `Page` usa `px-3.5 pt-4 pb-6 sm:px-7 sm:pt-5.5 sm:pb-10`. Cada paso de Tailwind v4 vale 0,25 rem.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--breakpoint-wide` | `86rem` | Ancho desde el que el Resumen pone la semana y «Quiénes van» lado a lado | `apps/panel/src/app.css` |

Puntos de corte de `@media` usados en CSS: `820px` (la tabla pasa a tarjetas, solo en pantalla), `1180px` y `640px` (columnas de `.strip`). El marco usa el breakpoint `lg` de Tailwind (`64rem`) para pasar del menú deslizable al riel fijo.

## Radios

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--radius-soft` | `8px` | Cosas pequeñas: opciones de `Select`, globo del riel, ícono de la barra del celular | `apps/panel/src/app.css` |
| `--radius-block` | `12px` | Avatares, `Notice`, renglón del riel, lista de `Select`, ícono de `Empty` | `apps/panel/src/app.css` |
| `--radius-card` | `16px` | `.card` y `.strip`; esqueleto por defecto | `apps/panel/src/app.css` |
| `--radius-sheet` | `24px` | Diálogos (`Dialog`); en el celular solo las esquinas de arriba | `apps/panel/src/app.css` |
| `--radius-field` | `10px` | Campos (`.field`), `.icon-button` | `apps/panel/src/app.css` |
| `--radius-pill` | `999px` | Botones, chips, píldoras, `.seg`, interruptor, `Meter` | `apps/panel/src/app.css` |

## Sombras

El diseño es casi plano (bordes en lugar de sombras). Dos tokens, que cambian con el tema:

**Tema claro (`:root`)**

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--shadow-card` | `0 1px 2px rgb(18 18 18 / 0.04)` | Sombra de `.card` y `.strip` (claro) | `apps/panel/src/app.css` |
| `--shadow-pop` | `0 22px 48px -18px rgb(18 18 18 / 0.32), 0 2px 8px rgb(18 18 18 / 0.06)` | Capas flotantes `.pop` (diálogos, listas de `Select` y `TimeField`) y menú deslizable del riel (claro) | `apps/panel/src/app.css` |

**Tema oscuro (`.dark`)**

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--shadow-card` | `none` | Sombra de `.card` y `.strip` (oscuro) | `apps/panel/src/app.css` |
| `--shadow-pop` | `0 22px 48px -16px rgb(0 0 0 / 0.75), 0 0 0 1px #2a2a2a` | Capas flotantes `.pop` (diálogos, listas de `Select` y `TimeField`) y menú deslizable del riel (oscuro) | `apps/panel/src/app.css` |

Usos sueltos de sombra y velo en `apps/panel/src/app.css`:

| Elemento | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `.field:focus` box-shadow | `0 0 0 1px var(--focus)` | Segundo trazo del campo enfocado | `apps/panel/src/app.css` |
| `.field[aria-invalid='true']` box-shadow | `0 0 0 3px var(--bad-soft)` | Halo del campo inválido | `apps/panel/src/app.css` |
| `.switch::after` box-shadow | `0 1px 2px rgb(0 0 0 / 0.2)` | Perilla del interruptor | `apps/panel/src/app.css` |
| `.seg` opción elegida box-shadow | `0 1px 2px rgb(0 0 0 / 0.1), 0 0 0 1px var(--line)` | Opción elegida (en oscuro no lleva sombra y el fondo es `--line-strong`) | `apps/panel/src/app.css` |
| `.scrim` fondo | `rgb(10 10 10 / 0.32)` | Telón tras un diálogo (claro) | `apps/panel/src/app.css` |
| `.dark .scrim` fondo | `rgb(0 0 0 / 0.6)` | Telón tras un diálogo (oscuro) | `apps/panel/src/app.css` |

Foco global (`:focus-visible`): `outline: 2px solid var(--focus-ring, var(--focus)); outline-offset: 2px`. Las capas flotantes usan
`z-[80]` (diálogos), `z-[85]` (listas de `Select` y `TimeField`) y `z-[75]` (menú deslizable del riel, con telón `z-[70]` `bg-black/40`).

## Componentes — clases compartidas (`apps/panel/src/app.css`)

| Clase | Regla | Fuente |
| --- | --- | --- |
| `.hero` | Bloque oscuro: fija `--focus-ring: var(--focus-on-hero)`; sus `.pill` llevan fondo `--on-hero` al 14 % y texto `--on-hero` | `apps/panel/src/app.css` |
| `.field` | `min-height: 40px`, radio `--radius-field`, borde `1px solid var(--edge)`, fondo `--surface`, `padding: 8px 12px`, `--text-body`. Hover: borde `--ink-2`. Foco: borde `--focus` + `0 0 0 1px var(--focus)`. `aria-invalid='true'`: borde `--bad` + halo `--bad-soft` de 3 px. Placeholder `--ink-3` | `apps/panel/src/app.css` |
| `.field-label` | Bloque, `--text-detail`, peso 600, color `--ink`, `margin-bottom: 6px` | `apps/panel/src/app.css` |
| `.switch` | Interruptor 38×22 px, pastilla, fondo `--edge`; activo `--accent` con perilla `--on-accent` | `apps/panel/src/app.css` |
| `.btn` | Base: `min-height: 36px`, radio `--radius-pill`, `padding: 6px 14px`, `--text-detail`, peso 600; deshabilitado `opacity: 0.5` | `apps/panel/src/app.css` |
| `.btn-primary` | Fondo `--primary`, texto `--on-primary`; hover `--primary-hover` | `apps/panel/src/app.css` |
| `.btn-secondary` | Borde `--line-strong`, fondo `--surface`, texto `--ink`; hover borde `--edge` y fondo `--hover` | `apps/panel/src/app.css` |
| `.btn-danger` | Borde `--bad` al 40 %, texto `--bad`; hover fondo `--bad-soft` | `apps/panel/src/app.css` |
| `.btn-urgent` | Fondo `--bad`, texto `--on-bad`; acción urgente o destructiva ya decidida; hover `opacity: 0.9` | `apps/panel/src/app.css` |
| `.btn-text` | Sin borde, texto `--ink-2`, `padding: 6px 12px`; hover fondo `--hover` y texto `--ink`; acción discreta de una fila | `apps/panel/src/app.css` |
| `.btn-sm` | `min-height: 30px`, `padding: 4px 11px`, `--text-note` | `apps/panel/src/app.css` |
| `.icon-button` | Botón cuadrado 36×36 px, radio `--radius-field`, borde `--line-strong`, fondo `--surface`, texto `--ink-2` | `apps/panel/src/app.css` |
| `.link` | Peso 600, color `--ink`, subrayado `--line-strong` de 1 px con `text-underline-offset: 3px`; hover subrayado del color del texto | `apps/panel/src/app.css` |
| `.chip` | Filtro píldora `min-height: 30px`, borde `--line-strong`, fondo `--surface`, texto `--ink-2`; elegido (`aria-pressed='true'` o radio marcado): fondo y borde `--primary`, texto `--on-primary`, peso 600 | `apps/panel/src/app.css` |
| `.seg`, `.seg-sm` | Pista `--sunken` en píldora (`padding: 3px`) con botones `min-height: 30px` (`26px` en `.seg-sm`); el elegido (`aria-pressed` o `aria-checked`) sube a `--surface`, peso 600 (en oscuro fondo `--line-strong`) | `apps/panel/src/app.css` |
| `.pop` | Capa flotante: borde `--line`, fondo `--surface`, sombra `--shadow-pop` | `apps/panel/src/app.css` |
| `.scrim` | Telón tras un diálogo (ver Sombras) | `apps/panel/src/app.css` |
| `.section-title` | `flex`, `var(--font-display)`, `--text-section`, peso 600 | `apps/panel/src/app.css` |
| `.section-label` | Etiqueta pequeña sobre un grupo de datos (ver Tipografía) | `apps/panel/src/app.css` |
| `.figure` | Cifras de Barlow con ancho fijo (ver Tipografía) | `apps/panel/src/app.css` |
| `.ledger` | Tabla: cabecera `--surface-2` con líneas `--line`, filas con línea fina, hover `--surface-2`, `.num` alineado a la derecha; el pie (`tfoot`) lleva fondo `--surface-2` y peso 600 | `apps/panel/src/app.css` |
| `.ledger-stack` | Bajo 820 px (solo en pantalla) la fila pasa a tarjeta: celda `data-primary` arriba y las demás «título: valor» (`data-th`) | `apps/panel/src/app.css` |
| `.strip` | Franja de cifras: grilla de `--strip-columns` (5 por defecto), borde `--line`, fondo `--surface`, radio `--radius-card`, sombra `--shadow-card`; las `.card` internas pierden radio y quedan separadas por líneas | `apps/panel/src/app.css` |
| `.card` | Radio `--radius-card`, borde `1px solid var(--line)`, fondo `--surface`, sombra `--shadow-card` | `apps/panel/src/app.css` |
| `.pill` | Radio `--radius-pill`, `min-height: 22px`, `padding: 0 9px`, `--text-note`, peso 600, con un punto de 6 px del color del texto | `apps/panel/src/app.css` |
| `.pill-ok` | Fondo `--ok-soft`, texto `--ok` | `apps/panel/src/app.css` |
| `.pill-warning` | Fondo `--warn-soft`, texto `--warn` | `apps/panel/src/app.css` |
| `.pill-error` | Fondo `--bad-soft`, texto `--bad` | `apps/panel/src/app.css` |
| `.pill-neutral` | Fondo `--sunken`, texto `--ink-2` | `apps/panel/src/app.css` |
| `.pill-today` | Fondo `--bad`, texto `--on-bad` («Hoy», el color de alerta sobre una fecha) | `apps/panel/src/app.css` |
| `.sandbox` | Indicador «Modo de prueba»: píldora `min-height: 30px`, fondo `--warn-soft`, texto `--warn`, `--text-detail` | `apps/panel/src/app.css` |
| `.skip-link` | «Saltar al contenido»: píldora `--primary` que aparece solo con foco de teclado | `apps/panel/src/app.css` |
| `.appear` / `.breathe` | Animaciones de entrada (0,35 s) y de carga (1,4 s); se anulan con `prefers-reduced-motion: reduce` (que también quita las transiciones) | `apps/panel/src/app.css` |

## Componentes — React (`apps/panel/src/shared/ui/`)

| Componente | Estructura y reglas de uso | Fuente |
| --- | --- | --- |
| `Card` | `<section class="card">`. Con `title`: cabecera `min-h-14 px-4.5 py-3.5` con `h2` en `text-body font-semibold`, `description` (`text-detail text-ink-3`) y `action` a la derecha; queda con `overflow-hidden`. Sin título exige `label` (nombre accesible). `flush` quita el relleno del cuerpo (tablas, listas con divisores) | `apps/panel/src/shared/ui/Card.tsx` |
| `Metric` | Dentro de `<dl>`: `.card` con `<dt>` (`text-detail text-ink-2`) y la cifra (`.figure text-section sm:text-figure-lg`); `$` en `text-lead text-ink-3`. `tone`: `neutral`, `accent` (`text-primary`), `warning` (`text-warn`), `ok` (`text-ok`). `delta` con `direction`: ícono de tendencia y `text-ok` si sube o `text-bad` si baja, dicho también con palabras para el lector; `sub` aclara el alcance (`text-note text-ink-3`); `trend` dibuja un `Sparkline` (oculto bajo `sm`). `primary`: `hero border-hero-line bg-hero text-on-hero` | `apps/panel/src/shared/ui/Metric.tsx` |
| `MetricsStrip` | `<dl class="strip">` con `--strip-columns` (5 por defecto; 3 bajo 1180 px si hay más de 3 cifras; 2 bajo 640 px) | `apps/panel/src/shared/ui/MetricsStrip.tsx` |
| `Sparkline` | Línea de tendencia mínima: lienzo `200×28`, curva suave de trazo `1.5` en `currentColor` con su área al `0.1` de opacidad; decorativa (`aria-hidden`); con menos de dos puntos no dibuja nada | `apps/panel/src/shared/ui/Sparkline.tsx` |
| `Meter` | Barra de avance `role="meter"` con `aria-label`: pista `rounded-pill bg-sunken` de `h-1.5` (`h-2` con `size="lg"`) y barra `bg-ink`; al llegar al tope (cupo lleno) `bg-accent` | `apps/panel/src/shared/ui/Meter.tsx` |
| `Stars` | Calificación de 0 a 5 como una sola imagen con texto («4,8 de 5 estrellas»): estrellas `text-star` llenas (`fill-current`) y el resto `fill-line-strong` | `apps/panel/src/shared/ui/Stars.tsx` |
| `Topography` | Curvas de nivel concéntricas (SVG decorativo, `aria-hidden`, determinista por `seed`) para las superficies `hero`: anillos `stroke-hero-line` y los resaltados `stroke-accent-bright/55` | `apps/panel/src/shared/ui/Topography.tsx` |
| `DataTable` | `.ledger-stack` > `table.ledger` con `<caption class="sr-only">`, `th scope="col"`, columnas `num` (derecha) y `primary` (encabeza la tarjeta en móvil); `empty`, `footer` y `detail` (fila desplegable) opcionales; roles ARIA explícitos para conservar la semántica al ser `display: block` | `apps/panel/src/shared/ui/DataTable.tsx` |
| `StatusPill` | `<span class="pill pill-{tone}">`; el estado (valores de Supabase, p. ej. `pendiente_pago`) se traduce a texto y a tono `ok`, `warning`, `error` o `neutral`; un estado desconocido se muestra tal cual en `neutral` | `apps/panel/src/shared/ui/StatusPill.tsx` |
| `Chips` | `role="group"` con `aria-label` sobre una pista `.seg` (`.seg-sm` con `size="sm"`) y un `button` por opción con `aria-pressed`; `count` opcional en `text-note font-semibold text-ink-3 tabular-nums` | `apps/panel/src/shared/ui/Chips.tsx` |
| `SegmentedControl` | `role="radiogroup"` sobre una pista `.seg`; cada `button[role=radio]` con `aria-checked` e ícono opcional. Solo el elegido entra con Tab; las flechas mueven la elección y el foco | `apps/panel/src/shared/ui/SegmentedControl.tsx` |
| `Select` | Dropdown propio: `button.field` con `aria-haspopup="listbox"`, `aria-expanded`, chevron que rota 180° al abrir. La lista flota en `<body>`: `pop appear fixed z-[85] max-h-60 rounded-block p-1`; opción `rounded-soft px-2.5 py-2 text-body` (hover `bg-hover`), elegida `bg-sunken font-semibold text-ink` con check `text-accent` | `apps/panel/src/shared/ui/Select.tsx` |
| `Field` | `<div>` con `label.field-label` ligada al control por `htmlFor`; `control(attrs)` recibe `id`, `aria-describedby`, `aria-invalid`; `help` en `text-detail text-ink-3` y `error` en `ErrorAlert text-detail` | `apps/panel/src/shared/ui/Field.tsx` |
| `Empty` | Centrado, `px-6 py-10 sm:px-10 sm:py-14`; ícono `size-11 rounded-block bg-sunken text-ink-2`, `h3.text-lead`, mensaje `text-detail text-ink-2` (máx. `max-w-sm`) y acción opcional | `apps/panel/src/shared/ui/Empty.tsx` |
| `PageHeader` | `<header>` flex: enlace «volver» (`text-detail font-medium text-ink-2`), sobretítulo `eyebrow` (`text-detail text-ink-3`), `h1.text-page` con `beside` (píldora), contexto `text-body text-ink-2` (`max-w-[68ch]`) y `action` a la derecha (debajo en el celular) | `apps/panel/src/shared/ui/PageHeader.tsx` |
| `Notice` | Franja `rounded-block border px-3.5 py-3 text-detail` con ícono de 16 px y acción opcional. Tonos (`tones.ts`): `info` `bg-surface-2 text-ink-2 border-line`; `warning` `bg-warn-soft text-warn border-transparent`; `error` `bg-bad-soft text-bad border-transparent`. El `warning` es el aviso por defecto | `apps/panel/src/shared/ui/Notice.tsx`, `apps/panel/src/shared/ui/tones.ts` |
| `Avatar` | Iniciales (máx. 2) sobre un color; `round` las pone en círculo, si no `rounded-block`; tamaño 34 px por defecto, letra al 36 %. `tone`: `ink` (`bg-primary text-on-primary`, por defecto), `neutral`, `green`, `blue`, `amber`, `rose` (pares `tint-*`) o `auto` (un tinte fijo por nombre) | `apps/panel/src/shared/ui/Avatar.tsx` |
| `Dialog` | Telón `.scrim` `fixed inset-0 z-[80]`; panel `.pop` `rounded-sheet` (en el celular sube desde abajo con `rounded-t-sheet`), ancho `max-w-lg` (`max-w-3xl` si es `wide`); cabecera `px-5 py-3.5` con `border-b border-line` y título `text-section`; contenido `px-5 py-4`; pie `border-t border-line px-5 py-3` con acciones a la derecha | `apps/panel/src/shared/ui/Dialog.tsx` |
| `Toast` | Aviso breve: `fixed bottom-6 z-50 rounded-full bg-ink px-5 py-2.5 text-detail font-semibold text-canvas`, `role="status"` | `apps/panel/src/shared/ui/Toast.tsx` |
| `Page` | Contenedor de pantalla: `appear px-3.5 pt-4 pb-6 sm:px-7 sm:pt-5.5 sm:pb-10`; ancho máximo 1920 px o el `width` que pase (formularios y lectura) | `apps/panel/src/shared/ui/Page.tsx` |
| `Skeleton` | `breathe bg-sunken`; por defecto `h-24 rounded-card` | `apps/panel/src/shared/ui/Skeleton.tsx` |
| `Pager` | Paginador al pie de una tabla: `<nav aria-label="Páginas">` con `border-t border-line px-4.5 py-2.5 text-note text-ink-3`, el tramo («1–12 de 52», `aria-live="polite"`) y los botones «Página anterior» y «Página siguiente» (`.icon-button size-8`, deshabilitados con `opacity-40`). Con una sola página no se dibuja, salvo con `detailed`, que siempre dice el tramo y entre los botones «Página 1 de 4» | `apps/panel/src/shared/ui/Pager.tsx` |

## Componentes — riel lateral y marco (`apps/panel/src/shared/ui/rail/`)

| Pieza | Estructura y reglas de uso | Fuente |
| --- | --- | --- |
| `PanelFrame` | Marco del panel (agencia y administrador): grilla `lg:grid-cols-[248px_minmax(0,1fr)]` con el riel extendido o `[72px_…]` contraído, con transición de 200 ms. En la columna de contenido: barra superior del celular, franja con el `.sandbox` «Modo de prueba» y «Actualizar datos», aviso opcional, `<main id="main-content">` y barra inferior del celular. Lleva el enlace «Saltar al contenido» | `apps/panel/src/shared/ui/rail/PanelFrame.tsx` |
| `Rail` | `border-r border-line bg-surface`; desde `lg` es fijo (`sticky top-0 h-screen z-30`) de 72 px con íconos y globo, o de 248 px con etiquetas y grupos. Bajo `lg` es un menú deslizable por la izquierda (`fixed w-[284px] z-[75]`, sombra `--shadow-pop`, siempre extendido) con telón. Marca: bloque de 40 px `rounded-block bg-primary text-on-primary` y, extendido, «Diverso» en `font-display text-lead` con el subtítulo `text-detail text-ink-3`. Etiqueta de grupo `text-note font-semibold text-ink-3` (contraído: una línea `bg-line`). El asa del borde (`size-6 rounded-full border-line-strong bg-surface`) extiende o contrae y se recuerda | `apps/panel/src/shared/ui/rail/Rail.tsx` |
| `RailItem` | Renglón de `h-10 rounded-block px-[15px] text-detail font-medium`; inactivo `text-ink-2` con hover `bg-hover text-ink`; activo (`aria-current="page"`) `bg-primary text-on-primary`. Contraído muestra el ícono y un globo `bg-ink text-canvas rounded-soft` con el nombre; los pendientes son un punto `bg-accent-bright` sobre el ícono o, extendido, una insignia `rounded-pill text-note font-semibold` | `apps/panel/src/shared/ui/rail/RailItem.tsx` |
| `RailFooter` | Pie del riel: «Términos y privacidad», el tema, «Cerrar sesión» y la cuenta (avatar de 36 px, nombre `text-detail font-semibold`, estado `text-note text-ink-3`) sobre una línea `border-line` | `apps/panel/src/shared/ui/rail/RailFooter.tsx` |
| `ThemeControl` | Contraído: un botón que alterna claro y oscuro. Extendido: «Tema» con Sistema / Claro / Oscuro en un `radiogroup` (`rounded-pill bg-sunken p-[3px]`, opciones `h-8 w-9`, la elegida `bg-surface text-ink`); solo la elegida entra con Tab | `apps/panel/src/shared/ui/rail/ThemeControl.tsx` |
| `MobileBar`, `TabBar` | Solo bajo `lg`. Barra superior `sticky h-14 border-b border-line bg-canvas/90` con menú, marca de 32 px `rounded-soft bg-primary`, sección actual en `font-display text-lead` y cuenta. Barra inferior `fixed border-t border-line bg-surface` con los accesos del día a día (ícono en píldora `h-[26px] w-11`, activo `bg-primary text-on-primary`, etiqueta `text-note font-semibold`) y «Más», que abre el riel | `apps/panel/src/shared/ui/rail/MobileBars.tsx` |

## Recuento de tokens

| Grupo | Cantidad |
| --- | --- |
| Colores (tema claro) | 53 |
| Colores (tema oscuro) | 53 (mismos nombres) |
| Alias de color de Tailwind (`@theme inline`) | 51 |
| Variables auxiliares (`--focus-ring`, `--strip-columns`) | 2 |
| Tipografía (2 familias + 7 tamaños + 7 interlineados) | 16 |
| Espaciado (tokens declarados) | 1 (`--breakpoint-wide`; más 15 valores en píxeles observados) |
| Radios | 6 |
| Sombras (tokens declarados, cada uno con valor claro y oscuro) | 2 |
| Componentes React documentados (`shared/ui`) | 22 |
| Piezas del riel y del marco (`PanelFrame`, `Rail`, `RailItem`, `RailFooter`, `ThemeControl`, `MobileBar`, `TabBar`) | 7 |
| Clases de componente compartidas | 33 |

## No capturado

- Valores de las utilidades de sombra de Tailwind (`shadow-sm` en `ThemeControl`, `shadow-lg` en `Toast`): los resuelve Tailwind y no figuran en las fuentes.
- Escala de espaciado por defecto de Tailwind v4 (no redeclarada en `app.css`); solo se documentan los valores presentes en las fuentes.
- Componentes de `shared/ui/` fuera del alcance pedido: `ConfirmDialog`, `TimeField`, `Logo`, `Icon`, `Spinner`, `ErrorAlert`, `PageSkeleton`, `RefreshDataButton`.
- La web font Barlow no se incrusta en `system.html` (sin fuentes remotas ni imágenes): se usa el respaldo de `--font-display`.
