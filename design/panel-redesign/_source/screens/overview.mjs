// Resumen (dashboard): pantalla de referencia del rediseño. Tres artboards con el mismo marcado:
// claro con el riel cerrado, oscuro con el riel abierto y celular.
import {
  DEPARTURES, PLANS, REVIEWS, TODAY, avatar, badge, cover, doc, freshness, icon, kpi, money, moneyBig,
  pageHead, planById, seats, seg, shell, sparkline, stars, topo,
} from '../kit.mjs';

const css = `
.hero .when { background: rgb(255 255 255 / 0.1); color: var(--on-hero); }
.hero .pay-value { font-size: 34px; margin-top: 2px; }
.hero .pay-meta { font-size: 12.5px; }
.hero .pay-actions { margin-top: auto; padding-top: 10px; display: flex; gap: 8px; align-items: center; }
.dep-title { display: block; font-weight: 600; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dep-title:hover { text-decoration: underline; text-underline-offset: 3px; }
.dep-meta { display: flex; gap: 14px; font-size: 12.5px; color: var(--ink-3); margin-top: 2px; }
.dep-meta span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.dep-seats { width: 190px; flex: none; }
.cal-head { display: flex; align-items: center; justify-content: space-between; }
.cal-legend { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--ink-3); margin-top: 10px; }
.cal-legend i { width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
.rating { display: flex; align-items: center; gap: 8px; }
.rating b { font-family: var(--font-display); font-size: 20px; font-weight: 600; }
.review { padding: 12px 18px; border-top: 1px solid var(--line); display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; }
.review .who { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.review .who b { font-size: 13px; }
.review .meta { font-size: 12px; color: var(--ink-3); grid-column: 2; }
.review .text { grid-column: 2; font-size: 13px; color: var(--ink-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.plan-cell { display: flex; align-items: center; gap: 12px; min-width: 0; }
.plan-cell a { font-weight: 600; white-space: nowrap; }
.plan-cell a:hover { text-decoration: underline; text-underline-offset: 3px; }
.plan-cell small { display: block; font-size: 12px; color: var(--ink-3); }
.pub { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-2); }
@media (max-width: 760px) {
  .list > li.dep { flex-wrap: wrap; row-gap: 10px; }
  .dep .grow { flex: 1 1 0; }
  .dep-seats { order: 3; width: 100%; padding-left: 62px; }
  .hero .pay-value { font-size: 30px; }
}
`;

// Viajeros y calificación de los últimos 30 días por plan (suman las cifras de arriba: 46 viajeros, 124 reseñas).
const PLAN_ROWS = {
  guatape: { next: 'sáb 12 dic', sold: 9, capacity: 12, travelers: 20 },
  escapada: { next: 'sáb 19 dic', sold: 22, capacity: 40, travelers: 8 },
  rioclaro: { next: 'dom 13 dic', sold: 13, capacity: 13, travelers: 13 },
  santafe: { next: 'mié 16 dic', sold: 4, capacity: 11, travelers: 5 },
  parapente: { next: null, travelers: 0 },
};

const headActions = () => `${seg(['7 días', '30 días', 'Este mes', 'Personalizado'], { label: 'Filtrar por fecha', pressed: 1 })}
${freshness()}
<a class="btn btn-primary" href="#/planes/nuevo">${icon('plus')}Nuevo plan</a>`;

