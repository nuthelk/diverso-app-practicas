// Plan: 11 página del plan (cifras, ventas por mes, compradores) y 12 salida (lista de viajeros y manifiesto).
import {
  REVIEWS, avatar, badge, doc, icon, kpi, money, moneyBig, pageHead, planById, seg, seats, shell, stars,
} from '../kit.mjs';

const PLAN = planById('guatape');
const COMMISSION_RATE = 0.1;

const css = `
.chart { --chart-h: 272px; padding-top: 44px; }
.chart .bars { height: var(--chart-h); margin-left: 44px; gap: 24px; }
.chart .bars-axis { margin-left: 44px; gap: 24px; }
.chart .bars-axis .now { color: var(--ink); font-weight: 600; }
.chart .gridlines {
  inset: 44px 0 26px 44px; opacity: 1; border-top: 1px solid var(--line);
  background: repeating-linear-gradient(to top, var(--line) 0 1px, transparent 1px calc(var(--chart-h) / 4));
}
.chart .y-axis { top: 37px; bottom: 19px; line-height: 14px; }
.chart .bars > .b { z-index: 1; }
.card.fill { display: flex; flex-direction: column; }
.card.fill .card-foot { margin-top: auto; }
.status-list { display: flex; flex-direction: column; gap: 8px; margin-top: 14px; font-size: 13px; }
.status-list li { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--ink-2); }
.status-list i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 8px; }
.status-list b { color: var(--ink); font-variant-numeric: tabular-nums; }
.pay-list { display: flex; flex-direction: column; gap: 12px; }
.dep-title { display: block; font-weight: 600; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dep-title:hover { text-decoration: underline; text-underline-offset: 3px; }
.dep-time { display: block; font-size: 12.5px; color: var(--ink-3); margin-top: 1px; }
.dep-seats { width: 128px; flex: none; }
.review { padding: 0 18px 14px; display: grid; grid-template-columns: auto 1fr; gap: 4px 10px; }
.review .who { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.review .who b { font-size: 13px; }
.review .meta { font-size: 12px; color: var(--ink-3); grid-column: 2; }
.review .text { grid-column: 1 / -1; margin-top: 4px; font-size: 13px; color: var(--ink-2); }
.pager .pages { display: flex; align-items: center; gap: 6px; }
.kpi-bar { padding-top: 8px; }
.table tr.has-companions td { border-bottom-color: transparent; }
.table tr.companion td { background: var(--surface-2); }
.table tr.companion td:first-child { position: relative; padding-left: 62px; }
.table tr.companion td:first-child::before {
  content: ""; position: absolute; left: 33px; top: 0; bottom: 50%; width: 14px;
  border-left: 1.5px solid var(--line-strong); border-bottom: 1.5px solid var(--line-strong); border-bottom-left-radius: 8px;
}
.table tr.companion .name { font-weight: 600; display: block; }
.table tr.companion small { color: var(--ink-3); font-size: 12px; display: block; white-space: nowrap; }
.table .contact small { display: block; color: var(--ink-3); font-size: 12px; white-space: nowrap; }
.arrival { display: flex; align-items: center; gap: 4px; white-space: nowrap; }
.arrival .when { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--ok); }
.search { width: 240px; max-width: 100%; }
.dialog {
  position: fixed; inset: 0; margin: auto; z-index: 61; width: min(460px, calc(100% - 32px)); height: fit-content;
  max-height: calc(100% - 32px); overflow-y: auto; background: var(--surface); border: 1px solid var(--line);
  border-radius: var(--r-lg); box-shadow: var(--shadow-pop);
}
.dialog-head { padding: 18px 20px 4px; }
.dialog-body { padding: 8px 20px 18px; display: flex; flex-direction: column; gap: 14px; }
.dialog-foot { padding: 12px 20px; border-top: 1px solid var(--line); display: flex; justify-content: flex-end; gap: 8px; }
.btn-danger.solid { background: var(--bad); border-color: var(--bad); color: var(--on-primary); }
.btn-danger.solid:hover { background: var(--bad); opacity: 0.9; }
@media (max-width: 760px) {
  .chart .bars, .chart .bars-axis { gap: 8px; }
  .search { width: 100%; }
}
`;

