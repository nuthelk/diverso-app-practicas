// Planes: 08 lista de planes, 09 la misma lista con el panel «Fechas y cupos» abierto y 10 formulario de nuevo plan.
import {
  DEPARTURES, PLANS, badge, cover, doc, icon, meter, money, pageHead, planById, seg, shell, stars,
} from '../kit.mjs';

const css = `
/* ---------- 08 · Planes ---------- */
.search { width: 240px; max-width: 100%; }
.plans-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.plan-card { display: flex; flex-direction: column; overflow: hidden; }
.plan-cover { height: 150px; margin: 8px 8px 0; }
.plan-cover .badge { position: absolute; left: 10px; top: 10px; box-shadow: 0 0 0 2px var(--surface); }
.plan-cover .icon-btn { position: absolute; right: 10px; top: 10px; }
.plan-body { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px 16px 14px; }
.plan-title { font-size: 15px; line-height: 1.35; font-weight: 600; min-height: calc(2 * 1.35em); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.plan-title a:hover { text-decoration: underline; text-underline-offset: 3px; }
.plan-meta { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--ink-2); }
.plan-price { white-space: nowrap; display: flex; align-items: baseline; gap: 6px; font-size: 13px; color: var(--ink-3); }
.plan-price b { white-space: nowrap; font-family: var(--font-display); font-size: 22px; font-weight: 600; letter-spacing: -0.01em; color: var(--ink); font-variant-numeric: tabular-nums; }
.plan-rating { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.plan-dates { margin-top: auto; display: flex; flex-direction: column; gap: 6px; padding-top: 4px; }
.plan-dates-label { font-size: 12px; font-weight: 600; color: var(--ink-3); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip.full { color: var(--accent); }
.chip.full b { color: var(--accent); }
.plan-empty { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 10px; min-height: 26px; font-size: 13px; color: var(--ink-2); }
.plan-foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 12px; padding: 10px 16px; border-top: 1px solid var(--line); }
.plan-foot .actions { display: flex; align-items: center; gap: 8px; }
.pub { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-2); }
.switch:disabled { opacity: 0.5; cursor: not-allowed; }
.plan-new {
  min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 24px; text-align: center;
  border: 1.5px dashed var(--line-strong); border-radius: var(--r-lg); color: var(--ink-2);
}
.plan-new:hover { background: var(--surface); border-color: var(--edge); color: var(--ink); }
.plan-new .plus { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: var(--sunken); color: var(--ink); margin-bottom: 4px; }
.plan-new b { font-size: 14.5px; color: var(--ink); }
.plan-new span { font-size: 12.5px; color: var(--ink-3); }

/* ---------- 09 · Panel «Fechas y cupos» ---------- */
.drawer .card-title { font-size: 14px; margin-bottom: 10px; }
.drawer .card-title .count { font-size: 12px; font-weight: 600; color: var(--ink-3); background: var(--sunken); padding: 1px 7px; border-radius: 999px; }
.drawer-head h2 { font-family: var(--font-display); font-size: 20px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.2; }
.drawer-head p { font-size: 13px; color: var(--ink-3); margin-top: 2px; }
.add-row { display: grid; grid-template-columns: minmax(0, 1fr) 96px auto; gap: 10px; align-items: end; }
.add-row .btn { min-height: 40px; }
.bulk { border: 1px solid var(--line); border-radius: var(--r-md); }
.bulk summary {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; padding: 0 14px;
  font-size: 13.5px; font-weight: 600; cursor: pointer; list-style: none; border-radius: var(--r-md);
}
.bulk summary::-webkit-details-marker { display: none; }
.bulk summary:hover { background: var(--hover); }
.bulk[open] summary svg { transform: rotate(180deg); }
.bulk-body { display: flex; flex-direction: column; gap: 12px; padding: 4px 14px 14px; }
.bulk-body .form-grid { gap: 12px; }
.bulk-foot { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; }
.bulk-foot .field { width: 140px; }
.date-list { display: flex; flex-direction: column; }
.date-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.date-row:first-child { border-top: 0; padding-top: 0; }
.date-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.date-line { display: flex; align-items: center; gap: 10px; font-size: 13.5px; white-space: nowrap; }
.date-line b { font-weight: 600; }
.date-line span { display: inline-flex; align-items: center; gap: 5px; color: var(--ink-3); font-size: 12.5px; }
.date-seats { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--ink-3); font-variant-numeric: tabular-nums; }
.date-seats .meter { flex: 1; }
.stepper { display: inline-flex; align-items: center; gap: 2px; }
.stepper .input { width: 48px; min-height: 30px; padding: 0 4px; text-align: center; font-variant-numeric: tabular-nums; appearance: textfield; -moz-appearance: textfield; }
.stepper .input::-webkit-inner-spin-button, .stepper .input::-webkit-outer-spin-button { appearance: none; margin: 0; }
.remove { position: relative; display: inline-flex; }
.remove .icon-btn[aria-disabled="true"] { opacity: 0.45; cursor: not-allowed; }
.remove .icon-btn[aria-disabled="true"]:hover { background: transparent; color: var(--ink-2); }
.remove[data-reason]::after {
  content: attr(data-reason); position: absolute; right: 0; bottom: calc(100% + 6px); z-index: 3;
  padding: 5px 9px; border-radius: 8px; background: var(--ink); color: var(--canvas);
  font-size: 12px; font-weight: 600; white-space: nowrap; pointer-events: none; opacity: 0; transition: opacity 0.12s ease;
}
.remove[data-reason]:hover::after, .remove[data-reason]:focus-within::after { opacity: 1; }

/* ---------- 10 · Nuevo plan ---------- */
.editor { display: grid; grid-template-columns: 200px minmax(0, 1fr) 320px; gap: 16px; align-items: start; }
.index, .preview { position: sticky; top: 16px; }
.index { display: flex; flex-direction: column; gap: 2px; }
.index a { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 10px; border-radius: 10px; font-size: 13.5px; font-weight: 500; color: var(--ink-2); }
.index a:hover { background: var(--hover); color: var(--ink); }
.index a[aria-current="location"] { background: var(--sunken); color: var(--ink); font-weight: 600; }
.step-dot { width: 18px; height: 18px; flex: none; display: grid; place-items: center; border-radius: 50%; border: 1.5px solid var(--edge); }
.step-dot.done { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
.step-dot.now { border-color: var(--ink); }
.step-dot.now::after { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
.step-dot svg.i { width: 12px; height: 12px; stroke-width: 2.4; }
.sections { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.sections .card { scroll-margin-top: 16px; }
.sections .card-head { align-items: flex-start; padding-bottom: 12px; }
.sections .card-sub { margin-top: 2px; }
.sections .form-grid { gap: 14px 16px; }
.input-wrap .suffix { position: absolute; top: 50%; transform: translateY(-50%); right: 12px; font-size: 13px; color: var(--ink-3); font-weight: 600; pointer-events: none; }
.stops { display: flex; flex-direction: column; gap: 8px; }
.stop { display: grid; grid-template-columns: auto 124px minmax(0, 1fr) auto; gap: 8px; align-items: center; }
.stop .grip { cursor: grab; }
.stops-foot { margin-top: 12px; }
.meet { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 16px; align-items: start; }
.map { display: block; width: 100%; height: 144px; border-radius: var(--r-md); border: 1px solid var(--line); }
.photos { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
.photo { position: relative; aspect-ratio: 4 / 3; border-radius: 10px; overflow: hidden; border: 1px solid var(--line); }
.photo .cover { position: absolute; inset: 0; border-radius: 0; }
.photo .badge { position: absolute; left: 6px; top: 6px; box-shadow: 0 0 0 2px var(--surface); }
.photo-actions { position: absolute; left: 0; right: 0; bottom: 0; display: flex; justify-content: flex-end; gap: 4px; padding: 6px; }
.photo-btn { width: 26px; height: 26px; display: grid; place-items: center; border: 0; border-radius: 8px; background: var(--surface); color: var(--ink); box-shadow: 0 1px 3px rgb(0 0 0 / 0.25); }
.photo-btn:hover { background: var(--hover); }
.drop {
  aspect-ratio: 4 / 3; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px;
  border: 1.5px dashed var(--line-strong); border-radius: 10px; background: transparent; color: var(--ink-2); font-size: 13px; font-weight: 600;
}
.drop:hover { background: var(--surface-2); border-color: var(--edge); color: var(--ink); }
.photos-help { margin-top: 10px; }
.partial { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 12px 24px; }
.partial .switch-row { min-height: 40px; margin-top: 25px; }
.partial .field { width: 140px; }
.preview { display: flex; flex-direction: column; gap: 12px; }
.preview-card { overflow: hidden; }
.preview-cover { height: 160px; margin: 8px 8px 0; }
.preview-body { padding: 12px 16px 16px; display: flex; flex-direction: column; gap: 8px; }
.preview-body h3 { font-size: 16px; line-height: 1.3; font-weight: 600; }
.preview-body .plan-price { align-items: baseline; }
.preview-body .row { justify-content: space-between; }
@media (max-width: 1180px) {
  .plans-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .editor { grid-template-columns: minmax(0, 1fr); }
  .index, .preview { position: static; }
  .index { flex-direction: row; flex-wrap: wrap; }
}
@media (max-width: 760px) {
  .plans-grid { grid-template-columns: minmax(0, 1fr); }
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  .meet { grid-template-columns: minmax(0, 1fr); }
  .photos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .stop { grid-template-columns: auto 104px minmax(0, 1fr) auto; }
  .head-actions .btn-ghost { flex: 0 0 auto; }
}
`;

