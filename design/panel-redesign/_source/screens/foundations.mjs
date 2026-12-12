// Fundamentos del rediseño: tablero de documentación del sistema visual (sin riel).
// Los valores de color se leen de base.css al generar, así que el tablero nunca se desvía de los tokens reales.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  avatar, badge, brandMark, doc, icon, meter, moneyBig, seats, sprite, topo,
} from '../kit.mjs';

const baseCss = readFileSync(fileURLToPath(new URL('../base.css', import.meta.url)), 'utf8');

/** Lee los tokens `--nombre: valor;` de un bloque de base.css (`:root` o `[data-theme="dark"]`). */
const readTokens = (selector) => {
  const start = baseCss.indexOf(`${selector} {`);
  const end = baseCss.indexOf('\n}', start);
  if (start < 0 || end < 0) throw new Error(`base.css: no encontré el bloque ${selector}`);
  const tokens = {};
  for (const [, name, value] of baseCss.slice(start, end).matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens[name] = value.trim();
  return tokens;
};
const LIGHT = readTokens(':root');
const DARK = readTokens('[data-theme="dark"]');

const SWATCHES = [
  { token: 'canvas', label: 'Lienzo' },
  { token: 'surface', label: 'Superficie' },
  { token: 'sunken', label: 'Hundido' },
  { token: 'line', label: 'Borde' },
  { token: 'ink', label: 'Texto' },
  { token: 'ink-2', label: 'Texto 2' },
  { token: 'ink-3', label: 'Texto 3' },
  { token: 'primary', label: 'Principal' },
  { token: 'accent', label: 'Acento' },
  { token: 'ok', label: 'Correcto' },
  { token: 'warn', label: 'Atención' },
  { token: 'bad', label: 'Error' },
  { token: 'info', label: 'Información' },
  { token: 'hero', label: 'Destacado' },
];

const css = `
.fd { width: 100%; max-width: 1440px; margin: 0 auto; padding: 24px 32px 24px; display: flex; flex-direction: column; gap: 16px; }
.fd .hero { padding: 16px 26px; flex-direction: row; align-items: flex-end; justify-content: space-between; gap: 24px; min-height: 92px; }
.fd .hero .topo { opacity: 0.9; }
.hero-brand { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--on-hero-2); font-weight: 500; }
.hero-brand .brand-mark { width: 28px; height: 28px; }
.hero-title { font-family: var(--font-display); font-size: 36px; line-height: 1.1; font-weight: 600; letter-spacing: -0.02em; color: var(--on-hero); margin-top: 6px; }
.hero-facts { display: flex; gap: 28px; }
.hero-facts div { display: flex; flex-direction: column; gap: 2px; }
.hero-facts b { font-family: var(--font-display); font-size: 22px; font-weight: 500; font-variant-numeric: tabular-nums; }
.hero-facts span { font-size: 12.5px; color: var(--on-hero-2); }

.principles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
.principle { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; padding: 12px 16px; }
.principle .tile { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--sunken); color: var(--ink); grid-row: span 2; }
.principle h3 { font-size: 14.5px; font-weight: 600; align-self: center; }
.principle p { font-size: 13px; color: var(--ink-2); }

/* Color: el contenedor con data-theme="dark" recibe los tokens oscuros de base.css */
.tones { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.tone { border-radius: var(--r-lg); background: var(--canvas); color: var(--ink); border: 1px solid var(--line-strong); padding: 14px 18px 16px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.tone-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.tone-head h2 { font-size: 14.5px; font-weight: 600; display: flex; align-items: center; gap: 8px; }
.tone-head p { font-size: 12.5px; color: var(--ink-3); }
.swatches { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; }
.swatch { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.swatch-chip { display: block; height: 32px; border-radius: 10px; border: 1px solid var(--line-strong); margin-bottom: 5px; }
.swatch b { font-size: 12.5px; font-weight: 600; line-height: 1.25; }
.swatch .hex { font-family: var(--font-mono); font-size: 12px; color: var(--ink-2); }
.swatch .token { font-family: var(--font-mono); font-size: 11px; color: var(--ink-3); }
.tone-demo { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md); }
.tone-demo .row { flex-wrap: wrap; gap: 8px 10px; }
.tone-demo .meter-box { width: 84px; }
.hero-chip { display: inline-flex; align-items: center; min-height: 26px; padding: 0 11px; border-radius: 999px; background: var(--hero); color: var(--on-hero); font-size: 12px; font-weight: 600; }

/* Tipografía */
.specimens { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.specimen { display: flex; flex-direction: column; gap: 4px; padding-top: 2px; min-width: 0; }
.spec-label { font-size: 12px; font-weight: 600; color: var(--ink-3); }
.spec-big { font-size: 34px; line-height: 1.15; font-weight: 500; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.spec-chars { font-size: 13px; color: var(--ink-2); line-height: 1.5; overflow-wrap: anywhere; }
.spec-use { font-size: 12.5px; color: var(--ink-3); }
.scale { border-top: 1px solid var(--line); margin-top: 12px; }
.scale-row { display: grid; grid-template-columns: 52px minmax(0, 1fr) minmax(0, 1.15fr); gap: 14px; align-items: center; min-height: 33px; border-bottom: 1px solid var(--line); }
.scale-row .size { font-family: var(--font-mono); font-size: 12px; color: var(--ink-3); }
.scale-row .use { font-size: 12.5px; color: var(--ink-2); }
.scale-row .use code { font-family: var(--font-mono); font-size: 11.5px; color: var(--ink-3); }
.type-note { margin-top: 12px; }

/* Componentes */
.comps { display: grid; grid-template-columns: 1.05fr 1.15fr 1fr; grid-template-areas: "a b c" "a d d"; gap: 18px 36px; padding: 0 18px 18px; }
.comps > div, .comps > section { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.comps .area-a { grid-area: a; }
.comps .area-b { grid-area: b; }
.comps .area-c { grid-area: c; }
.comps .area-d { grid-area: d; }
.comp-title { font-size: 12px; font-weight: 600; color: var(--ink-3); margin-bottom: 8px; }
.comp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.comp-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.fd .tabs { padding: 0; }
.fd .tabs button { padding-top: 6px; }
.comps .table-wrap { border: 1px solid var(--line); border-radius: var(--r-md); }
.comps .table td { white-space: nowrap; }
.comps .table th:first-child, .comps .table td:first-child { padding-left: 12px; }
.comps .table th:last-child, .comps .table td:last-child { padding-right: 12px; }
.comps .table thead th { border-top: 0; }

/* Navegación: muestras estáticas del riel (recrea las reglas de html.rail-open con un ámbito propio) */
.nav-card { display: flex; flex-direction: column; }
.rail-stage { flex: 1; display: flex; align-items: stretch; gap: 52px; padding: 0 16px 14px; }
.rail-fig { display: flex; flex-direction: column; gap: 10px; margin: 0; }
.rail-fig.is-closed { width: 100px; }
.rail-fig figcaption { font-size: 13px; font-weight: 600; white-space: nowrap; }
.rail-sample { flex: 1; display: flex; }
.rail-sample .rail { position: relative; top: auto; z-index: auto; flex: 1; min-height: 560px; height: auto; width: var(--rail-w); border: 1px solid var(--line); border-radius: var(--r-lg); }
.nav-notes { display: flex; flex-direction: column; gap: 8px; padding: 14px 18px 18px; border-top: 1px solid var(--line); font-size: 12.5px; color: var(--ink-2); }
.nav-notes li { display: flex; gap: 8px; align-items: flex-start; }
.nav-notes svg { margin-top: 2px; color: var(--ink-3); }
.nav-notes b { color: var(--ink); font-weight: 600; }
.rail-sample .rail-item.show-tip::after { opacity: 1; }
.rail-sample.is-open .rail { width: var(--rail-w-open); }
.rail-sample.is-open .brand-text,
.rail-sample.is-open .rail-label,
.rail-sample.is-open .acc-text { display: block; }
.rail-sample.is-open .rail-item .rail-text { display: block; }
.rail-sample.is-open .rail-item .pill { display: inline-flex; }
.rail-sample.is-open .rail-sep,
.rail-sample.is-open .only-collapsed { display: none; }
.rail-sample.is-open .theme-row { display: flex; }
.rail-sample.is-open .account .acc-out { display: grid; }
.rail-sample.is-open .account { justify-content: flex-start; padding-left: 6px; padding-right: 6px; }
.rail-sample.is-open .rail-item[data-tip]::after { display: none; }
.rail-sample.is-open .rail-handle svg { transform: rotate(180deg); }
`;

/* ---------- Encabezado ---------- */
const header = () => `<header class="hero" aria-labelledby="fd-title">
${topo({ width: 1376, height: 92, seed: 5, peaks: [{ x: 1180, y: 40, r0: 16, rings: 9, step: 22, highlight: [3, 6] }, { x: 90, y: 120, r0: 26, rings: 5, step: 24 }] })}
<div>
<p class="hero-brand">${brandMark()}Diverso · Panel de agencias</p>
<h1 class="hero-title" id="fd-title">Fundamentos del rediseño</h1>
</div>
<div class="hero-facts" aria-label="Resumen del sistema">
<div><b>2</b><span>modos: claro y oscuro</span></div>
<div><b>1</b><span>acento verde</span></div>
<div><b>72 → 248</b><span>px del riel</span></div>
</div>
</header>`;

/* ---------- Principios ---------- */
const PRINCIPLES = [
  { icon: 'moon', title: 'Blanco y negro, un acento', text: 'El verde solo marca estados, cupos llenos e interruptores.' },
  { icon: 'grid', title: 'Compacto, no apretado', text: 'Filas de 44–52 px y controles de 30–40 px.' },
  { icon: 'chart', title: 'Cifras en DIN', text: 'Números tabulares, alineados a la derecha en las tablas.' },
  { icon: 'check-circle', title: 'El estado siempre con texto', text: 'Cada estado lleva su etiqueta además del color.' },
];

const principles = () => `<section class="principles" aria-label="Principios">
<h2 class="sr-only">Principios</h2>${PRINCIPLES.map((principle) => `<article class="card principle"><span class="tile">${icon(principle.icon)}</span><h3>${principle.title}</h3><p>${principle.text}</p></article>`).join('')}
</section>`;

/* ---------- Color ---------- */
const tonePanel = ({ id, mode, tokens, dark }) => `<section class="tone"${dark ? ' data-theme="dark"' : ''} aria-labelledby="tone-${id}">
<header class="tone-head"><h2 id="tone-${id}">${icon(dark ? 'moon' : 'sun')}Color · ${mode}</h2><p>${dark ? 'Casi negro, verde atenuado' : 'Blanco cálido, verde profundo'}</p></header>
<ul class="swatches">
${SWATCHES.map(({ token, label }) => {
    if (!tokens[token]) throw new Error(`base.css: falta el token --${token}`);
    return `<li class="swatch"><span class="swatch-chip" style="background:var(--${token})"></span><b>${label}</b><span class="hex">${tokens[token]}</span><span class="token">--${token}</span></li>`;
  }).join('')}
</ul>
<div class="tone-demo" aria-label="Los tokens en uso, modo ${mode}">
<div class="row"><button class="btn btn-primary btn-sm" type="button">${icon('plus')}Nuevo plan</button><button class="btn btn-secondary btn-sm" type="button">Cancelar</button>
<span class="switch-row"><button class="switch" type="button" role="switch" aria-checked="true" aria-labelledby="sw-${id}"></button><span id="sw-${id}">Publicado</span></span>
<div class="meter-box">${meter(12, 12)}</div><span class="hero-chip">Próximo pago</span></div>
<div class="row">${badge('ok', 'Pagada')}${badge('warn', 'Pendiente de pago')}${badge('bad', 'Cancelada')}${badge('info', 'Por verificar')}</div>
</div>
</section>`;

const colors = () => `<section class="tones" aria-label="Color">
${tonePanel({ id: 'light', mode: 'claro', tokens: LIGHT, dark: false })}
${tonePanel({ id: 'dark', mode: 'oscuro', tokens: DARK, dark: true })}
</section>`;

/* ---------- Tipografía ---------- */
const SCALE = [
  { size: 28, sample: '<span class="page-title">Resumen</span>', use: 'Título de página · <code>.page-title</code>' },
  { size: 27, sample: `<span class="kpi-value">${moneyBig(9504000)}</span>`, use: 'Cifras clave · <code>.kpi-value</code>' },
  { size: 15, sample: '<span class="strong" style="font-size:15px">Ventas pagadas</span>', use: 'Títulos de tarjeta (14,5 px) y signo de cifras' },
  { size: 14, sample: '<span style="font-size:14px">Cupos por fecha en tiempo real</span>', use: 'Texto base y campos de formulario' },
  { size: 13, sample: '<span style="font-size:13px;font-weight:600">Fechas y cupos</span>', use: 'Botones, tablas y etiquetas de campo (13–13,5 px)' },
  { size: 12, sample: '<span style="font-size:12px;color:var(--ink-3)">De 4 a 8 dígitos.</span>', use: 'Ayudas, encabezados de tabla y etiquetas de estado' },
];

const typography = () => `<article class="card" aria-labelledby="type-title">
<header class="card-head"><h2 class="card-title" id="type-title">Tipografía</h2><span class="card-sub">Fuentes del sistema, sin descargas externas</span></header>
<div class="card-body">
<div class="specimens">
<div class="specimen"><p class="spec-label">Display · Bahnschrift / DIN Alternate</p><p class="display spec-big">$ 165.000</p><p class="display spec-chars">ABCDEFGHIJKLMNÑOPQRSTUVWXYZ abcdefghijklmnñopqrstuvwxyz 0123456789</p><p class="spec-use">Títulos, cifras y fechas</p></div>
<div class="specimen"><p class="spec-label">Texto · Segoe UI Variable / SF Pro</p><p class="spec-big" style="font-weight:600">Guatapé</p><p class="spec-chars">ABCDEFGHIJKLMNÑOPQRSTUVWXYZ abcdefghijklmnñopqrstuvwxyz 0123456789</p><p class="spec-use">Etiquetas, párrafos, tablas y formularios</p></div>
<div class="specimen"><p class="spec-label">Código · Cascadia Mono / SF Mono</p><p class="spec-big mono" style="font-size:30px;letter-spacing:0.02em">DV-7Q4K2</p><p class="spec-chars mono">ABCDEFGHIJKLMNÑOPQRSTUVWXYZ 0123456789</p><p class="spec-use">Códigos de reserva</p></div>
</div>
<div class="scale" role="list" aria-label="Escala tipográfica">
${SCALE.map(({ size, sample, use }) => `<div class="scale-row" role="listitem"><span class="size">${size} px</span><span>${sample}</span><span class="use">${use}</span></div>`).join('')}
</div>
<p class="notice type-note">${icon('info')}<span>En la app se autoaloja una fuente web equivalente de la familia DIN para que se vea igual en todos los equipos.</span></p>
</div>
</article>`;

/* ---------- Componentes ---------- */
const components = () => `<article class="card" aria-labelledby="comps-title">
<header class="card-head"><h2 class="card-title" id="comps-title">Componentes</h2><span class="card-sub">Hechos con las clases reales de las pantallas</span></header>
<div class="comps">
<div class="area-a">
<section aria-labelledby="c-buttons"><h3 class="comp-title" id="c-buttons">Botones</h3>
<div class="comp-row">
<button class="btn btn-primary" type="button">${icon('plus')}Nuevo plan</button>
<button class="btn btn-secondary" type="button">Cancelar</button>
<button class="btn btn-ghost" type="button">Ver detalle</button>
<button class="btn btn-danger" type="button">Cancelar salida</button>
<button class="btn btn-secondary btn-sm" type="button">Fechas y cupos</button>
</div></section>
<section aria-labelledby="c-fields"><h3 class="comp-title" id="c-fields">Campos</h3>
<div class="comp-pair">
<div class="field"><label class="label" for="fd-rnt">Número de RNT<span class="req" aria-hidden="true">*</span></label><input class="input" id="fd-rnt" value="85421" aria-describedby="fd-rnt-help"><p class="help" id="fd-rnt-help">De 4 a 8 dígitos.</p></div>
<div class="field"><label class="label" for="fd-rnt-err">Número de RNT<span class="req" aria-hidden="true">*</span></label><input class="input invalid" id="fd-rnt-err" value="85" aria-invalid="true" aria-describedby="fd-rnt-error"><p class="err" id="fd-rnt-error">${icon('alert', 'xs')}De 4 a 8 dígitos.</p></div>
</div></section>
<section aria-labelledby="c-notices"><h3 class="comp-title" id="c-notices">Aviso</h3>
<p class="notice warn">${icon('flask', 'sm')}<span>Modo de prueba: los pagos no mueven dinero real.</span></p></section>
</div>
<div class="area-b">
<section aria-labelledby="c-seg"><h3 class="comp-title" id="c-seg">Segmentado</h3>
<div class="seg sm" role="group" aria-label="Qué planes ver"><button type="button" aria-pressed="true">Todos <span class="n">5</span></button><button type="button" aria-pressed="false">Publicados <span class="n">4</span></button><button type="button" aria-pressed="false">Sin publicar <span class="n">1</span></button></div></section>
<section aria-labelledby="c-tabs"><h3 class="comp-title" id="c-tabs">Pestañas</h3>
<div class="tabs" role="tablist" aria-label="Secciones del plan"><button type="button" role="tab" aria-selected="true">Resumen</button><button type="button" role="tab" aria-selected="false">Reservas</button><button type="button" role="tab" aria-selected="false">Reseñas</button></div></section>
<section aria-labelledby="c-switch"><h3 class="comp-title" id="c-switch">Interruptor</h3>
<div class="comp-row"><span class="switch-row"><button class="switch" type="button" role="switch" aria-checked="true" aria-labelledby="fd-sw-on"></button><span id="fd-sw-on">Publicado</span></span>
<span class="switch-row"><button class="switch" type="button" role="switch" aria-checked="false" aria-labelledby="fd-sw-off"></button><span id="fd-sw-off">Sin publicar</span></span></div></section>
</div>
<div class="area-c">
<section aria-labelledby="c-seats"><h3 class="comp-title" id="c-seats">Cupos</h3>
<div class="stack" style="gap:10px">${seats(9, 12)}${seats(12, 12)}</div></section>
<section aria-labelledby="c-badges"><h3 class="comp-title" id="c-badges">Etiquetas de estado</h3>
<div class="comp-row">${badge('ok', 'Pagada')}${badge('warn', 'Pendiente de pago')}${badge('bad', 'Cancelada')}${badge('info', 'Por verificar')}${badge('ok icon', `${icon('shield-check')}Verificada RNT`)}</div></section>
</div>
<section class="area-d" aria-labelledby="c-row"><h3 class="comp-title" id="c-row" style="margin-bottom:0">Fila de tabla</h3>
<div class="table-wrap"><table class="table compact">
<thead><tr><th scope="col">Código</th><th scope="col">Plan</th><th scope="col" class="r">Monto</th><th scope="col">Estado</th></tr></thead>
<tbody>
<tr><td class="mono">DV-7Q4K2</td><td>Guatapé y Piedra del Peñol</td><td class="r">$ 165.000</td><td>${badge('ok', 'Pagada')}</td></tr>
</tbody></table></div></section>
</div>
</article>`;

/* ---------- Navegación: muestras estáticas del riel ---------- */
const sampleItem = ({ iconName, label, current = false, tip = false, count = 0 }) => `<div class="rail-item${tip ? ' show-tip' : ''}" data-tip="${label}"${current ? ' aria-current="page"' : ''}>${icon(iconName)}<span class="rail-text">${label}</span>${
  count ? `<span class="badge plain pill">${count}</span><span class="dot-badge only-collapsed"></span>` : ''
}</div>`;

const railSample = ({ open }) => `<div class="rail-sample${open ? ' is-open' : ''}" aria-hidden="true"><div class="rail">
<span class="rail-handle">${icon('chevron-right', 'xs')}</span>
<div class="brand">${brandMark()}<span class="brand-text"><b>Diverso</b><small>Panel de agencias</small></span></div>
<div class="rail-nav">
<div class="rail-group">
${sampleItem({ iconName: 'grid', label: 'Resumen' })}
${sampleItem({ iconName: 'map', label: 'Planes', current: true })}
${sampleItem({ iconName: 'ticket', label: 'Ventas', tip: !open })}
${sampleItem({ iconName: 'chart', label: 'Estadísticas' })}
${sampleItem({ iconName: 'star', label: 'Reseñas', count: 2 })}
</div>
<div class="rail-group"><p class="rail-label">Pagos</p><span class="rail-sep"></span>
${sampleItem({ iconName: 'wallet', label: 'Liquidaciones' })}
${sampleItem({ iconName: 'bank', label: 'Cuenta para dispersiones' })}
</div>
<div class="rail-group"><p class="rail-label">Agencia</p><span class="rail-sep"></span>
${sampleItem({ iconName: 'store', label: 'Perfil de la agencia' })}
</div>
</div>
<div class="rail-bottom">
<div class="rail-item only-collapsed" data-tip="Cambiar a modo oscuro">${icon('sun')}</div>
<div class="theme-row"><span>Tema</span><div class="theme-seg">
<button type="button" disabled tabindex="-1">${icon('monitor', 'xs')}</button><button type="button" disabled tabindex="-1" aria-checked="true">${icon('sun', 'xs')}</button><button type="button" disabled tabindex="-1">${icon('moon', 'xs')}</button>
</div></div>
<div class="account">${avatar('EA', 'ink')}<span class="acc-text"><b>EcoAndes Viajes</b><small>${icon('shield-check', 'xs')}Verificada · Medellín</small></span><span class="icon-btn ghost sm acc-out">${icon('logout', 'sm')}</span></div>
</div>
</div></div>`;

const navigation = () => `<article class="card span-4 nav-card" aria-labelledby="nav-title">
<header class="card-head"><h2 class="card-title" id="nav-title">Navegación</h2><span class="card-sub">Menú lateral izquierdo</span></header>
<div class="rail-stage">
<figure class="rail-fig is-closed">${railSample({ open: false })}<figcaption>Cerrado · 72 px</figcaption></figure>
<figure class="rail-fig">${railSample({ open: true })}<figcaption>Abierto · 248 px</figcaption></figure>
</div>
<ul class="nav-notes">
<li>${icon('chevron-right', 'xs')}<span><b>Cerrado:</b> solo iconos; el nombre sale al pasar el cursor y un punto verde avisa de pendientes.</span></li>
<li>${icon('chevron-left', 'xs')}<span><b>Abierto:</b> nombres, grupos, tema y cuenta; el contenido se desplaza, no se tapa.</span></li>
<li>${icon('menu', 'xs')}<span><b>Celular:</b> barra inferior con accesos rápidos y menú deslizable.</span></li>
</ul>
</article>`;

const body = () => `${sprite}
<main class="fd" id="contenido">
${header()}
${principles()}
${colors()}
<div class="grid stretch">
<div class="span-8 stack">
${typography()}
${components()}
</div>
${navigation()}
</div>
</main>`;

export default {
  '01-fundamentos.html': () => doc({ title: 'Fundamentos del rediseño', css, body: body() }),
};
