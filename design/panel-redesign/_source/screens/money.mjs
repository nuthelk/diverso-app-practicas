// Dinero: 13 ventas, 14 estadísticas (oscuro), 15 liquidaciones y 16 cuenta para dispersiones.
// Las cifras comparten una sola historia: ventas pagadas de 30 días $ 9.504.000, comisión del 10 %,
// saldo = ventas − comisión, y la liquidación semanal pendiente de $ 2.315.400 que se paga el lunes 14 dic.
import {
  badge, doc, freshness, icon, kpi, meter, mockStates, money, moneyBig, pageHead, planById, seg, shell, sparkline, stars,
} from '../kit.mjs';

const COMMISSION_RATE = 0.1;
const commissionOf = (amount) => Math.round(amount * COMMISSION_RATE);
const netOf = (amount) => amount - commissionOf(amount);
const sum = (values) => values.reduce((total, value) => total + value, 0);
const percent = (part, whole) => Math.round((part / whole) * 100);
const decimal = (value) => String(value).replace('.', ',');

/** Falla al generar si una cifra deja de cuadrar con la historia compartida. */
const expectTotal = (name, actual, expected) => {
  if (actual !== expected) throw new Error(`${name}: ${actual} no cuadra con ${expected}`);
};

const css = `
.date-filter { display: inline-flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 500; color: var(--ink-3); }
.date-filter .input-wrap { width: 150px; }
.date-pair { display: inline-flex; align-items: center; gap: 12px; }
.plan-filter { width: 190px; }
.plan-link { font-weight: 500; display: inline-block; max-width: 230px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.plan-link:hover, .code-link:hover { text-decoration: underline; text-underline-offset: 3px; }
.code-link { font-weight: 600; }
.dash { color: var(--ink-3); }
.empty { display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 56px 18px 60px; text-align: center; border-top: 1px solid var(--line); }
.empty-icon { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; background: var(--sunken); color: var(--ink-2); }
.empty-title { font-size: 14.5px; font-weight: 600; }
.pager .row { gap: 4px; }

.chart-wrap { padding-top: 52px; }
.chart .bars { height: 240px; }
.chart .gridlines { opacity: 1; box-shadow: inset 0 1px 0 var(--line-strong);
  background: repeating-linear-gradient(to top, var(--line-strong) 0 1px, transparent 1px 60px); }
.plot { margin-left: 40px; position: relative; }
/* La etiqueta de la semana en curso se eleva sobre la barra más alta y se une a su barra con un hilo. */
.bars > .b.hi::before { content: ""; position: absolute; left: 50%; bottom: 100%; width: 1px; height: calc(var(--lift) + 10px); background: var(--edge); }
.bars > .b .tip { bottom: calc(100% + var(--lift) + 10px); box-shadow: 0 6px 14px -6px rgb(0 0 0 / 0.5); }
.bars > .b .tip.end { left: auto; right: 0; transform: none; }
.grid.fill > .card { display: flex; flex-direction: column; }
.grid.fill > .card > .card-body { flex: 1; }
.legend-list { display: grid; gap: 10px; flex: 1; min-width: 0; font-size: 13px; }
.legend-list li { display: grid; grid-template-columns: auto 1fr auto; gap: 8px; align-items: center; }
.legend-list i { width: 10px; height: 10px; border-radius: 3px; }
.legend-list .num b { font-weight: 600; }
.pay-body { display: flex; align-items: center; gap: 22px; padding-top: 6px; }
.card > .table-wrap:last-child { border-radius: 0 0 var(--r-lg) var(--r-lg); }
.donut b { font-family: var(--font-display); font-size: 22px; font-weight: 600; display: block; }
.donut small { font-size: 12px; color: var(--ink-3); }
.occupancy { display: grid; gap: 18px; }
.big-figure { font-family: var(--font-display); font-size: 40px; line-height: 1.1; font-weight: 500; letter-spacing: -0.015em; font-variant-numeric: tabular-nums; }
.big-figure .unit { font-size: 20px; color: var(--ink-3); margin-left: 3px; font-weight: 400; }
.rating-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dist { display: grid; gap: 7px; margin-top: 14px; }
.dist-row { display: grid; grid-template-columns: 30px 1fr 28px; gap: 10px; align-items: center; font-size: 12.5px; color: var(--ink-2); }
.dist-row > span:first-child { display: inline-flex; align-items: center; gap: 3px; }
.dist-row svg.i { color: var(--star); fill: currentColor; stroke: none; }
.dist-row .num { text-align: right; color: var(--ink); font-weight: 600; }
.cancel-list dt { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cancel-list { margin-top: 14px; }

.account-card { display: flex; align-items: center; gap: 12px; padding: 0 18px 18px; }
.account-icon { width: 40px; height: 40px; flex: none; display: grid; place-items: center; border-radius: 12px; background: var(--sunken); color: var(--ink-2); }
.account-card b { display: block; font-weight: 600; font-variant-numeric: tabular-nums; }
.account-card small { display: block; font-size: 12.5px; color: var(--ink-3); }

.detail-block { padding: 0 18px 14px; }
.detail-title { padding: 12px 18px 8px; border-top: 1px solid var(--line); font-size: 13px; font-weight: 600; }
.kv .total { font-size: 15px; }
.kv dd.total { font-family: var(--font-display); font-size: 18px; }
.table tfoot td { font-weight: 600; background: var(--surface-2); border-top: 1px solid var(--line); border-bottom: 0; }
.table tr.is-selected a { font-weight: 600; }

.steps { display: grid; gap: 0; padding: 0 18px 18px; }
.steps li { position: relative; display: grid; grid-template-columns: 28px 1fr; gap: 12px; padding-bottom: 18px; }
.steps li:last-child { padding-bottom: 0; }
.steps li:not(:last-child)::before { content: ""; position: absolute; left: 13.5px; top: 30px; bottom: 2px; width: 1px; background: var(--line-strong); }
.step-num { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; background: var(--sunken); color: var(--ink); font-family: var(--font-display); font-weight: 600; font-size: 13px; }
.steps h3 { font-size: 13.5px; font-weight: 600; margin-bottom: 2px; }
.steps p { font-size: 13px; color: var(--ink-2); }
.card-foot.end { justify-content: flex-end; }
`;