/* ---------- Datos de las fechas del plan de Guatapé (las dos primeras vienen del kit) ---------- */
const GUATAPE = planById('guatape');
const DATES = [
  ...DEPARTURES.filter((departure) => departure.plan === 'guatape'),
  { weekday: 'sáb', day: 26, month: 'dic', time: '7:00 a. m.', sold: 0, capacity: 12 },
  { weekday: 'sáb', day: 2, month: 'ene', time: '7:00 a. m.', sold: 0, capacity: 12 },
  { weekday: 'sáb', day: 9, month: 'ene', time: '7:00 a. m.', sold: 0, capacity: 12 },
  { weekday: 'sáb', day: 16, month: 'ene', time: '7:00 a. m.', sold: 0, capacity: 12 },
];
// Fechas que la tarjeta no alcanza a mostrar como chip (los chips enseñan las dos primeras).
const CHIPS_SHOWN = 2;
const MORE_DATES = { guatape: DATES.length - CHIPS_SHOWN, escapada: 1, rioclaro: 2, santafe: 1, parapente: 0 };

/* ---------- 08 · Tarjetas de planes ---------- */
const dateChip = (departure) => {
  const full = departure.sold >= departure.capacity;
  const text = full ? 'Lleno' : `<b>${departure.sold}/${departure.capacity}</b><span class="sr-only"> cupos vendidos</span>`;
  return `<li class="chip${full ? ' full' : ''}">${departure.weekday} ${departure.day} · ${text}</li>`;
};