const figures = () => `<section class="grid stretch" aria-label="Cifras de los últimos 30 días">
<div class="card span-8 kpis" style="--n:4">
${kpi({ label: 'Ventas pagadas', value: moneyBig(9504000), delta: '18 %', note: 'vs. período anterior', spark: sparkline([4, 5, 4, 6, 5, 7, 6, 8, 7, 9, 8, 10]) })}
${kpi({ label: 'Viajeros', value: '46', delta: '9 %', spark: sparkline([3, 4, 3, 5, 4, 4, 6, 5, 6, 5, 7, 6]) })}
${kpi({ label: 'Saldo a recibir', value: moneyBig(8553600), note: 'Neto de comisión (10 %)', spark: sparkline([4, 5, 4, 6, 5, 7, 6, 8, 7, 9, 8, 10]) })}
${kpi({ label: 'Ocupación promedio', value: '74<span class="unit">%</span>', delta: '3 pts', direction: 'down', spark: sparkline([8, 7, 8, 7, 7, 6, 7, 6, 6, 7, 6, 6]) })}
</div>
<article class="hero span-4" aria-labelledby="next-pay">
${topo({ width: 420, height: 190, seed: 11, peaks: [{ x: 360, y: 40, r0: 14, rings: 7, step: 20, highlight: [3] }, { x: 60, y: 200, r0: 30, rings: 4, step: 22 }] })}
<div class="row between"><h2 id="next-pay" class="muted" style="font-size:12.5px;font-weight:500">Próximo pago</h2><span class="badge plain when">${icon('calendar', 'xs')}lunes 14 dic</span></div>
<p class="kpi-value pay-value">${moneyBig(2315400)}</p>
<p class="muted pay-meta">Semana del 30 nov al 6 dic · a Bancolombia ···· 4821</p>
<div class="pay-actions"><a class="btn btn-sm on-hero" href="#/liquidaciones">Ver liquidaciones${icon('arrow-right', 'xs')}</a></div>
</article>
</section>`;

const departures = () => `<article class="card span-8" aria-labelledby="dep-title">
<header class="card-head"><h2 class="card-title" id="dep-title">Salidas <span class="count">14</span></h2>${seg(['Próximas', 'Ya salieron', 'Todas'], { label: 'Qué salidas ver', size: 'sm' })}</header>
<ul class="list hover">
${DEPARTURES.map((departure) => {
    const plan = planById(departure.plan);
    return `<li class="dep">
<span class="datebox" aria-hidden="true"><small>${departure.weekday}</small><b>${departure.day}</b></span>
<div class="grow"><a class="dep-title" href="#/salidas/${departure.plan}-${departure.day}">${plan.short}</a>
<p class="dep-meta"><span class="sr-only">${departure.weekday} ${departure.day} de diciembre,</span><span>${icon('clock', 'xs')}${departure.time}</span><span>${icon('pin', 'xs')}${plan.place}</span></p></div>
<div class="dep-seats">${seats(departure.sold, departure.capacity)}</div>
<a class="icon-btn ghost sm" href="#/salidas/${departure.plan}-${departure.day}" aria-label="Ver la salida del ${departure.weekday} ${departure.day}">${icon('chevron-right', 'sm')}</a>
</li>`;
  }).join('')}
</ul>
<footer class="card-foot"><span>Próximas 5 de 14 salidas programadas</span><a class="link" href="#/planes">Ver por plan</a></footer>
</article>`;

const calendar = () => {
  const withDepartures = [5, 6, 12, 13, 16, 19, 20, 26, 27, 30];
  const cells = ['<span class="d out" aria-hidden="true">30</span>'];
  for (let day = 1; day <= 31; day += 1) {
    const classes = ['d'];
    if (withDepartures.includes(day)) classes.push('has');
    if (day === TODAY.day) classes.push('today');
    const label = `${day} de diciembre${withDepartures.includes(day) ? ', con salidas' : ''}${day === TODAY.day ? ', hoy' : ''}`;
    cells.push(`<button type="button" class="${classes.join(' ')}" aria-label="${label}">${day}</button>`);
  }
  for (let day = 1; day <= 3; day += 1) cells.push(`<span class="d out" aria-hidden="true">${day}</span>`);
  return `<article class="card" aria-labelledby="cal-title">
<header class="card-head tight cal-head"><h2 class="card-title" id="cal-title">Diciembre 2026</h2><div class="row" style="gap:2px">
<button class="icon-btn ghost sm" type="button" aria-label="Mes anterior">${icon('chevron-left', 'sm')}</button><button class="icon-btn ghost sm" type="button" aria-label="Mes siguiente">${icon('chevron-right', 'sm')}</button></div></header>
<div class="card-body">
<div class="cal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day) => `<span class="dow" aria-hidden="true">${day}</span>`).join('')}${cells.join('')}</div>
<p class="cal-legend"><i aria-hidden="true"></i>Días con salidas</p>
</div>
</article>`;
};