/* ---------- 13 · Ventas ---------- */

// Cada reserva guarda monto, no comisión: la comisión y el saldo se derivan con la misma regla del 10 %.
const SALES = [
  { code: 'DV-7Q4K2', plan: 'guatape', date: '11 dic', travelers: 3, amount: 495000, status: 'paid' },
  { code: 'DV-3M9XA', plan: 'rioclaro', date: '11 dic', travelers: 2, amount: 298000, status: 'paid' },
  { code: 'DV-K82PD', plan: 'escapada', date: '10 dic', travelers: 2, amount: 898000, status: 'paid' },
  { code: 'DV-9TW5H', plan: 'santafe', date: '10 dic', travelers: 4, amount: 540000, status: 'pending' },
  { code: 'DV-B6N1C', plan: 'guatape', date: '10 dic', travelers: 2, amount: 330000, status: 'paid' },
  { code: 'DV-5ZR8E', plan: 'guatape', date: '9 dic', travelers: 1, amount: 165000, status: 'cancelled' },
  { code: 'DV-H2L7V', plan: 'rioclaro', date: '9 dic', travelers: 4, amount: 596000, status: 'paid' },
  { code: 'DV-X4D6J', plan: 'santafe', date: '8 dic', travelers: 2, amount: 270000, status: 'paid' },
  { code: 'DV-Q1F3S', plan: 'escapada', date: '8 dic', travelers: 3, amount: 1347000, status: 'paid' },
  { code: 'DV-M7Y9G', plan: 'guatape', date: '7 dic', travelers: 5, amount: 825000, status: 'paid' },
  { code: 'DV-C8K2W', plan: 'rioclaro', date: '7 dic', travelers: 2, amount: 298000, status: 'pending' },
  { code: 'DV-P3C7M', plan: 'guatape', date: '6 dic', travelers: 2, amount: 330000, status: 'paid' },
];
const SALE_STATUS = {
  paid: { tone: 'ok', label: 'Pagada' },
  pending: { tone: 'warn', label: 'Pendiente de pago' },
  cancelled: { tone: 'bad', label: 'Cancelada' },
};

const PAID_SALES = 9504000;
const SALES_COUNT = 52;

/** Atributos de un bloque que solo se muestra en un estado del prototipo (`full` es el inicial). */
const when = (id) => `data-when="${id}"${id === 'full' ? '' : ' hidden'}`;