const planDates = (plan) => {
  if (!plan.published && !DEPARTURES.some((departure) => departure.plan === plan.id)) {
    return `<div class="plan-empty" id="empty-${plan.id}"><span>Agrega fechas para publicarlo.</span><button class="btn btn-secondary btn-sm" type="button" data-open="dates">${icon('plus')}Agregar fechas</button></div>`;
  }
  const chips = DEPARTURES.filter((departure) => departure.plan === plan.id).slice(0, CHIPS_SHOWN).map(dateChip);
  const more = MORE_DATES[plan.id];
  if (more) chips.push(`<li class="chip">+${more}<span class="sr-only"> fechas más</span></li>`);
  return `<ul class="chips" aria-labelledby="dates-label-${plan.id}">${chips.join('')}</ul>`;
};

const planCard = (plan) => {
  const hasDates = DEPARTURES.some((departure) => departure.plan === plan.id);
  const statusId = `pub-${plan.id}`;
  const rating = plan.rating
    ? `${stars(plan.rating)}<b>${String(plan.rating).replace('.', ',')}</b><span class="subtle">(${plan.reviews})</span>`
    : '<span class="subtle">Sin reseñas</span>';
  // Sin fechas no se puede publicar: el interruptor queda deshabilitado y el motivo está en la misma tarjeta.
  const locked = !plan.published && !hasDates;
  return `<article class="card plan-card" aria-labelledby="title-${plan.id}">
<div class="cover plan-cover">${cover(plan.id)}${badge(plan.published ? 'ok' : 'plain', plan.published ? 'Publicado' : 'Sin publicar')}<button class="icon-btn sm" type="button" aria-label="Más acciones de ${plan.short}" title="Más acciones">${icon('dots', 'sm')}</button></div>
<div class="plan-body">
<h2 class="plan-title" id="title-${plan.id}"><a href="#/planes/${plan.id}">${plan.title}</a></h2>
<p class="plan-meta">${icon('pin', 'xs')}${plan.place} · ${plan.duration}</p>
<p class="plan-price"><b>${money(plan.price)}</b>por persona</p>
<p class="plan-rating">${rating}</p>
<div class="plan-dates"><p class="plan-dates-label" id="dates-label-${plan.id}">Próximas salidas</p>${planDates(plan)}</div>
</div>
<footer class="plan-foot">
<span class="pub"><button class="switch" type="button" role="switch" aria-checked="${plan.published}" aria-labelledby="${statusId}"${locked ? ` disabled aria-describedby="empty-${plan.id}"` : ` data-label-for="${statusId}" data-on="Publicado" data-off="Sin publicar"`}></button><span id="${statusId}">${plan.published ? 'Publicado' : 'Sin publicar'}</span></span>
<span class="actions"><button class="btn btn-secondary btn-sm" type="button" data-open="dates">${icon('calendar')}Fechas y cupos</button><a class="icon-btn ghost sm" href="#/planes/${plan.id}/editar" aria-label="Editar ${plan.short}" title="Editar">${icon('pencil', 'sm')}</a><a class="link" href="#/planes/${plan.id}">Ver plan<span class="sr-only">: ${plan.short}</span></a></span>
</footer>
</article>`;
};

