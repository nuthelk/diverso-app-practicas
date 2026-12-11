// Kit compartido de los artboards del rediseño: iconos, riel lateral, estructura, ayudas de formato,
// datos de demostración y generadores de arte (curvas de nivel y portadas de planes).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const baseCss = readFileSync(join(here, 'base.css'), 'utf8');
const appJs = readFileSync(join(here, 'app.js'), 'utf8');

/* ---------- Iconos (trazo 1.75, estilo lineal) ---------- */
export const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  map: '<path d="M14.1 5.55a2 2 0 0 0 1.8 0l3.65-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.55 2.27a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0l-3.65 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9L8.1 3.45a2 2 0 0 1 1.8 0z"/><path d="M15 5.76v15M9 3.24v15"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  star: '<path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13l-5.62 2.97 1.07-6.27L2.9 9.4l6.3-.9z"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  bank: '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7"/><path d="M12 2 20 7H4z"/>',
  store: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M16 13H8M16 17H8M10 9H8"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.3-4.3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  pin: '<path d="M20 10c0 5-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 15 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>',
  'arrow-up-right': '<path d="M7 7h10v10M7 17 17 7"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7M19 12H5"/>',
  'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
  'trend-up': '<path d="M22 7 13.5 15.5l-5-5L2 17"/><path d="M16 7h6v6"/>',
  'trend-down': '<path d="M22 17 13.5 8.5l-5 5L2 7"/><path d="M16 17h6v-6"/>',
  flask: '<path d="M10 2v7.31M14 9.3V2M8.5 2h7"/><path d="M14 9.3a6.5 6.5 0 1 1-4 0"/><path d="M5.52 16h12.96"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  eye: '<path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c4.64 0 8.58 3.01 9.96 7.18a1 1 0 0 1 0 .64 10.75 10.75 0 0 1-1.44 2.49M14.08 14.16a3 3 0 0 1-4.24-4.24M17.48 17.5a10.75 10.75 0 0 1-15.42-5.15 1 1 0 0 1 0-.7 10.75 10.75 0 0 1 4.45-5.14M2 2l20 20"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
  pencil: '<path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  reply: '<path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/>',
  'check-circle': '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  copy: '<rect x="8" y="8" width="14" height="14" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M15 8h2M15 12h2M7 16h10"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
};