const dateFilters = (id, from, to) => `<span class="date-pair" ${when(id)}>
<label class="date-filter" for="from-${id}">Desde<span class="input-wrap lead">${icon('calendar', 'sm')}<input class="input sm" id="from-${id}" type="text" value="${from}"></span></label>
<label class="date-filter" for="to-${id}">Hasta<span class="input-wrap lead">${icon('calendar', 'sm')}<input class="input sm" id="to-${id}" type="text" value="${to}"></span></label>
</span>`;

const salesActions = () => `${dateFilters('full', '11 nov 2026', '11 dic 2026')}${dateFilters('empty', '1 dic 2026', '7 dic 2026')}
<span class="input-wrap plan-filter"><select class="input sm" aria-label="Plan">
<option>Todos los planes</option>
${['guatape', 'escapada', 'rioclaro', 'santafe', 'parapente'].map((id) => `<option>${planById(id).short}</option>`).join('')}
</select>${icon('chevron-down', 'sm end')}</span>
${seg(['Todas', 'Pagadas', 'Pendientes', 'Canceladas'], { label: 'Estado de la reserva' })}
${freshness()}`;

const salesFigures = (id, { paid, note }) => `<section class="card kpis" style="--n:3" aria-label="Cifras del período" ${when(id)}>
${kpi({ label: 'Ventas pagadas', value: moneyBig(paid), note })}
${kpi({ label: 'Comisión (10 %)', value: moneyBig(commissionOf(paid)), note: '10 % de las ventas pagadas' })}
${kpi({ label: 'Saldo a recibir', value: moneyBig(netOf(paid)), note: 'Ventas menos comisión' })}
</section>`;

const saleRow = (sale) => {
  const plan = planById(sale.plan);
  const status = SALE_STATUS[sale.status];
  const charged = sale.status === 'paid';
  const noCharge = '<span class="dash" aria-hidden="true">—</span><span class="sr-only">Sin cobro</span>';
  return `<tr>
<td><a class="mono code-link" href="#/ventas/${sale.code}">${sale.code}</a></td>
<td><a class="plan-link" href="#/planes/${sale.plan}">${plan.short}</a></td>
<td class="hide-m nowrap">${sale.date}</td>
<td class="r hide-m">${sale.travelers}</td>
<td class="r">${money(sale.amount)}</td>
<td class="r hide-m">${charged ? money(commissionOf(sale.amount)) : noCharge}</td>
<td class="r hide-m">${charged ? money(netOf(sale.amount)) : noCharge}</td>
<td>${badge(status.tone, status.label)}</td>
</tr>`;
};

const salesTable = () => `<article class="card" aria-labelledby="sales-title">
<header class="card-head"><h2 class="card-title" id="sales-title">Detalle por reserva</h2></header>
<div class="table-wrap" ${when('full')}><table class="table">
<caption class="sr-only">Reservas del período con monto, comisión y saldo</caption>
<thead><tr><th scope="col">Código</th><th scope="col">Plan</th><th scope="col" class="hide-m">Fecha</th><th scope="col" class="r hide-m">Viajeros</th><th scope="col" class="r">Monto</th><th scope="col" class="r hide-m">Comisión</th><th scope="col" class="r hide-m">Saldo</th><th scope="col">Estado</th></tr></thead>
<tbody>
${SALES.map(saleRow).join('')}
</tbody></table></div>
<footer class="pager" ${when('full')}><span>1–${SALES.length} de ${SALES_COUNT}</span><div class="row">
<button class="icon-btn sm" type="button" disabled aria-label="Página anterior">${icon('chevron-left', 'sm')}</button>
<button class="icon-btn sm" type="button" aria-label="Página siguiente">${icon('chevron-right', 'sm')}</button></div></footer>
<div class="empty" role="status" ${when('empty')}>
<span class="empty-icon" aria-hidden="true">${icon('search', 'lg')}</span>
<p class="empty-title">No hay ventas entre el 1 y el 7 de diciembre.</p>
<button class="btn btn-secondary btn-sm" type="button" data-state="full">Ver los últimos 30 días</button>
</div>
</article>`;

const salesBody = () => shell({
  active: 'ventas',
  title: 'Ventas',
  body: `${pageHead({ title: 'Ventas', actions: salesActions() })}
${salesFigures('full', { paid: PAID_SALES, note: `Del 11 nov al 11 dic de 2026 · ${SALES_COUNT} reservas` })}
${salesFigures('empty', { paid: 0, note: 'Del 1 al 7 dic de 2026 · 0 reservas' })}
${salesTable()}
${mockStates([{ id: 'full', label: 'Con ventas' }, { id: 'empty', label: 'Sin resultados' }], 'full')}`,
});