const newPlanCell = () => `<a class="plan-new" href="#/planes/nuevo"><span class="plus">${icon('plus', 'lg')}</span><b>Crear un plan</b><span>Después agregas fechas y cupos.</span></a>`;

/* ---------- 09 · Panel «Fechas y cupos» ---------- */
const dateRow = (departure) => {
  const key = `${departure.day}-${departure.month}`;
  const label = `${departure.day} ${departure.month}`;
  const locked = departure.sold > 0;
  const remove = locked
    ? `<span class="remove" data-reason="Tiene reservas pagadas"><button class="icon-btn ghost sm" type="button" aria-disabled="true" aria-label="Quitar la fecha del ${label}" aria-describedby="why-${key}">${icon('trash', 'sm')}</button><span class="sr-only" id="why-${key}">Tiene reservas pagadas</span></span>`
    : `<span class="remove"><button class="icon-btn ghost sm" type="button" aria-label="Quitar la fecha del ${label}">${icon('trash', 'sm')}</button></span>`;
  return `<li class="date-row">
<span class="datebox" aria-hidden="true"><small>${departure.weekday}</small><b>${departure.day}</b></span>
<div class="date-info"><p class="date-line"><b>${label}</b><span>${icon('clock', 'xs')}${departure.time}</span></p>
<div class="date-seats">${meter(departure.sold, departure.capacity)}<span aria-hidden="true">${departure.sold}/${departure.capacity}</span></div></div>
<div class="stepper" role="group" aria-label="Cupo de la fecha del ${label}"><button class="icon-btn sm" type="button" aria-label="Menos cupo">${icon('minus', 'sm')}</button><input class="input" type="number" min="${departure.sold}" value="${departure.capacity}" aria-label="Cupo total"><button class="icon-btn sm" type="button" aria-label="Más cupo">${icon('plus', 'sm')}</button></div>
${remove}
</li>`;
};