// Medidor de porcentaje con nombre accesible (el `meter` del kit habla de cupos).
const bar = (percent, label) => `<div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="${label}"><i style="--v:${percent}%"></i></div>`;

const initialsOf = (name) => name.split(' ').map((part) => part[0]).slice(0, 2).join('');
const TONES = ['green', 'blue', 'amber', 'rose', 'ink'];

/* ---------- 11 · Página del plan ---------- */

// Viajeros por mes del plan; las ventas salen de viajeros × precio, así las cifras siempre cuadran.
const MONTHS = [
  { short: 'jul', name: 'julio', travelers: 3 },
  { short: 'ago', name: 'agosto', travelers: 5 },
  { short: 'sep', name: 'septiembre', travelers: 7 },
  { short: 'oct', name: 'octubre', travelers: 8 },
  { short: 'nov', name: 'noviembre', travelers: 10 },
  { short: 'dic', name: 'diciembre', travelers: 12 },
];
const travelers = MONTHS.reduce((total, month) => total + month.travelers, 0);
const sales = travelers * PLAN.price;
const commission = Math.round(sales * COMMISSION_RATE);
const balance = sales - commission;
const monthSales = (month) => month.travelers * PLAN.price;
const CHART_MAX = 2000000;

const BUYERS = [
  { name: 'Valentina Cardona', email: 'valentina.cardona@gmail.com', date: 'sáb 12 dic', people: 2, status: 'paid' },
  { name: 'Juliana Arango', email: 'juliana.arango@gmail.com', date: 'sáb 19 dic', people: 3, status: 'pending' },
  { name: 'Felipe Zapata', email: 'felipe.zapata@hotmail.com', date: 'sáb 12 dic', people: 3, status: 'paid' },
  { name: 'Andrés Ochoa', email: 'andres.ochoa@gmail.com', date: 'sáb 19 dic', people: 1, status: 'paid' },
  { name: 'Santiago Muñoz', email: 's.munoz@outlook.com', date: 'sáb 12 dic', people: 1, status: 'paid' },
  { name: 'Mateo Vélez', email: 'mateo.velez@gmail.com', date: 'sáb 5 dic', people: 4, status: 'cancelled' },
  { name: 'Natalia Gil', email: 'natalia.gil@gmail.com', date: 'sáb 5 dic', people: 2, status: 'paid' },
];
const BUYER_STATUS = {
  paid: badge('ok', 'Pagada'),
  pending: badge('warn', 'Pendiente de pago'),
  cancelled: badge('bad', 'Cancelada'),
};

const PAYMENTS = [
  { label: 'Tarjeta', percent: 42 },
  { label: 'PSE', percent: 27 },
  { label: 'Nequi', percent: 18 },
  { label: 'Daviplata', percent: 8 },
  { label: 'Bancolombia', percent: 5 },
];

const BOOKING_STATUS = [
  // Reservas, no viajeros: las 19 pagadas suman los 45 viajeros de las cifras.
  { label: 'Pagadas', count: 19, color: 'var(--c1)' },
  { label: 'Pendientes de pago', count: 2, color: 'var(--c3)' },
  { label: 'Canceladas', count: 1, color: 'var(--c4)' },
];

const NEXT_DEPARTURES = [
  { weekday: 'sáb', day: 12, label: 'Sábado 12 de diciembre', time: '7:00 a. m.', sold: 9, capacity: 12 },
  { weekday: 'sáb', day: 19, label: 'Sábado 19 de diciembre', time: '7:00 a. m.', sold: 3, capacity: 12 },
  { weekday: 'sáb', day: 26, label: 'Sábado 26 de diciembre', time: '7:00 a. m.', sold: 1, capacity: 12 },
];

const planActions = () => `<a class="btn btn-secondary" href="#/planes/${PLAN.id}/fechas">${icon('calendar')}Fechas y cupos</a>
<a class="btn btn-secondary" href="#/planes/${PLAN.id}/editar">${icon('pencil')}Editar plan</a>
<button class="icon-btn" type="button" aria-label="Más acciones del plan">${icon('dots')}</button>`;