/* ---------- 14 · Estadísticas ---------- */

// Ingresos netos por semana (lunes a domingo). La semana del 30 nov es la liquidación pendiente
// y la del 7 dic sigue en curso; las 13 semanas suman los ingresos netos de 90 días.
const NET_INCOME = 24318000;
const WEEKS = [
  { label: '14 sep', net: 1760000 }, { label: '21 sep', net: 1915000 }, { label: '28 sep', net: 1840000 },
  { label: '5 oct', net: 2030000 }, { label: '12 oct', net: 2250000 }, { label: '19 oct', net: 1985000 },
  { label: '26 oct', net: 1880000 }, { label: '2 nov', net: 1682000 }, { label: '9 nov', net: 1480000 },
  { label: '16 nov', net: 1580000 }, { label: '23 nov', net: 1620000 }, { label: '30 nov', net: 2615400 },
  { label: '7 dic', net: 1680600, current: true },
];
expectTotal('Ingresos netos de 13 semanas', sum(WEEKS.map((week) => week.net)), NET_INCOME);

const AXIS_MAX = 2800000;
const AXIS_LABELS = ['$ 2,8 M', '$ 2,1 M', '$ 1,4 M', '$ 0,7 M', '0'];
const PAID_BOOKINGS = 62;

const PAYMENT_METHODS = [
  { label: 'Tarjeta', share: 42, bookings: 26 },
  { label: 'PSE', share: 27, bookings: 17 },
  { label: 'Nequi', share: 18, bookings: 11 },
  { label: 'Daviplata', share: 8, bookings: 5 },
  { label: 'Bancolombia', share: 5, bookings: 3 },
];
expectTotal('Métodos de pago', sum(PAYMENT_METHODS.map((method) => method.bookings)), PAID_BOOKINGS);
expectTotal('Porcentajes de pago', sum(PAYMENT_METHODS.map((method) => method.share)), 100);

// Cupos vendidos y ofrecidos por plan en 90 días; los vendidos suman los 144 viajeros y, por sus precios,
// dan los ingresos netos de arriba (bruto ≈ $ 26,7 M menos la comisión del 10 %).
const TRAVELERS = 144;
const OCCUPANCY = [
  { plan: 'guatape', sold: 54, capacity: 60 },
  { plan: 'rioclaro', sold: 44, capacity: 52 },
  { plan: 'santafe', sold: 30, capacity: 33 },
  { plan: 'escapada', sold: 16, capacity: 40 },
];
expectTotal('Viajeros por plan', sum(OCCUPANCY.map((row) => row.sold)), TRAVELERS);
const AVERAGE_OCCUPANCY = Math.round(sum(OCCUPANCY.map((row) => percent(row.sold, row.capacity))) / OCCUPANCY.length);

const CANCELLATIONS = [
  { plan: 'guatape', count: 1 },
  { plan: 'escapada', count: 1 },
];
const CANCELLED = sum(CANCELLATIONS.map((row) => row.count));

const RATINGS = [{ stars: 5, count: 40 }, { stars: 4, count: 6 }, { stars: 3, count: 2 }, { stars: 2, count: 0 }, { stars: 1, count: 0 }];
const REVIEW_COUNT = sum(RATINGS.map((row) => row.count));
const AVERAGE_RATING = Math.round((sum(RATINGS.map((row) => row.stars * row.count)) / REVIEW_COUNT) * 10) / 10;

const statsActions = () => `${seg(['7 días', '30 días', '90 días', 'Este año', 'Personalizado'], { label: 'Período', pressed: 2 })}
${freshness()}`;

const statsFigures = () => `<section class="card kpis" style="--n:5" aria-label="Cifras de los últimos 90 días">
${kpi({ label: 'Ingresos netos', value: moneyBig(NET_INCOME), delta: '12 %', note: 'vs. período anterior', spark: sparkline([5, 6, 5, 7, 8, 7, 6, 5, 5, 6, 6, 8, 7]) })}
${kpi({ label: 'Reservas pagadas', value: String(PAID_BOOKINGS), delta: '9 %', spark: sparkline([4, 5, 5, 6, 7, 6, 6, 5, 5, 6, 6, 8, 7]) })}
${kpi({ label: 'Viajeros', value: String(TRAVELERS), delta: '7 %', spark: sparkline([5, 6, 6, 7, 8, 7, 7, 6, 5, 6, 7, 8, 8]) })}
${kpi({ label: 'Ocupación promedio', value: `${AVERAGE_OCCUPANCY}<span class="unit">%</span>`, delta: '2 pts', direction: 'down', spark: sparkline([9, 9, 8, 9, 8, 8, 9, 8, 7, 8, 7, 8, 7]) })}
${kpi({ label: 'Calificación promedio', value: decimal(AVERAGE_RATING), note: `${REVIEW_COUNT} reseñas`, spark: sparkline([6, 6, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9]) })}
</section>`;