const datesDrawer = ({ open }) => `<div id="dates" data-layer${open ? '' : ' hidden'}>
<div class="scrim" data-close aria-hidden="true"></div>
<aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dates-title">
<header class="drawer-head"><div><h2 id="dates-title">Fechas y cupos</h2><p>${GUATAPE.title}</p></div><button class="icon-btn ghost sm" type="button" data-close aria-label="Cerrar">${icon('x', 'sm')}</button></header>
<div class="drawer-body">
<section aria-labelledby="add-one-title">
<h3 class="card-title" id="add-one-title">Agregar una fecha</h3>
<div class="add-row">
<div class="field"><label class="label" for="add-date">Fecha de salida</label><input class="input" id="add-date" type="date" min="2026-12-11"></div>
<div class="field"><label class="label" for="add-capacity">Cupo</label><input class="input" id="add-capacity" type="number" min="1" value="12"></div>
<button class="btn btn-secondary" type="button">${icon('plus')}Agregar</button>
</div>
</section>
<details class="bulk">
<summary>Agregar varias fechas${icon('chevron-down', 'sm')}</summary>
<div class="bulk-body">
<div class="form-grid">
<div class="field"><label class="label" for="bulk-from">Desde</label><input class="input" id="bulk-from" type="date" min="2026-12-11"></div>
<div class="field"><label class="label" for="bulk-to">Hasta</label><input class="input" id="bulk-to" type="date" min="2026-12-11"></div>
</div>
<div class="bulk-foot">
<div class="field"><label class="label" for="bulk-capacity">Cupo por salida</label><input class="input" id="bulk-capacity" type="number" min="1" value="12"></div>
<button class="btn btn-secondary" type="button">Crear salidas</button>
</div>
<p class="help">Se crea una salida por día entre las dos fechas.</p>
</div>
</details>
<section aria-labelledby="upcoming-title">
<h3 class="card-title" id="upcoming-title">Próximas fechas <span class="count">${DATES.length}</span></h3>
<ul class="date-list">${DATES.map(dateRow).join('')}</ul>
</section>
</div>
<footer class="drawer-foot"><button class="btn btn-secondary" type="button" data-close>Cancelar</button><button class="btn btn-primary" type="button" data-close>Guardar cambios</button></footer>
</aside>
</div>`;

const plansPage = ({ drawerOpen }) => shell({
  active: 'planes',
  title: 'Planes',
  body: `${pageHead({
    title: 'Planes',
    sub: '5 planes · 4 publicados',
    actions: `<div class="input-wrap lead search">${icon('search', 'sm')}<label class="sr-only" for="plan-search">Buscar plan</label><input class="input sm" id="plan-search" type="search" placeholder="Buscar plan"></div>
${seg([{ label: 'Todos', count: 5 }, { label: 'Publicados', count: 4 }, { label: 'Sin publicar', count: 1 }], { label: 'Filtrar planes por estado' })}
<a class="btn btn-primary" href="#/planes/nuevo">${icon('plus')}Nuevo plan</a>`,
  })}
<section class="plans-grid" aria-label="Lista de planes">
${PLANS.map(planCard).join('\n')}
${newPlanCell()}
</section>
${datesDrawer({ open: drawerOpen })}`,
});

/* ---------- 10 · Nuevo plan ---------- */
const SECTIONS = [
  { id: 'essentials', label: 'Esenciales', state: 'done' },
  { id: 'experience', label: 'Experiencia', state: 'now' },
  { id: 'itinerary', label: 'Itinerario', state: 'todo' },
  { id: 'meeting', label: 'Punto de encuentro', state: 'todo' },
  { id: 'photos', label: 'Fotos', state: 'todo' },
  { id: 'cancellation', label: 'Cancelación', state: 'todo' },
];
const STATE_TEXT = { done: 'completa', now: 'sección actual', todo: 'pendiente' };

const stepIndex = () => `<nav class="index" aria-label="Secciones del plan"><ul class="stack" style="gap:2px">${SECTIONS.map((section) => `<li><a href="#${section.id}"${section.state === 'now' ? ' aria-current="location"' : ''}><span class="step-dot ${section.state}" aria-hidden="true">${section.state === 'done' ? icon('check') : ''}</span>${section.label}<span class="sr-only">, ${STATE_TEXT[section.state]}</span></a></li>`).join('')}</ul></nav>`;

const required = '<span class="req" aria-hidden="true">*</span>';
const sectionCard = (id, title, help, content) => `<section class="card" id="${id}" aria-labelledby="${id}-title">
<header class="card-head"><div><h2 class="card-title" id="${id}-title">${title}</h2><p class="card-sub">${help}</p></div></header>
<div class="card-body">${content}</div>
</section>`;

const essentials = () => sectionCard('essentials', 'Esenciales', 'Lo básico que ve el viajero en la lista de planes.', `<div class="form-grid">
<div class="field full"><label class="label" for="plan-title"><span>Título del plan ${required}</span></label><input class="input" id="plan-title" type="text" value="Jardín: pueblo, café y cascadas" required></div>
<div class="field"><label class="label" for="plan-place"><span>Destino ${required}</span></label><div class="input-wrap lead">${icon('pin', 'sm')}<input class="input" id="plan-place" type="text" value="Jardín" required></div></div>
<div class="field"><label class="label" for="plan-price"><span>Precio final ${required}</span></label><div class="input-wrap pre"><span class="affix" aria-hidden="true">COP</span><input class="input" id="plan-price" type="text" inputmode="numeric" value="189.000" required aria-describedby="plan-price-help"></div><p class="help" id="plan-price-help">Lo que paga el viajero. Tu saldo es el precio menos la comisión del 10 %.</p></div>
<div class="field"><label class="label" for="plan-duration">Duración</label><input class="input" id="plan-duration" type="text" value="Día completo"></div>
<div class="field"><label class="label" for="plan-time"><span>Hora de salida ${required}</span></label><input class="input" id="plan-time" type="time" value="06:30" required></div>
</div>`);