const planSub = () => `<span>${badge('ok', 'Publicado')}</span>
<span>${icon('pin', 'sm')}${PLAN.place} · ${PLAN.duration}</span>
<span class="num">${money(PLAN.price)}</span>
<span>${stars(PLAN.rating)}<b class="num">${String(PLAN.rating).replace('.', ',')}</b><span class="subtle">(${PLAN.reviews})</span></span>`;

const planFigures = () => `<section class="card kpis" style="--n:5" aria-label="Cifras del plan">
${kpi({ label: 'Ventas pagadas', value: moneyBig(sales), note: 'Jul – dic 2026' })}
${kpi({ label: 'Viajeros', value: String(travelers), note: `× ${money(PLAN.price)} cada uno` })}
${kpi({ label: 'Comisión', value: moneyBig(commission), note: `${COMMISSION_RATE * 100} % de las ventas` })}
${kpi({ label: 'Saldo a recibir', value: moneyBig(balance), note: 'Neto de comisión' })}
${kpi({ label: 'Ocupación promedio', value: '81<span class="unit">%</span>', note: 'En las salidas del plan' })}
</section>`;

const salesByMonth = () => `<article class="card fill span-8" aria-labelledby="sales-title">
<header class="card-head"><h2 class="card-title" id="sales-title">Ventas por mes</h2><span class="card-sub">Jul – dic 2026</span></header>
<div class="card-body"><div class="chart">
<div class="gridlines" aria-hidden="true"></div>
<div class="y-axis" aria-hidden="true"><span>$ 2 M</span><span>$ 1,5 M</span><span>$ 1 M</span><span>$ 0,5 M</span><span>0</span></div>
<div class="bars">${MONTHS.map((month, index) => {
    const current = index === MONTHS.length - 1;
    const label = `${month.name}: ${money(monthSales(month))}, ${month.travelers} viajeros`;
    return `<div class="b${current ? ' hi' : ''}" style="--h:${Math.round((monthSales(month) / CHART_MAX) * 100)}%" role="img" aria-label="${label}">${
      current ? `<div class="tip" aria-hidden="true"><b>${money(monthSales(month))}</b>${month.short} · ${month.travelers} viajeros</div>` : ''
    }</div>`;
  }).join('')}</div>
<div class="bars-axis" aria-hidden="true">${MONTHS.map((month, index) => `<span${index === MONTHS.length - 1 ? ' class="now"' : ''}>${month.short}</span>`).join('')}</div>
</div></div>
<footer class="card-foot"><span>Total jul – dic · <b class="num">${money(sales)}</b></span><span>${travelers} viajeros</span></footer>
</article>`;

const bookingStatus = () => {
  const total = BOOKING_STATUS.reduce((sum, status) => sum + status.count, 0);
  return `<article class="card" aria-labelledby="status-title">
<header class="card-head"><h2 class="card-title" id="status-title">Estado de las reservas</h2><span class="card-sub">${total} en total</span></header>
<div class="card-body">
<div class="stack-bar" role="img" aria-label="${BOOKING_STATUS.map((status) => `${status.label} ${status.count}`).join(', ')}">${BOOKING_STATUS.map((status) => `<i style="flex:${status.count};background:${status.color}"></i>`).join('')}</div>
<ul class="status-list">${BOOKING_STATUS.map((status) => `<li><span><i style="background:${status.color}" aria-hidden="true"></i>${status.label}</span><b>${status.count}</b></li>`).join('')}</ul>
</div>
</article>`;
};

const paymentMethods = () => `<article class="card" aria-labelledby="pay-title">
<header class="card-head"><h2 class="card-title" id="pay-title">Medios de pago</h2><span class="card-sub">Wompi</span></header>
<div class="card-body pay-list">${PAYMENTS.map((payment) => `<div class="hbar"><span>${payment.label}</span><span class="num strong">${payment.percent} %</span>${bar(payment.percent, `${payment.label}: ${payment.percent} %`)}</div>`).join('')}</div>
</article>`;