const weeklyChart = () => {
  const current = WEEKS.find((week) => week.current);
  // Cuánto sube la etiqueta sobre la barra actual (en % de su altura) para quedar encima de la barra más alta.
  const lift = (((Math.max(...WEEKS.map((week) => week.net)) - current.net) / current.net) * 100).toFixed(1);
  const summary = `Ingresos netos por semana de las últimas 13 semanas, entre ${money(Math.min(...WEEKS.map((week) => week.net)))} y ${money(Math.max(...WEEKS.map((week) => week.net)))}. La semana en curso, que empieza el ${current.label}, lleva ${money(current.net)}.`;
  return `<article class="card span-8" aria-labelledby="weekly-title">
<header class="card-head"><h2 class="card-title" id="weekly-title">Ingresos netos por semana</h2><span class="card-sub">Últimas 13 semanas</span></header>
<div class="card-body chart-wrap">
<div class="chart" role="img" aria-label="${summary}">
<div class="gridlines"></div>
<div class="y-axis">${AXIS_LABELS.map((label) => `<span>${label}</span>`).join('')}</div>
<div class="plot">
<div class="bars">${WEEKS.map((week) => `<div class="b${week.current ? ' hi' : ''}" style="--h:${((week.net / AXIS_MAX) * 100).toFixed(1)}%${week.current ? `;--lift:${lift}%` : ''}">${week.current ? `<span class="tip end"><b>${money(week.net)}</b>Semana del 7 al 13 dic · en curso</span>` : ''}</div>`).join('')}</div>
<div class="bars-axis">${WEEKS.map((week) => `<span>${week.label}</span>`).join('')}</div>
</div>
</div>
</div>
</article>`;
};

const paymentMethods = () => {
  let start = 0;
  const slices = PAYMENT_METHODS.map((method, index) => {
    const slice = `var(--c${index + 1}) ${start}% ${start + method.share}%`;
    start += method.share;
    return slice;
  });
  const summary = `Métodos de pago de ${PAID_BOOKINGS} reservas pagadas: ${PAYMENT_METHODS.map((method) => `${method.label} ${method.share} %`).join(', ')}.`;
  return `<article class="card span-4" aria-labelledby="methods-title">
<header class="card-head"><h2 class="card-title" id="methods-title">Métodos de pago</h2><span class="card-sub">Pagos por Wompi</span></header>
<div class="card-body pay-body">
<div class="donut" role="img" aria-label="${summary}" style="background:conic-gradient(${slices.join(', ')})"><div><b>${PAID_BOOKINGS}</b><small>reservas</small></div></div>
<ul class="legend-list">
${PAYMENT_METHODS.map((method, index) => `<li><i style="background:var(--c${index + 1})" aria-hidden="true"></i><span>${method.label}</span><span class="num"><b>${method.share} %</b></span></li>`).join('')}
</ul>
</div>
</article>`;
};

const occupancyByPlan = () => `<article class="card span-6" aria-labelledby="occupancy-title">
<header class="card-head"><h2 class="card-title" id="occupancy-title">Ocupación por plan</h2><span class="card-sub">Cupos vendidos de los ofrecidos</span></header>
<div class="card-body occupancy">
${OCCUPANCY.map((row) => `<div class="hbar"><span class="strong">${planById(row.plan).short}</span><span class="num"><b>${percent(row.sold, row.capacity)} %</b> <span class="subtle">· ${row.sold}/${row.capacity} cupos</span></span>${meter(row.sold, row.capacity, { large: true })}</div>`).join('')}
</div>
<footer class="card-foot"><span>Promedio de los ${OCCUPANCY.length} planes con salidas: ${AVERAGE_OCCUPANCY} %</span><span>Parapente San Félix no tiene salidas</span></footer>
</article>`;