const experience = () => sectionCard('experience', 'Experiencia', 'Cuenta qué vivirá el viajero.', `<div class="form-grid">
<div class="field full"><label class="label" for="plan-summary">Resumen corto <span class="opt">Opcional</span></label><input class="input" id="plan-summary" type="text" placeholder="Una frase que invite a reservar"></div>
<div class="field full"><label class="label" for="plan-description">Descripción completa <span class="opt">Opcional</span></label><textarea class="input" id="plan-description" placeholder="Qué incluye, qué se visita y qué debe llevar el viajero"></textarea></div>
</div>`);

const STOPS = [
  { time: '06:30', text: 'Salida desde la Estación Poblado del Metro' },
  { time: '09:30', text: 'Llegada a Jardín y desayuno típico' },
  { time: '16:00', text: 'Regreso a Medellín' },
];
const stopRow = (stop, index) => `<li class="stop">
<button class="icon-btn ghost sm grip" type="button" aria-label="Reordenar la parada ${index + 1}">${icon('grip', 'sm')}</button>
<label class="sr-only" for="stop-time-${index}">Hora de la parada ${index + 1}</label><input class="input sm" id="stop-time-${index}" type="time" value="${stop.time}">
<label class="sr-only" for="stop-text-${index}">Descripción de la parada ${index + 1}</label><input class="input sm" id="stop-text-${index}" type="text" value="${stop.text}">
<button class="icon-btn ghost sm" type="button" aria-label="Quitar la parada ${index + 1}">${icon('trash', 'sm')}</button>
</li>`;

const itinerary = () => sectionCard('itinerary', 'Itinerario', 'Las paradas del día, en orden y con su hora.', `<ol class="stops">${STOPS.map(stopRow).join('')}</ol>
<div class="stops-foot"><button class="btn btn-secondary btn-sm" type="button">${icon('plus')}Agregar parada</button></div>`);

// Mapa ilustrado sin imágenes externas: manzanas, parque, río, calles y un pin.
const mapArt = () => `<svg class="map" viewBox="0 0 320 144" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Mapa ilustrado del punto de encuentro" focusable="false">
<rect width="320" height="144" fill="var(--sunken)"/>
<path d="M-10,118 C60,98 110,132 180,112 C240,96 280,112 330,92" fill="none" stroke="var(--tint-blue)" stroke-width="16" stroke-linecap="round"/>
<rect x="206" y="14" width="86" height="52" rx="10" fill="var(--tint-green)"/>
<g fill="none" stroke="var(--surface)" stroke-linecap="round">
<path d="M-10,48 L330,40" stroke-width="9"/><path d="M96,-10 L110,160" stroke-width="9"/><path d="M196,-10 L186,160" stroke-width="7"/>
<path d="M-10,86 L330,78" stroke-width="5"/><path d="M40,-10 L52,160" stroke-width="5"/><path d="M262,-10 L270,160" stroke-width="5"/>
</g>
<circle cx="146" cy="62" r="22" fill="var(--accent-bright)" opacity="0.22"/>
<path d="M146,86 C137,74 132,67 132,58 a14,14 0 1 1 28,0 c0,9 -5,16 -14,28z" fill="var(--primary)"/>
<circle cx="146" cy="58" r="5" fill="var(--on-primary)"/>
</svg>`;

const meeting = () => sectionCard('meeting', 'Punto de encuentro', 'Dónde se reúne el grupo antes de salir.', `<div class="meet">
<div class="field"><label class="label" for="meeting-point">Dirección o referencia</label><div class="input-wrap lead">${icon('pin', 'sm')}<input class="input" id="meeting-point" type="text" value="Estación Poblado del Metro, Medellín"></div></div>
${mapArt()}
</div>`);