const buyers = () => `<article class="card span-8" aria-labelledby="buyers-title">
<header class="card-head"><h2 class="card-title" id="buyers-title">Compradores <span class="count">22</span></h2></header>
<div class="table-wrap"><table class="table">
<thead><tr><th scope="col">Comprador</th><th scope="col" class="hide-m">Fecha del viaje</th><th scope="col" class="r hide-m">Personas</th><th scope="col" class="r">Monto</th><th scope="col">Estado</th><th scope="col">Datos</th></tr></thead>
<tbody>
${BUYERS.map((buyer, index) => `<tr>
<td><div class="who">${avatar(initialsOf(buyer.name), TONES[index % TONES.length], 'sm')}<div><b>${buyer.name}</b><small>${buyer.email}</small></div></div></td>
<td class="hide-m nowrap">${buyer.date}</td>
<td class="r hide-m">${buyer.people}</td>
<td class="r nowrap">${money(buyer.people * PLAN.price)}</td>
<td>${BUYER_STATUS[buyer.status]}</td>
<td><button class="btn btn-secondary btn-sm" type="button" aria-label="Ver datos de ${buyer.name}">Ver datos</button></td>
</tr>`).join('')}
</tbody></table></div>
<footer class="pager"><span>1–${BUYERS.length} de 22 reservas</span><div class="pages"><button class="icon-btn sm" type="button" aria-label="Página anterior" disabled>${icon('chevron-left', 'sm')}</button><span>Página 1 de 4</span><button class="icon-btn sm" type="button" aria-label="Página siguiente">${icon('chevron-right', 'sm')}</button></div></footer>
</article>`;

const nextDepartures = () => `<article class="card" aria-labelledby="next-title">
<header class="card-head"><h2 class="card-title" id="next-title">Próximas salidas</h2><a class="link" href="#/planes/${PLAN.id}/fechas">Fechas y cupos</a></header>
<ul class="list hover">${NEXT_DEPARTURES.map((departure) => `<li>
<span class="datebox" aria-hidden="true"><small>${departure.weekday}</small><b>${departure.day}</b></span>
<div class="grow"><a class="dep-title" href="#/salidas/${PLAN.id}-${departure.day}">${departure.label}</a><span class="dep-time">${departure.time}</span></div>
<div class="dep-seats">${seats(departure.sold, departure.capacity)}</div>
</li>`).join('')}</ul>
</article>`;

const lastReview = () => {
  const review = REVIEWS.find((item) => item.plan === PLAN.id);
  return `<article class="card" aria-labelledby="review-title">
<header class="card-head"><h2 class="card-title" id="review-title">Última reseña</h2><a class="link" href="#/resenas">Ver reseñas</a></header>
<div class="review">${avatar(review.initials, review.tone, 'sm')}<div class="who"><b>${review.name}</b>${stars(review.stars)}</div>
<p class="meta">${review.when}</p><p class="text">${review.text}</p></div>
<footer class="card-foot">${badge('warn', 'Sin responder')}<a class="link" href="#/resenas">Responder</a></footer>
</article>`;
};

const planBody = () => shell({
  active: 'planes',
  title: 'Plan',
  body: `${pageHead({ crumb: { href: '#/planes', label: 'Planes' }, title: PLAN.title, sub: planSub(), actions: planActions() })}
${planFigures()}
<section class="grid stretch" aria-label="Ventas y reservas">
${salesByMonth()}
<div class="span-4 stack">${bookingStatus()}${paymentMethods()}</div>
</section>
<section class="grid" aria-label="Compradores y salidas">
${buyers()}
<div class="span-4 stack">${nextDepartures()}${lastReview()}</div>
</section>`,
});

/* ---------- 12 · Salida ---------- */