const cancellations = () => `<article class="card span-3" aria-labelledby="cancel-title">
<header class="card-head"><h2 class="card-title" id="cancel-title">Cancelaciones</h2></header>
<div class="card-body">
<p class="big-figure">${decimal(((CANCELLED / PAID_BOOKINGS) * 100).toFixed(1))}<span class="unit">%</span></p>
<p class="muted">${CANCELLED} de ${PAID_BOOKINGS} reservas</p>
<dl class="kv cancel-list">
${CANCELLATIONS.map((row) => `<dt>${planById(row.plan).short}</dt><dd>${row.count}</dd>`).join('')}
</dl>
</div>
</article>`;

const ratings = () => `<article class="card span-3" aria-labelledby="ratings-title">
<header class="card-head"><h2 class="card-title" id="ratings-title">Calificaciones</h2></header>
<div class="card-body">
<div class="rating-head"><span class="big-figure">${decimal(AVERAGE_RATING)}</span><div>${stars(AVERAGE_RATING)}<p class="subtle" style="font-size:12px">${REVIEW_COUNT} reseñas</p></div></div>
<div class="dist" role="list" aria-label="Reseñas por calificación">
${RATINGS.map((row) => `<div class="dist-row" role="listitem"><span aria-hidden="true">${row.stars}${icon('star', 'xs')}</span><span class="sr-only">${row.stars} ${row.stars === 1 ? 'estrella' : 'estrellas'}:</span><div class="meter" aria-hidden="true"><i style="--v:${percent(row.count, REVIEW_COUNT)}%"></i></div><span class="num">${row.count}</span></div>`).join('')}
</div>
</div>
</article>`;

const statsBody = () => shell({
  active: 'estadisticas',
  title: 'Estadísticas',
  body: `${pageHead({ title: 'Estadísticas', actions: statsActions() })}
${statsFigures()}
<section class="grid stretch fill" aria-label="Ingresos y pagos">${weeklyChart()}${paymentMethods()}</section>
<section class="grid stretch fill" aria-label="Ocupación, cancelaciones y calificaciones">${occupancyByPlan()}${cancellations()}${ratings()}</section>`,
});

/* ---------- 15 · Liquidaciones ---------- */

// Liquidación semanal del 30 nov al 6 dic: las reservas pagadas suman el bruto del detalle.
const SETTLEMENT_ADVANCES = 300000;
const SETTLEMENT_SALES = [
  { code: 'DV-P3C7M', plan: 'guatape', amount: 330000 },
  { code: 'DV-8WJ2B', plan: 'escapada', amount: 449000 },
  { code: 'DV-T6Q9L', plan: 'rioclaro', amount: 447000 },
  { code: 'DV-D5V1X', plan: 'santafe', amount: 270000 },
  { code: 'DV-F9K4R', plan: 'guatape', amount: 330000 },
  { code: 'DV-N2Y8Z', plan: 'santafe', amount: 405000 },
  { code: 'DV-J7A3U', plan: 'santafe', amount: 405000 },
  { code: 'DV-W4E6T', plan: 'santafe', amount: 270000 },
];
const SETTLEMENT_GROSS = sum(SETTLEMENT_SALES.map((sale) => sale.amount));
const SETTLEMENT_NET = netOf(SETTLEMENT_GROSS);
const SETTLEMENT_PAYABLE = SETTLEMENT_NET - SETTLEMENT_ADVANCES;
expectTotal('A pagar de la liquidación semanal', SETTLEMENT_PAYABLE, 2315400);
expectTotal('Neto de la liquidación vs. semana del gráfico', SETTLEMENT_NET, WEEKS.find((week) => week.label === '30 nov').net);

const SETTLEMENTS = [
  { period: '30 nov – 6 dic', type: 'Semanal', net: SETTLEMENT_NET, payable: SETTLEMENT_PAYABLE, status: 'pending', selected: true },
  { period: '2 dic', type: 'Anticipo', net: SETTLEMENT_ADVANCES, payable: SETTLEMENT_ADVANCES, status: 'paid' },
  { period: '23 – 29 nov', type: 'Semanal', net: 1620000, payable: 1620000, status: 'paid' },
  { period: '16 – 22 nov', type: 'Semanal', net: 1580000, payable: 1580000, status: 'paid' },
  { period: '9 – 15 nov', type: 'Semanal', net: 1480000, payable: 1480000, status: 'paid' },
  { period: '2 – 8 nov', type: 'Semanal', net: 1682000, payable: 1682000, status: 'paid' },
  { period: '26 oct – 1 nov', type: 'Semanal', net: 1880000, payable: 1880000, status: 'paid' },
];
const SETTLEMENT_STATUS = { pending: { tone: 'warn', label: 'Pendiente' }, paid: { tone: 'ok', label: 'Dispersada' } };