const reviews = () => `<article class="card" aria-labelledby="rev-title">
<header class="card-head"><h2 class="card-title" id="rev-title">Reseñas recientes</h2><div class="rating"><b>4,8</b>${stars(4.8)}<span class="subtle" style="font-size:12px">124</span></div></header>
${REVIEWS.slice(0, 2).map((review) => `<div class="review">${avatar(review.initials, review.tone, 'sm')}<div class="who"><b>${review.name}</b>${stars(review.stars)}</div>
<p class="meta">${planById(review.plan).short} · ${review.when}</p><p class="text">${review.text}</p></div>`).join('')}
<footer class="card-foot">${badge('warn', '2 sin responder')}<a class="link" href="#/resenas">Ver todas las reseñas</a></footer>
</article>`;

const plans = () => `<article class="card span-12" aria-labelledby="plans-title">
<header class="card-head"><h2 class="card-title" id="plans-title">Tus planes <span class="count">5</span></h2><a class="link" href="#/planes">Ir a Planes</a></header>
<div class="table-wrap"><table class="table">
<thead><tr><th scope="col">Plan</th><th scope="col" class="r">Precio</th><th scope="col" class="hide-m">Próxima salida</th><th scope="col" class="r hide-m">Viajeros (30 días)</th><th scope="col" class="hide-m">Calificación</th><th scope="col">Publicado</th></tr></thead>
<tbody>
${PLANS.map((plan) => {
    const row = PLAN_ROWS[plan.id];
    const next = row.next ? `<span class="nowrap">${row.next}</span> <span class="subtle">· ${row.sold >= row.capacity ? 'Lleno' : `${row.sold}/${row.capacity}`}</span>` : '<span class="subtle">Sin fechas</span>';
    const rating = plan.rating ? `<span class="row" style="gap:6px">${stars(plan.rating)}<span class="num">${String(plan.rating).replace('.', ',')}</span><span class="subtle">(${plan.reviews})</span></span>` : '<span class="subtle">Sin reseñas</span>';
    const statusId = `pub-${plan.id}`;
    return `<tr>
<td><div class="plan-cell"><span class="thumb">${cover(plan.id)}</span><div><a href="#/planes/${plan.id}">${plan.short}</a><small>${plan.place} · ${plan.duration}</small></div></div></td>
<td class="r">${money(plan.price)}</td>
<td class="hide-m">${next}</td>
<td class="r hide-m">${row.travelers || '<span class="subtle">—</span>'}</td>
<td class="hide-m">${rating}</td>
<td><span class="pub"><button class="switch" type="button" role="switch" aria-checked="${plan.published}" aria-labelledby="${statusId}" data-label-for="${statusId}" data-on="Publicado" data-off="Sin publicar"></button><span id="${statusId}">${plan.published ? 'Publicado' : 'Sin publicar'}</span></span></td>
</tr>`;
  }).join('')}
</tbody></table></div>
</article>`;

const body = () => shell({
  active: 'resumen',
  title: 'Resumen',
  body: `${pageHead({ eyebrow: TODAY.label, title: 'Resumen', actions: headActions() })}
${figures()}
<section class="grid" aria-label="Operación">
${departures()}
<div class="span-4 stack">${calendar()}${reviews()}</div>
</section>
<section class="grid" aria-label="Planes">${plans()}</section>`,
});

export default {
  '05-resumen.html': () => doc({ title: 'Resumen', css, body: body() }),
  '06-resumen-oscuro.html': () => doc({ title: 'Resumen', theme: 'dark', railOpen: true, css, body: body() }),
  '07-resumen-movil.html': () => doc({ title: 'Resumen', css, body: body() }),
};