// Cada reserva llega completa o no; los acompañantes se listan como subfilas de la reserva.
const TRAVELERS = [
  { name: 'Valentina Cardona', code: 'DV-7Q4K2', people: 2, document: 'CC 1.037.552.108', age: 34, phone: '+57 300 412 8890', emergency: { name: 'Camilo Cardona', phone: '+57 311 506 2243' }, arrived: '6:48 a. m.' },
  { name: 'Felipe Zapata', code: 'DV-3M9PX', people: 3, document: 'CC 98.654.321', age: 41, phone: '+57 315 220 7741', emergency: { name: 'Marta Zapata', phone: '+57 320 117 5532' }, arrived: null,
    companions: [{ name: 'Isabela Zapata', document: 'TI 1.021.334.870', age: 12 }, { name: 'Tomás Zapata', document: 'TI 1.025.778.412', age: 9 }] },
  { name: 'Sofía Londoño', code: 'DV-8H2WD', people: 2, document: 'CC 1.128.447.019', age: 29, phone: '+57 301 889 4015', emergency: { name: 'Luis Londoño', phone: '+57 312 774 3098' }, arrived: null },
  { name: 'Santiago Muñoz', code: 'DV-5T6RB', people: 1, document: 'CC 1.017.223.550', age: 27, phone: '+57 314 665 0921', emergency: { name: 'Adriana Muñoz', phone: '+57 300 118 7462' }, arrived: '6:52 a. m.' },
  { name: 'Daniela Henao', code: 'DV-2K7NC', people: 1, document: 'CC 43.870.215', age: 38, phone: '+57 317 402 6683', emergency: { name: 'Jorge Henao', phone: '+57 305 931 2250' }, arrived: '6:55 a. m.' },
];
const DEPARTURE_CAPACITY = 12;
const bookedPeople = TRAVELERS.reduce((total, traveler) => total + traveler.people, 0);
const arrivedPeople = TRAVELERS.filter((traveler) => traveler.arrived).reduce((total, traveler) => total + traveler.people, 0);
const MISSING = '<span class="subtle" aria-hidden="true">—</span><span class="sr-only">Sin dato</span>';

const arrivalCell = (traveler) => (traveler.arrived
  ? `<div class="arrival"><span class="when">${icon('check-circle', 'sm')}Llegó ${traveler.arrived}</span><button class="btn btn-ghost btn-sm" type="button" aria-label="Deshacer la llegada de ${traveler.name}">Deshacer</button></div>`
  : `<button class="btn btn-secondary btn-sm" type="button" aria-label="Marcar llegada de ${traveler.name}">Marcar llegada</button>`);

const travelerRows = () => TRAVELERS.map((traveler, index) => {
  const companions = traveler.companions ?? [];
  const main = `<tr${companions.length ? ' class="has-companions"' : ''}>
<td><div class="who">${avatar(initialsOf(traveler.name), TONES[index % TONES.length], 'sm')}<div><b>${traveler.name}</b><small class="mono">${traveler.code}</small></div></div></td>
<td class="r">${traveler.people}</td>
<td class="hide-m nowrap">${traveler.document}</td>
<td class="r hide-m">${traveler.age}</td>
<td class="hide-m nowrap">${traveler.phone}</td>
<td class="hide-m contact"><span class="nowrap">${traveler.emergency.name}</span><small>${traveler.emergency.phone}</small></td>
<td>${badge('ok', 'Pagada')}</td>
<td>${arrivalCell(traveler)}</td>
</tr>`;
  const rows = companions.map((companion) => `<tr class="companion">
<td><span class="name">${companion.name}</span><small>Acompañante de ${traveler.name}</small></td>
<td class="r">${MISSING}</td>
<td class="hide-m nowrap">${companion.document}</td>
<td class="r hide-m">${companion.age}</td>
<td class="hide-m">${MISSING}</td>
<td class="hide-m">${MISSING}</td>
<td></td>
<td><span class="subtle">Llega con ${traveler.name.split(' ')[0]}</span></td>
</tr>`);
  return [main, ...rows].join('\n');
}).join('\n');

const departureActions = () => `<button class="btn btn-secondary" type="button">${icon('download')}Descargar CSV</button>
<button class="btn btn-secondary" type="button">${icon('download')}Descargar PDF</button>
<button class="btn btn-secondary" type="button">${icon('printer')}Imprimir manifiesto</button>
<button class="btn btn-danger" type="button" data-open="cancel-departure">${icon('ban')}Cancelar salida</button>`;