const settlementFigures = () => `<section class="card span-8 kpis" style="--n:2" aria-label="Saldos de liquidación">
${kpi({ label: 'Pendiente de dispersar', value: moneyBig(SETTLEMENT_PAYABLE), note: 'Próximo pago: lunes 14 dic' })}
${kpi({ label: 'Dispersado (prueba)', value: moneyBig(18204900), note: 'Modo de prueba: sin dinero real' })}
</section>`;

const destinationAccount = () => `<article class="card span-4" aria-labelledby="destination-title">
<header class="card-head"><h2 class="card-title" id="destination-title">Cuenta de destino</h2><a class="link" href="#/cuenta-dispersiones">Cambiar cuenta</a></header>
<div class="account-card"><span class="account-icon" aria-hidden="true">${icon('bank')}</span><div><b>Bancolombia ···· 4821</b><small>EcoAndes Viajes SAS</small></div></div>
</article>`;

const settlementRow = (settlement) => {
  const status = SETTLEMENT_STATUS[settlement.status];
  return `<tr${settlement.selected ? ' class="is-selected"' : ''}>
<td><a href="#/liquidaciones/${settlement.period.replace(/\s|–/g, '')}"${settlement.selected ? ' aria-current="true"' : ''}>${settlement.period}</a></td>
<td class="hide-m">${settlement.type}</td>
<td class="r">${money(settlement.net)}</td>
<td class="r">${money(settlement.payable)}</td>
<td>${badge(status.tone, status.label)}</td>
</tr>`;
};

const settlementList = () => `<article class="card span-7" aria-labelledby="settlements-title">
<header class="card-head"><h2 class="card-title" id="settlements-title">Liquidaciones de la agencia</h2></header>
<div class="table-wrap"><table class="table">
<caption class="sr-only">Liquidaciones con periodo, tipo, neto, valor a pagar y estado</caption>
<thead><tr><th scope="col">Periodo</th><th scope="col" class="hide-m">Tipo</th><th scope="col" class="r">Neto</th><th scope="col" class="r">A pagar</th><th scope="col">Estado</th></tr></thead>
<tbody>
${SETTLEMENTS.map(settlementRow).join('')}
</tbody></table></div>
<footer class="pager"><span>1–${SETTLEMENTS.length} de 11</span><div class="row">
<button class="icon-btn sm" type="button" disabled aria-label="Página anterior">${icon('chevron-left', 'sm')}</button>
<button class="icon-btn sm" type="button" aria-label="Página siguiente">${icon('chevron-right', 'sm')}</button></div></footer>
</article>`;

const settlementDetail = () => `<article class="card span-5" aria-labelledby="detail-title">
<header class="card-head"><h2 class="card-title" id="detail-title">Liquidación semanal · 30 nov – 6 dic</h2>${badge('warn', 'Pendiente')}</header>
<div class="detail-block"><dl class="kv">
<dt>Bruto</dt><dd>${money(SETTLEMENT_GROSS)}</dd>
<dt>Comisión (10 %)</dt><dd>− ${money(commissionOf(SETTLEMENT_GROSS))}</dd>
<dt>Neto</dt><dd>${money(SETTLEMENT_NET)}</dd>
<dt>Anticipos ya entregados</dt><dd>− ${money(SETTLEMENT_ADVANCES)}</dd>
<dd class="sep" aria-hidden="true"></dd>
<dt class="total">A pagar (total)</dt><dd class="total">${money(SETTLEMENT_PAYABLE)}</dd>
</dl></div>
<h3 class="detail-title">Detalle por reserva</h3>
<div class="table-wrap"><table class="table compact">
<caption class="sr-only">Reservas pagadas incluidas en la liquidación</caption>
<thead><tr><th scope="col">Código</th><th scope="col">Plan</th><th scope="col" class="r">Monto</th><th scope="col" class="r">Saldo</th></tr></thead>
<tbody>
${SETTLEMENT_SALES.map((sale) => `<tr><td><a class="mono code-link" href="#/ventas/${sale.code}">${sale.code}</a></td><td><span class="plan-link">${planById(sale.plan).short}</span></td><td class="r">${money(sale.amount)}</td><td class="r">${money(netOf(sale.amount))}</td></tr>`).join('')}
</tbody>
<tfoot><tr><td colspan="2">Total · ${SETTLEMENT_SALES.length} reservas</td><td class="r">${money(SETTLEMENT_GROSS)}</td><td class="r">${money(SETTLEMENT_NET)}</td></tr></tfoot>
</table></div>
</article>`;