const PHOTOS = ['santafe', 'rioclaro', 'guatape', 'escapada'];
const photoButton = (name, label, id) => `<button class="photo-btn" type="button" aria-label="${label}" title="${label}" aria-describedby="${id}">${icon(name, 'xs')}</button>`;
const photoTile = (kind, index) => {
  const id = `photo-${index + 1}`;
  const last = index === PHOTOS.length - 1;
  // La portada no se puede volver a elegir ni mover antes, y la última no se mueve después: esas acciones no se muestran.
  const actions = [
    index > 0 ? photoButton('image', 'Usar como portada', id) : '',
    index > 0 ? photoButton('chevron-left', 'Mover antes', id) : '',
    last ? '' : photoButton('chevron-right', 'Mover después', id),
    photoButton('trash', 'Quitar foto', id),
  ].join('');
  return `<li class="photo"><span class="cover">${cover(kind, { seed: index + 3 })}</span>${index === 0 ? badge('solid', 'Portada') : ''}<span class="sr-only" id="${id}">Foto ${index + 1} de ${PHOTOS.length}</span><div class="photo-actions">${actions}</div></li>`;
};

const photos = () => sectionCard('photos', 'Fotos', 'La primera foto es la portada del plan.', `<ul class="photos">${PHOTOS.map(photoTile).join('')}<li><button class="drop" type="button">${icon('upload', 'lg')}Subir fotos</button></li></ul>
<p class="help photos-help">Usa fotos horizontales y con buena luz.</p>`);

const cancellation = () => sectionCard('cancellation', 'Cancelación', 'Qué reembolsas si el viajero cancela.', `<div class="form-grid">
<div class="field"><label class="label" for="free-hours"><span>Cancelación gratuita hasta (horas antes) ${required}</span></label><input class="input" id="free-hours" type="number" min="0" value="48" required></div>
<div class="partial">
<span class="switch-row"><button class="switch" type="button" role="switch" aria-checked="true" aria-labelledby="partial-label"></button><span id="partial-label">Reembolso parcial</span></span>
<div class="field"><label class="label" for="partial-percent">Porcentaje</label><div class="input-wrap"><input class="input" id="partial-percent" type="number" min="1" max="99" value="50" aria-describedby="partial-help" style="padding-right:34px"><span class="suffix" aria-hidden="true">%</span></div><p class="help" id="partial-help">De 1 a 99.</p></div>
</div>
<div class="field full"><label class="label" for="cancel-notes">Notas <span class="opt">Opcional</span></label><textarea class="input" id="cancel-notes" style="min-height:72px" placeholder="Condiciones adicionales que debe conocer el viajero"></textarea></div>
</div>`);

const preview = () => `<aside class="preview" aria-labelledby="preview-title">
<h2 class="section-title" id="preview-title" style="margin:0">Así lo verá el viajero</h2>
<article class="card preview-card" aria-label="Vista previa del plan">
<div class="cover preview-cover">${cover('santafe')}</div>
<div class="preview-body">
<h3>Jardín: pueblo, café y cascadas</h3>
<p class="plan-meta">${icon('pin', 'xs')}Jardín · Día completo</p>
<div class="row"><p class="plan-price"><b>${money(189000)}</b>por persona</p>${badge('ok icon', `${icon('shield-check')}Verificada RNT`)}</div>
</div>
</article>
<p class="notice">${icon('info')}<span>Después de guardar podrás agregar fechas y cupos.</span></p>
</aside>`;

const newPlanPage = () => shell({
  active: 'planes',
  title: 'Nuevo plan',
  body: `${pageHead({
    crumb: { href: '#/planes', label: 'Planes' },
    title: 'Nuevo plan',
    sub: 'Los campos con * son obligatorios.',
    actions: `<a class="btn btn-ghost" href="#/planes">Cancelar</a><button class="btn btn-primary" type="button">Guardar plan</button>`,
  })}
<div class="editor">
${stepIndex()}
<div class="sections">${essentials()}${experience()}${itinerary()}${meeting()}${photos()}${cancellation()}</div>
${preview()}
</div>`,
});

export default {
  '08-planes.html': () => doc({ title: 'Planes', css, body: plansPage({ drawerOpen: false }) }),
  '09-fechas-y-cupos.html': () => doc({ title: 'Fechas y cupos', css, body: plansPage({ drawerOpen: true }) }),
  '10-nuevo-plan.html': () => doc({ title: 'Nuevo plan', css, body: newPlanPage() }),
};