const departureSub = () => `<span>${icon('pin', 'sm')}Punto de encuentro: Estación Poblado del Metro</span>
<span>${icon('users', 'sm')}${bookedPeople} de ${DEPARTURE_CAPACITY} cupos</span>`;

const departureFigures = () => `<section class="card kpis" style="--n:4" aria-label="Cifras de la salida">
${kpi({ label: 'Viajeros', value: String(bookedPeople), note: `en ${TRAVELERS.length} reservas` })}
${kpi({ label: 'Llegaron', value: `${arrivedPeople}<span class="unit">de ${bookedPeople}</span>`, note: `${Math.round((arrivedPeople / bookedPeople) * 100)} % del grupo`, spark: `<div class="kpi-bar">${bar(Math.round((arrivedPeople / bookedPeople) * 100), `${arrivedPeople} de ${bookedPeople} viajeros llegaron`)}</div>` })}
${kpi({ label: 'Cupos libres', value: String(DEPARTURE_CAPACITY - bookedPeople), note: `de ${DEPARTURE_CAPACITY} cupos` })}
${kpi({ label: 'Recaudado', value: moneyBig(bookedPeople * PLAN.price), note: `${bookedPeople} × ${money(PLAN.price)}` })}
</section>`;

const travelerList = () => `<article class="card" aria-labelledby="list-title">
<header class="card-head">
<h2 class="card-title" id="list-title">Lista de viajeros <span class="count">${bookedPeople}</span></h2>
<div class="row wrap">
<div class="field search"><label class="sr-only" for="traveler-search">Buscar viajero</label><div class="input-wrap lead">${icon('search', 'sm')}<input class="input sm" id="traveler-search" type="search" placeholder="Buscar viajero"></div></div>
${seg([{ label: 'Todos', count: bookedPeople }, { label: 'Llegaron', count: arrivedPeople }, { label: 'Faltan', count: bookedPeople - arrivedPeople }], { label: 'Qué viajeros ver', size: 'sm' })}
</div>
</header>
<div class="table-wrap"><table class="table">
<thead><tr><th scope="col">Viajero</th><th scope="col" class="r">Personas</th><th scope="col" class="hide-m">Documento</th><th scope="col" class="r hide-m">Edad</th><th scope="col" class="hide-m">Contacto</th><th scope="col" class="hide-m">Emergencia</th><th scope="col">Estado</th><th scope="col">Llegada</th></tr></thead>
<tbody>
${travelerRows()}
</tbody></table></div>
<footer class="card-foot"><span>${TRAVELERS.length} reservas · ${bookedPeople} viajeros</span><span>${arrivedPeople} llegaron · ${bookedPeople - arrivedPeople} faltan</span></footer>
</article>`;

const cancelDialog = () => `<div id="cancel-departure" data-layer hidden>
<div class="scrim" data-close></div>
<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="cancel-title">
<div class="dialog-head"><h2 class="card-title" id="cancel-title">Cancelar salida</h2></div>
<div class="dialog-body">
<p class="muted">Esta salida tiene ${TRAVELERS.length} reservas con ${bookedPeople} viajeros.</p>
<div class="field"><label class="label" for="cancel-reason">Motivo (lo verán los viajeros)<span class="req" aria-hidden="true">*</span></label><textarea class="input" id="cancel-reason" data-autofocus required></textarea></div>
</div>
<div class="dialog-foot"><button class="btn btn-secondary" type="button" data-close>Volver</button><button class="btn btn-danger solid" type="button">Cancelar salida</button></div>
</div>
</div>`;

const departureBody = () => shell({
  active: 'planes',
  title: 'Salida',
  body: `${pageHead({ eyebrow: 'Salida', crumb: { href: `#/planes/${PLAN.id}`, label: PLAN.short }, title: 'Sábado 12 de diciembre · 7:00 a. m.', sub: departureSub(), actions: departureActions() })}
${departureFigures()}
${travelerList()}
${cancelDialog()}`,
});

export default {
  '11-plan.html': () => doc({ title: 'Página del plan', css, body: planBody() }),
  '12-salida.html': () => doc({ title: 'Salida', css, body: departureBody() }),
};