const settlementsBody = () => shell({
  active: 'liquidaciones',
  title: 'Liquidaciones',
  body: `${pageHead({ title: 'Liquidaciones', sub: 'Cada semana liquidamos tus ventas pagadas y dispersamos el saldo a tu cuenta.' })}
<section class="grid stretch" aria-label="Saldos y cuenta de destino">${settlementFigures()}${destinationAccount()}</section>
<section class="grid" aria-label="Liquidaciones y detalle">${settlementList()}${settlementDetail()}</section>`,
});

/* ---------- 16 · Cuenta para dispersiones ---------- */

const BANKS = ['Bancolombia', 'Davivienda', 'Banco de Bogotá', 'BBVA Colombia', 'Banco de Occidente', 'Banco Caja Social', 'Nequi', 'Daviplata'];
const PAYOUT_STEPS = [
  { title: 'Vendes', text: 'El viajero paga con Wompi: tarjeta, PSE, Nequi, Daviplata o Bancolombia.' },
  { title: 'Liquidamos', text: 'Cada semana sumamos tus ventas pagadas y descontamos la comisión del <span class="nowrap">10 %</span>.' },
  { title: 'Dispersamos', text: 'Enviamos el saldo a esta cuenta.' },
];

const accountForm = () => `<form class="card span-7" aria-labelledby="account-title">
<header class="card-head"><h2 class="card-title" id="account-title">Datos de la cuenta</h2></header>
<div class="card-body"><div class="form-grid">
<div class="field"><label class="label" for="bank">Banco</label><span class="input-wrap"><select class="input" id="bank">${BANKS.map((bank) => `<option${bank === 'Bancolombia' ? ' selected' : ''}>${bank}</option>`).join('')}</select>${icon('chevron-down', 'sm end')}</span></div>
<div class="field"><label class="label" for="account-number">Número de cuenta</label><input class="input num" id="account-number" type="text" inputmode="numeric" value="52410004821" aria-describedby="account-number-help"><p class="help" id="account-number-help">Solo números, sin guiones.</p></div>
<div class="field"><label class="label" for="holder">Titular</label><input class="input" id="holder" type="text" value="EcoAndes Viajes SAS"></div>
<div class="field"><label class="label" for="document">Número de documento</label><input class="input num" id="document" type="text" inputmode="numeric" value="901234567-8" aria-describedby="document-help"><p class="help" id="document-help">NIT o cédula del titular.</p></div>
</div></div>
<footer class="card-foot end"><button class="btn btn-secondary" type="button">Cancelar</button><button class="btn btn-primary" type="button">Guardar cuenta</button></footer>
</form>`;

const howWePay = () => `<div class="span-5 stack">
<article class="card" aria-labelledby="how-title">
<header class="card-head"><h2 class="card-title" id="how-title">Cómo te pagamos</h2></header>
<ol class="steps">
${PAYOUT_STEPS.map((step, index) => `<li><span class="step-num" aria-hidden="true">${index + 1}</span><div><h3>${step.title}</h3><p>${step.text}</p></div></li>`).join('')}
</ol>
</article>
<p class="notice warn" role="note">${icon('flask', 'sm')}<span>Modo de prueba: las dispersiones no mueven dinero real.</span></p>
</div>`;

const payoutAccountBody = () => shell({
  active: 'cuenta',
  title: 'Cuenta para dispersiones',
  body: `${pageHead({ title: 'Cuenta para dispersiones', sub: 'A esta cuenta enviamos el saldo de tus ventas.' })}
<section class="grid" aria-label="Cuenta y cómo te pagamos">${accountForm()}${howWePay()}</section>`,
});

export default {
  '13-ventas.html': () => doc({ title: 'Ventas', state: 'full', css, body: salesBody() }),
  '14-estadisticas.html': () => doc({ title: 'Estadísticas', theme: 'dark', css, body: statsBody() }),
  '15-liquidaciones.html': () => doc({ title: 'Liquidaciones', css, body: settlementsBody() }),
  '16-cuenta-dispersiones.html': () => doc({ title: 'Cuenta para dispersiones', css, body: payoutAccountBody() }),
};