export const sprite = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${Object.entries(ICONS)
  .map(([name, paths]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${paths}</symbol>`)
  .join('')}</defs></svg>`;

export const icon = (name, size = '') => `<svg class="i ${size}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;

export const brandMark = (cls = 'brand-mark') => `<svg class="${cls}" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
<rect width="40" height="40" rx="12" fill="var(--primary)"/>
<path d="M13 11h6.5a9 9 0 0 1 0 18H13z" fill="none" stroke="var(--on-primary)" stroke-width="2.4" stroke-linejoin="round"/>
<path d="M15.6 24.6l3.1-4.5 2.3 2.8 1.7-2 2.1 3.7" fill="none" stroke="var(--accent-bright)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ---------- Formato (es-CO) ---------- */
const numberFormat = new Intl.NumberFormat('es-CO');
export const fmt = (value) => numberFormat.format(value);
export const money = (value) => `$ ${fmt(value)}`;
/** Valor de cifra grande: el signo de pesos más pequeño y apagado. */
export const moneyBig = (value) => `<span class="cur">$</span>${fmt(value)}`;

/* ---------- Componentes ---------- */
export const badge = (tone, text) => `<span class="badge ${tone}">${text}</span>`;

export const meter = (sold, capacity, { large = false } = {}) => {
  const percent = Math.round((sold / capacity) * 100);
  const full = sold >= capacity;
  return `<div class="meter${full ? ' full' : ''}${large ? ' lg' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${capacity}" aria-valuenow="${sold}" aria-label="${sold} de ${capacity} cupos vendidos"><i style="--v:${percent}%"></i></div>`;
};

/** Cupos: «9 de 12 cupos» + barra. */
export const seats = (sold, capacity) => `<div class="seats"><div class="row"><span><b>${sold}</b> de ${capacity} cupos</span>${sold >= capacity ? '<span class="strong" style="color:var(--accent)">Lleno</span>' : `<span>${capacity - sold} libres</span>`}</div>${meter(sold, capacity)}</div>`;

const STAR = '<path d="M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13l-5.62 2.97 1.07-6.27L2.9 9.4l6.3-.9z"/>';
export const stars = (value, max = 5) => `<span class="stars" role="img" aria-label="${String(value).replace('.', ',')} de ${max} estrellas">${Array.from(
  { length: max },
  (_, index) => `<svg viewBox="0 0 24 24" class="${index < Math.round(value) ? '' : 'off'}" aria-hidden="true">${STAR}</svg>`,
).join('')}</span>`;

export const avatar = (initials, tone = '', size = '') => `<span class="av ${tone} ${size}" aria-hidden="true">${initials}</span>`;

export const seg = (options, { label, pressed = 0, size = '', group = '' } = {}) => `<div class="seg ${size}" role="group" aria-label="${label}"${group ? ` data-group="${group}"` : ''}>${options
  .map((option, index) => {
    const text = typeof option === 'string' ? option : option.label;
    const panel = typeof option === 'object' && option.panel ? ` data-panel="${option.panel}"` : '';
    const count = typeof option === 'object' && option.count != null ? ` <span class="n">${option.count}</span>` : '';
    return `<button type="button" aria-pressed="${index === pressed}"${panel}>${text}${count}</button>`;
  })
  .join('')}</div>`;

/** Línea de tendencia mínima para una cifra. */
export const sparkline = (values, { width = 200, height = 28 } = {}) => {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const step = width / (values.length - 1);
  const points = values.map((value, index) => [index * step, height - 2 - ((value - min) / (max - min || 1)) * (height - 4)]);
  // Curva suave (Catmull-Rom abierta) para que la tendencia no se vea dentada.
  let line = `M${points[0][0].toFixed(1)},${points[0][1].toFixed(1)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(index - 1, 0)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(index + 2, points.length - 1)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    line += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return `<svg class="spark" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${line}L${width},${height}L0,${height}Z"/><path d="${line}" vector-effect="non-scaling-stroke"/></svg>`;
};

/** Cifra clave: etiqueta, valor, pie (variación o nota) y, si se da `spark`, tendencia a lo ancho. */
export const kpi = ({ label, value, delta, direction = 'up', note = '', spark = '' }) => `<div class="kpi">
<p class="kpi-label">${label}</p>
<p class="kpi-value">${value}</p>
<div class="kpi-foot">${delta ? `<span class="delta ${direction}"><b>${icon(direction === 'up' ? 'trend-up' : 'trend-down', 'xs')}<span class="sr-only">${direction === 'up' ? 'Subió' : 'Bajó'} </span>${delta}</b>${note}</span>` : `<span class="delta">${note}</span>`}</div>${spark}
</div>`;

export const freshness = (minutes = 2) => `<span class="fresh">Actualizado hace ${minutes} min</span><button class="icon-btn" type="button" aria-label="Actualizar datos" title="Actualizar datos">${icon('refresh', 'sm')}</button>`;

/** Encabezado de página. `crumb` = { href, label } para volver. */
export const pageHead = ({ eyebrow = '', crumb = null, title, sub = '', actions = '' }) => `<header class="page-head">
<div class="titles">${crumb ? `<a class="crumb" href="${crumb.href}">${icon('arrow-left', 'sm')}${crumb.label}</a>` : ''}${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1 class="page-title">${title}</h1>${sub ? `<p class="page-sub">${sub}</p>` : ''}</div>
${actions ? `<div class="head-actions">${actions}</div>` : ''}
</header>`;

/** Selector de estados del prototipo (no es parte del producto). */
export const mockStates = (states, current) => `<div class="mock" role="group" aria-label="Estados del prototipo"><span>Prototipo</span><div class="seg sm">${states
  .map(({ id, label }) => `<button type="button" data-state="${id}" aria-pressed="${id === current}">${label}</button>`)
  .join('')}</div></div>`;

/* ---------- Riel lateral ---------- */
export const AGENCY = { initials: 'EA', name: 'EcoAndes Viajes', meta: 'Verificada · Medellín' };
export const ADMIN = { initials: 'DV', name: 'Equipo Diverso', meta: 'Administración' };

const AGENCY_NAV = [
  {
    items: [
      { id: 'resumen', label: 'Resumen', icon: 'grid', href: '#/dashboard' },
      { id: 'planes', label: 'Planes', icon: 'map', href: '#/planes' },
      { id: 'ventas', label: 'Ventas', icon: 'ticket', href: '#/ventas' },
      { id: 'estadisticas', label: 'Estadísticas', icon: 'chart', href: '#/estadisticas' },
      { id: 'resenas', label: 'Reseñas', icon: 'star', href: '#/resenas', count: 2, countLabel: '2 reseñas sin responder' },
    ],
  },
  {
    label: 'Pagos',
    items: [
      { id: 'liquidaciones', label: 'Liquidaciones', icon: 'wallet', href: '#/liquidaciones' },
      { id: 'cuenta', label: 'Cuenta para dispersiones', icon: 'bank', href: '#/cuenta-dispersiones' },
    ],
  },
  { label: 'Agencia', items: [{ id: 'perfil', label: 'Perfil de la agencia', icon: 'store', href: '#/perfil' }] },
];

const ADMIN_NAV = [
  {
    items: [
      { id: 'agencias', label: 'Agencias', icon: 'shield-check', href: '#/admin', count: 3, countLabel: '3 agencias por verificar' },
      { id: 'dispersiones', label: 'Dispersiones', icon: 'wallet', href: '#/admin/dispersiones' },
    ],
  },
];

const railItem = (item, active) => {
  const current = item.id === active ? ' aria-current="page"' : '';
  const name = item.countLabel ? `${item.label}, ${item.countLabel}` : item.label;
  return `<a class="rail-item" href="${item.href}" data-tip="${item.label}" aria-label="${name}"${current}>${icon(item.icon)}<span class="rail-text">${item.label}</span>${
    item.count ? `<span class="badge plain pill" aria-hidden="true">${item.count}</span><span class="dot-badge only-collapsed" aria-hidden="true"></span>` : ''
  }</a>`;
};

export const rail = ({ nav = 'agency', active = '' } = {}) => {
  const groups = nav === 'admin' ? ADMIN_NAV : AGENCY_NAV;
  const account = nav === 'admin' ? ADMIN : AGENCY;
  return `<nav class="rail" id="rail" aria-label="Menú principal">
<button class="rail-handle" type="button" data-rail-toggle aria-controls="rail" aria-expanded="false" data-label-open="Contraer menú" data-label-closed="Expandir menú" aria-label="Expandir menú">${icon('chevron-right', 'xs')}</button>
<a class="brand" href="${groups[0].items[0].href}" aria-label="Diverso, ir al inicio">${brandMark()}<span class="brand-text"><b>Diverso</b><small>${nav === 'admin' ? 'Administración' : 'Panel de agencias'}</small></span></a>
<div class="rail-nav">${groups
    .map((group) => `<div class="rail-group">${group.label ? `<p class="rail-label">${group.label}</p><span class="rail-sep" aria-hidden="true"></span>` : ''}${group.items.map((item) => railItem(item, active)).join('')}</div>`)
    .join('')}</div>
<div class="rail-bottom">
<a class="rail-item" href="#/legal" data-tip="Términos y privacidad" aria-label="Términos y privacidad">${icon('file')}<span class="rail-text">Términos y privacidad</span></a>
<button class="rail-item only-collapsed" type="button" data-theme-cycle data-tip="Cambiar a modo oscuro" aria-label="Cambiar a modo oscuro">${icon('sun')}</button>
<div class="theme-row"><span id="theme-label">Tema</span><div class="theme-seg" role="radiogroup" aria-labelledby="theme-label">
<button type="button" role="radio" data-theme-set="system" aria-checked="false" aria-label="Sistema" title="Sistema">${icon('monitor', 'xs')}</button>
<button type="button" role="radio" data-theme-set="light" aria-checked="false" aria-label="Claro" title="Claro">${icon('sun', 'xs')}</button>
<button type="button" role="radio" data-theme-set="dark" aria-checked="false" aria-label="Oscuro" title="Oscuro">${icon('moon', 'xs')}</button>
</div></div>
<button class="rail-item only-collapsed" type="button" data-tip="Cerrar sesión" aria-label="Cerrar sesión">${icon('logout')}</button>
<div class="account">${avatar(account.initials, 'ink')}<span class="acc-text"><b>${account.name}</b><small>${nav === 'admin' ? '' : icon('shield-check', 'xs')}${account.meta}</small></span><button class="icon-btn ghost sm acc-out" type="button" aria-label="Cerrar sesión" title="Cerrar sesión">${icon('logout', 'sm')}</button></div>
</div>
</nav>`;
};

const TABS = {
  agency: [
    { id: 'resumen', label: 'Resumen', icon: 'grid', href: '#/dashboard' },
    { id: 'planes', label: 'Planes', icon: 'map', href: '#/planes' },
    { id: 'ventas', label: 'Ventas', icon: 'ticket', href: '#/ventas' },
    { id: 'liquidaciones', label: 'Pagos', icon: 'wallet', href: '#/liquidaciones' },
  ],
  admin: [
    { id: 'agencias', label: 'Agencias', icon: 'shield-check', href: '#/admin' },
    { id: 'dispersiones', label: 'Dispersiones', icon: 'wallet', href: '#/admin/dispersiones' },
  ],
};

const mobileBar = (title, nav) => `<header class="mbar"><button class="icon-btn ghost" type="button" data-rail-toggle aria-controls="rail" aria-expanded="false" aria-label="Abrir menú">${icon('menu')}</button>${brandMark()}<b>${title}</b>${avatar(
  (nav === 'admin' ? ADMIN : AGENCY).initials,
  'ink',
  'sm',
)}</header>`;

const tabBar = (active, nav) => `<nav class="tabbar" aria-label="Accesos rápidos">${TABS[nav]
  .map((tab) => `<a href="${tab.href}"${tab.id === active ? ' aria-current="page"' : ''}>${icon(tab.icon)}${tab.label}</a>`)
  .join('')}<button type="button" data-rail-toggle aria-controls="rail" aria-expanded="false">${icon('menu')}Más</button></nav>`;

export const SANDBOX = `<p class="sandbox" role="note">${icon('flask', 'sm')}Modo de prueba: los pagos no mueven dinero real.</p>`;

/** Estructura del panel: riel + barra de prueba + contenido + barras de celular. */
export const shell = ({ nav = 'agency', active = '', title = '', body, sandbox = true }) => `<a class="skip" href="#contenido">Saltar al contenido</a>${sprite}
<div class="app">
${rail({ nav, active })}
<div class="rail-scrim" data-rail-toggle aria-hidden="true"></div>
<div class="main">
${mobileBar(title, nav)}
${sandbox ? SANDBOX : ''}
<main class="page" id="contenido">
${body}
</main>
${tabBar(active, nav)}
</div>
</div>`;

/** Documento autocontenido. `theme`: light | dark | system. `css`: estilos propios de la pantalla. */
export const doc = ({ title, theme = 'light', railOpen = false, state = '', css = '', body }) => `<!doctype html>
<html lang="es" data-pref="${theme}" data-theme="${theme === 'dark' ? 'dark' : 'light'}"${railOpen ? ' class="rail-open"' : ''}${state ? ` data-state="${state}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Diverso</title>
<style>
${baseCss}
${css}
</style>
</head>
<body>
${body}
<script>
${appJs}
</script>
</body>
</html>
`;

/* ---------- Datos de demostración (agencia EcoAndes Viajes, Antioquia) ---------- */
// Hoy en los artboards: viernes 11 de diciembre de 2026. El 1 de diciembre de 2026 es martes.
export const TODAY = { label: 'Viernes, 11 de diciembre', day: 11, month: 'diciembre', year: 2026 };

export const PLANS = [
  { id: 'guatape', title: 'Guatapé y Piedra del Peñol — día completo', short: 'Guatapé y Piedra del Peñol', place: 'Guatapé', duration: 'Día completo', price: 165000, published: true, rating: 4.9, reviews: 58 },
  { id: 'escapada', title: 'Escapada a Guatapé 2 días con hospedaje', short: 'Escapada a Guatapé 2 días', place: 'Guatapé', duration: '2 días · 1 noche', price: 449000, published: true, rating: 4.8, reviews: 21 },
  { id: 'rioclaro', title: 'Río Claro: cañón y aventura', short: 'Río Claro: cañón y aventura', place: 'Puerto Triunfo', duration: 'Día completo', price: 149000, published: true, rating: 4.7, reviews: 33 },
  { id: 'santafe', title: 'Santa Fe de Antioquia colonial', short: 'Santa Fe de Antioquia colonial', place: 'Santa Fe de Antioquia', duration: 'Día completo', price: 135000, published: true, rating: 4.6, reviews: 12 },
  { id: 'parapente', title: 'Parapente San Félix — vuelo de 15 minutos', short: 'Parapente San Félix', place: 'Bello', duration: '3 horas', price: 320000, published: false, rating: null, reviews: 0 },
];
export const planById = (id) => PLANS.find((plan) => plan.id === id);

export const DEPARTURES = [
  { plan: 'guatape', weekday: 'sáb', day: 12, month: 'dic', time: '7:00 a. m.', sold: 9, capacity: 12 },
  { plan: 'rioclaro', weekday: 'dom', day: 13, month: 'dic', time: '5:30 a. m.', sold: 13, capacity: 13 },
  { plan: 'santafe', weekday: 'mié', day: 16, month: 'dic', time: '7:30 a. m.', sold: 4, capacity: 11 },
  { plan: 'escapada', weekday: 'sáb', day: 19, month: 'dic', time: '8:00 a. m.', sold: 22, capacity: 40 },
  { plan: 'guatape', weekday: 'sáb', day: 19, month: 'dic', time: '7:00 a. m.', sold: 3, capacity: 12 },
];

export const REVIEWS = [
  { name: 'Laura Restrepo', initials: 'LR', tone: 'green', plan: 'guatape', stars: 5, when: 'hace 2 días', text: 'El guía nos explicó la historia de la represa y el almuerzo en Guatapé estuvo excelente. Subir la piedra temprano fue la mejor decisión.', reply: '' },
  { name: 'Andrés Gómez', initials: 'AG', tone: 'blue', plan: 'rioclaro', stars: 4, when: 'hace 5 días', text: 'Muy buena organización. El bus salió 20 minutos tarde, pero lo compensaron con una parada extra en el cañón.', reply: 'Gracias, Andrés. Ya ajustamos la hora de recogida para que no se repita.' },
  { name: 'Camila Ospina', initials: 'CO', tone: 'amber', plan: 'santafe', stars: 5, when: 'hace 1 semana', text: 'Recorrido muy completo por el centro histórico y el Puente de Occidente. Volveríamos con la familia.', reply: '' },
];

/* ---------- Arte: curvas de nivel ---------- */
function random(seed) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const round = (value) => Math.round(value * 10) / 10;

function closedCurve(points) {
  const count = points.length;
  let path = `M${round(points[0][0])},${round(points[0][1])}`;
  for (let index = 0; index < count; index += 1) {
    const p0 = points[(index - 1 + count) % count];
    const p1 = points[index];
    const p2 = points[(index + 1) % count];
    const p3 = points[(index + 2) % count];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += `C${round(c1[0])},${round(c1[1])} ${round(c2[0])},${round(c2[1])} ${round(p2[0])},${round(p2[1])}`;
  }
  return `${path}Z`;
}

/**
 * Curvas de nivel concéntricas alrededor de uno o varios picos.
 * peaks: [{ x, y, r0, rings, step, highlight: [índices de anillo resaltados] }]
 */
export function topo({ width, height, peaks, seed = 7, className = 'topo', points = 44 }) {
  const rand = random(seed);
  const paths = [];
  for (const peak of peaks) {
    const waves = [2, 3, 5].map((k) => ({ k, amp: (rand() * 0.1 + 0.05) / (k / 2), phase: rand() * Math.PI * 2 }));
    const rings = peak.rings ?? 8;
    for (let ring = 0; ring < rings; ring += 1) {
      const radius = peak.r0 + ring * (peak.step ?? 22);
      const curve = [];
      for (let index = 0; index < points; index += 1) {
        const angle = (index / points) * Math.PI * 2;
        let scale = 1;
        for (const wave of waves) scale += wave.amp * Math.sin(wave.k * angle + wave.phase + ring * 0.21);
        curve.push([peak.x + Math.cos(angle) * radius * scale * 1.18, peak.y + Math.sin(angle) * radius * scale]);
      }
      const highlighted = (peak.highlight ?? []).includes(ring);
      paths.push(`<path d="${closedCurve(curve)}"${highlighted ? ' class="hl"' : ''}/>`);
    }
  }
  return `<svg class="${className}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${paths.join('')}</svg>`;
}

/* ---------- Arte: portadas ilustradas de los planes (sustituyen la foto real) ---------- */
const COVERS = {
  guatape: { sky: ['#c9dde4', '#eef3f1'], sun: '#f7efdc', ridges: ['#a6beb8', '#6f8f86', '#3f5f57'], water: '#7fa7af', rock: true },
  escapada: { sky: ['#e6d3d8', '#f5ede7'], sun: '#fbe7d2', ridges: ['#b9a8b6', '#8a7b92', '#574c66'], water: '#a39fbb' },
  rioclaro: { sky: ['#d6e5cf', '#f1f4ea'], sun: '#f4f1de', ridges: ['#9fbf8f', '#6b9460', '#3e6a39'], water: '#86b6a8' },
  santafe: { sky: ['#f0dac1', '#f8efe4'], sun: '#fff1db', ridges: ['#d8b291', '#b48866', '#7c5943'], roofs: true },
  parapente: { sky: ['#bcd3e9', '#eaf1f7'], sun: '#f5f2e6', ridges: ['#a9bdd0', '#7891a9', '#4a6179'], glider: true },
};
let coverCount = 0;

function ridgePath(rand, baseY, amplitude, width, height) {
  const steps = 9;
  let y = baseY;
  let path = `M0,${height} L0,${round(y)}`;
  for (let index = 1; index <= steps; index += 1) {
    const x = (index / steps) * width;
    y = baseY + (rand() - 0.5) * amplitude * 2;
    const cx = x - width / steps / 2;
    path += ` Q${round(cx)},${round(y - amplitude * (rand() * 0.9))} ${round(x)},${round(y)}`;
  }
  return `${path} L${width},${height} Z`;
}

/** Portada SVG 320×180 (se recorta con `slice`). `kind` = id del plan. */
export function cover(kind, { seed = 3 } = {}) {
  const palette = COVERS[kind] ?? COVERS.guatape;
  const rand = random(seed + kind.length * 11);
  const id = `g${(coverCount += 1)}`;
  const width = 320;
  const height = 180;
  const layers = palette.ridges
    .map((color, index) => `<path fill="${color}" d="${ridgePath(rand, 78 + index * 26, 16 - index * 3, width, height)}"/>`)
    .join('');
  const water = palette.water ? `<path fill="${palette.water}" opacity=".9" d="M0,150 C80,140 140,156 210,146 C260,140 300,150 320,146 L320,180 L0,180Z"/>` : '';
  const rock = palette.rock
    ? '<path fill="#3a4441" d="M196,132 C192,98 204,74 222,72 C240,71 248,96 246,132Z"/><path stroke="#e8ece9" stroke-width="1.4" fill="none" d="M222,76 L218,94 L224,108 L219,124"/>'
    : '';
  const roofs = palette.roofs
    ? '<g fill="#f6eee4"><rect x="40" y="128" width="30" height="22"/><rect x="78" y="122" width="38" height="28"/><rect x="124" y="130" width="26" height="20"/><rect x="232" y="124" width="36" height="26"/></g><g fill="#b4543a"><path d="M36,128 L55,116 L74,128Z"/><path d="M74,122 L97,108 L120,122Z"/><path d="M120,130 L137,119 L154,130Z"/><path d="M228,124 L250,111 L272,124Z"/></g><rect x="176" y="96" width="14" height="54" fill="#f6eee4"/><path d="M172,98 L183,84 L194,98Z" fill="#b4543a"/>'
    : '';
  const glider = palette.glider
    ? '<path d="M206,46 Q230,30 256,46" stroke="#c2452d" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M210,48 L229,74 L252,48" stroke="#41546a" stroke-width=".8" fill="none"/><circle cx="229" cy="76" r="2.4" fill="#2f3d4d"/>'
    : '';
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Foto del plan" focusable="false">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${palette.sky[0]}"/><stop offset="1" stop-color="${palette.sky[1]}"/></linearGradient></defs>
<rect width="${width}" height="${height}" fill="url(#${id})"/><circle cx="92" cy="52" r="20" fill="${palette.sun}"/>${glider}${layers}${rock}${water}${roofs}</svg>`;
}
