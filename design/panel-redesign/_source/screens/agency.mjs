// Agencia: 17 reseñas y 18 perfil. Mismo patrón que el Resumen de referencia (screens/overview.mjs).
import {
  PLANS, REVIEWS, avatar, badge, doc, icon, pageHead, planById, seg, shell, stars,
} from '../kit.mjs';

const css = `
.select-wrap { width: 200px; }
.select-wrap .input { min-height: 36px; font-size: 13px; }
.sticky { position: sticky; top: 16px; }

/* Calificación general */
.score { display: flex; align-items: center; gap: 16px; }
.score-value { font-family: var(--font-display); font-size: 56px; line-height: 1; font-weight: 500; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.score-meta { display: flex; flex-direction: column; gap: 4px; }
.score-meta .stars svg { width: 16px; height: 16px; }
.score-meta span.total { font-size: 13px; color: var(--ink-2); }
.dist { display: flex; flex-direction: column; gap: 8px; }
.dist li { display: grid; grid-template-columns: 34px minmax(0, 1fr) 30px; align-items: center; gap: 10px; font-size: 13px; }
.dist .star-label { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; font-variant-numeric: tabular-nums; }
.dist .star-label svg.i { fill: var(--star); stroke: var(--star); width: 13px; height: 13px; }
.dist .count { text-align: right; color: var(--ink-2); font-variant-numeric: tabular-nums; }
.plan-avg { display: flex; flex-direction: column; }
.plan-avg li { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 13px; }
.plan-avg li:first-child { border-top: 0; padding-top: 0; }
.plan-avg .name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.plan-avg b { font-family: var(--font-display); font-weight: 600; font-size: 14px; font-variant-numeric: tabular-nums; }
.plan-avg .of { font-size: 12px; color: var(--ink-3); min-width: 26px; text-align: right; }

/* Lista de reseñas */
.rv-list > li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; padding: 16px 18px; border-top: 1px solid var(--line); }
.rv-head { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.rv-head b { font-size: 13.5px; }
.rv-meta { font-size: 12.5px; color: var(--ink-3); }
.rv-text { margin-top: 6px; font-size: 13.5px; color: var(--ink-2); line-height: 1.55; }
.rv-reply { margin-top: 12px; margin-left: 4px; padding: 10px 12px 12px 14px; background: var(--surface-2); border-left: 2px solid var(--line-strong); border-radius: 0 var(--r-sm) var(--r-sm) 0; }
.rv-reply-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px; font-size: 12.5px; font-weight: 600; }
.rv-reply-head span { display: inline-flex; align-items: center; gap: 6px; }
.rv-reply p { font-size: 13px; color: var(--ink-2); line-height: 1.5; }
.rv-form { margin-top: 12px; }
.rv-form textarea.input { min-height: 76px; }
.rv-actions { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
.rv-ask { margin-top: 10px; }

/* Perfil */
.profile-logo { width: 72px; height: 72px; font-family: var(--font-display); font-size: 26px; font-weight: 600; border-radius: 20px; }
.identity { display: flex; align-items: center; gap: 16px; padding-top: 18px; }
.identity h2 { font-family: var(--font-display); font-size: 20px; font-weight: 600; letter-spacing: -0.01em; }
.identity .city { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--ink-3); margin: 2px 0 8px; }
.profile-actions { padding: 14px 18px 16px; }
.card-note { justify-content: flex-start; align-items: flex-start; line-height: 1.45; }
.card-note svg.i { margin-top: 2px; }
.card-foot.end { justify-content: flex-end; }
@media (max-width: 760px) {
  .sticky { position: static; }
  .select-wrap { width: 100%; }
  .head-actions .select-wrap { flex: 1 1 100%; }
  .score-value { font-size: 48px; }
  .rv-list > li { padding: 14px; }
}
`;

/* ---------- 17 Reseñas ---------- */

// Distribución de las 124 reseñas; debe sumar el total que muestra el Resumen.
const DISTRIBUTION = [
  { stars: 5, count: 104 },
  { stars: 4, count: 13 },
  { stars: 3, count: 5 },
  { stars: 2, count: 1 },
  { stars: 1, count: 1 },
];
const TOTAL_REVIEWS = DISTRIBUTION.reduce((sum, row) => sum + row.count, 0);
if (TOTAL_REVIEWS !== 124) throw new Error(`La distribución suma ${TOTAL_REVIEWS}, no 124`);

// Reseñas de la lista: las del kit (dos sin responder) y otras ya respondidas.
const REVIEW_LIST = [
  ...REVIEWS,
  { name: 'Julián Cardona', initials: 'JC', tone: 'rose', plan: 'escapada', stars: 5, when: 'hace 2 semanas', text: 'Dormimos frente al embalse y el desayuno estuvo incluido. El transporte fue puntual los dos días y el guía conocía cada rincón.', reply: 'Gracias, Julián. Nos alegra que hayan disfrutado del hospedaje; los esperamos de nuevo.' },
];

const slug = (name) => name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const summary = () => `<div class="span-4 sticky">
<article class="card" aria-labelledby="summary-title">
<header class="card-head"><h2 class="card-title" id="summary-title">Calificación general</h2></header>
<div class="card-body stack" style="gap:18px">
<div class="score"><span class="score-value">4,8</span><div class="score-meta">${stars(4.8)}<span class="total">${TOTAL_REVIEWS} reseñas</span></div></div>
<ul class="dist" aria-label="Reseñas por calificación">
${DISTRIBUTION.map((row) => `<li><span class="star-label">${row.stars}${icon('star', 'xs')}<span class="sr-only"> estrellas</span></span><div class="meter" aria-hidden="true"><i style="--v:${Math.round((row.count / TOTAL_REVIEWS) * 100)}%"></i></div><span class="count">${row.count}</span></li>`).join('')}
</ul>
<hr class="divider">
<div>
<h3 class="section-title">Promedio por plan</h3>
<ul class="plan-avg">
${PLANS.filter((plan) => plan.reviews).map((plan) => `<li><span class="name">${plan.short}</span>${stars(plan.rating)}<b>${String(plan.rating).replace('.', ',')}</b><span class="of">${plan.reviews}</span></li>`).join('')}
</ul>
</div>
</div>
</article>
</div>`;

const replyBlock = (review) => `<div class="rv-reply">
<div class="rv-reply-head"><span>${icon('reply', 'xs')}Tu respuesta</span><button class="btn btn-ghost btn-sm" type="button">${icon('pencil')}Editar<span class="sr-only"> respuesta a ${review.name}</span></button></div>
<p>${review.reply}</p>
</div>`;

const replyForm = (review) => `<form class="rv-form" onsubmit="return false">
<div class="field"><label class="label" for="reply-${slug(review.name)}">Escribe tu respuesta</label><textarea class="input" id="reply-${slug(review.name)}"></textarea></div>
<div class="rv-actions"><button class="btn btn-primary btn-sm" type="submit">Publicar respuesta</button><button class="btn btn-ghost btn-sm" type="button">Cancelar</button></div>
</form>`;

const replyButton = (review) => `<div class="rv-ask"><button class="btn btn-secondary btn-sm" type="button">${icon('reply')}Responder<span class="sr-only"> a ${review.name}</span></button></div>`;

const reviewItem = (review, openName) => {
  let answer = replyBlock(review);
  if (!review.reply) answer = review.name === openName ? replyForm(review) : replyButton(review);
  return `<li>${avatar(review.initials, review.tone)}<div>
<div class="rv-head"><b>${review.name}</b>${stars(review.stars)}</div>
<p class="rv-meta">${planById(review.plan).short} · ${review.when}</p>
<p class="rv-text">${review.text}</p>
${answer}
</div></li>`;
};

const reviewList = () => {
  // La primera reseña sin responder queda abierta para escribir.
  const open = REVIEW_LIST.find((review) => !review.reply)?.name;
  return `<div class="span-8"><article class="card" aria-labelledby="reviews-title">
<header class="card-head"><h2 class="card-title" id="reviews-title">Reseñas <span class="count">${TOTAL_REVIEWS}</span></h2></header>
<ul class="rv-list">
${REVIEW_LIST.map((review) => reviewItem(review, open)).join('\n')}
</ul>
<footer class="card-foot"><span>Mostrando ${REVIEW_LIST.length} de ${TOTAL_REVIEWS} reseñas</span><button class="btn btn-secondary btn-sm" type="button">Cargar más reseñas</button></footer>
</article></div>`;
};

const reviewsActions = () => `<div class="input-wrap select-wrap"><label class="sr-only" for="plan-filter">Filtrar reseñas por plan</label><select class="input" id="plan-filter"><option>Todos los planes</option>${PLANS.filter((plan) => plan.reviews).map((plan) => `<option>${plan.short}</option>`).join('')}</select>${icon('chevron-down', 'sm end')}</div>
${seg(['Todas', { label: 'Sin responder', count: 2 }, 'Respondidas'], { label: 'Qué reseñas ver' })}`;

/* ---------- 18 Perfil ---------- */

const identity = () => `<article class="card" aria-labelledby="agency-name">
<div class="card-body">
<div class="identity">${avatar('EA', 'ink', 'profile-logo')}<div><h2 id="agency-name">EcoAndes Viajes</h2><p class="city">${icon('pin', 'xs')}Medellín</p>${badge('ok', 'Verificada RNT')}</div></div>
</div>
<div class="profile-actions"><button class="btn btn-secondary btn-sm" type="button">${icon('upload')}Cambiar logo</button></div>
<hr class="divider">
<div class="card-body" style="padding-top:16px"><dl class="kv">
<dt>RNT</dt><dd>85421</dd>
<dt>Vigente hasta</dt><dd>31 mar 2027</dd>
<dt>Matrícula mercantil</dt><dd>02345678-9</dd>
</dl></div>
<footer class="card-foot card-note">${icon('lock', 'sm')}<span>El RNT y la matrícula los revisa el equipo de Diverso; no se editan aquí.</span></footer>
</article>`;

const dataForm = () => `<article class="card" aria-labelledby="data-title">
<header class="card-head line"><h2 class="card-title" id="data-title">Datos de la agencia</h2></header>
<form onsubmit="return false">
<div class="card-body form-grid" style="padding-top:18px">
<div class="field"><label class="label" for="agency-name-input">Nombre de la agencia</label><input class="input" id="agency-name-input" value="EcoAndes Viajes" autocomplete="organization"></div>
<div class="field"><label class="label" for="agency-city">Ciudad</label><input class="input" id="agency-city" value="Medellín"></div>
<div class="field"><label class="label" for="agency-phone">Teléfono</label><span class="input-wrap lead">${icon('phone', 'sm')}<input class="input" id="agency-phone" type="tel" value="+57 604 444 2190" autocomplete="tel"></span></div>
<div class="field"><label class="label" for="agency-email">Correo de contacto</label><span class="input-wrap lead">${icon('mail', 'sm')}<input class="input" id="agency-email" type="email" value="contacto@ecoandes.co" autocomplete="email"></span></div>
<div class="field"><label class="label" for="agency-whatsapp">WhatsApp <span class="opt">opcional</span></label><span class="input-wrap lead">${icon('message', 'sm')}<input class="input" id="agency-whatsapp" type="tel" value="+57 300 555 0142" placeholder="+57…"></span></div>
<div class="field full"><label class="label" for="agency-description">Descripción</label><textarea class="input" id="agency-description" rows="4">Agencia de turismo de Medellín especializada en escapadas de un día y fines de semana por el oriente y el occidente de Antioquia: Guatapé, Río Claro y Santa Fe de Antioquia. Guías locales y grupos pequeños.</textarea></div>
</div>
<footer class="card-foot end"><button class="btn btn-primary" type="submit">Guardar cambios</button></footer>
</form>
</article>`;

export default {
  '17-resenas.html': () => doc({
    title: 'Reseñas',
    css,
    body: shell({
      active: 'resenas',
      title: 'Reseñas',
      body: `${pageHead({ title: 'Reseñas', actions: reviewsActions() })}
<section class="grid" aria-label="Reseñas de tus planes">
${summary()}
${reviewList()}
</section>`,
    }),
  }),
  '18-perfil.html': () => doc({
    title: 'Perfil de la agencia',
    css,
    body: shell({
      active: 'perfil',
      title: 'Perfil de la agencia',
      body: `${pageHead({ title: 'Perfil de la agencia', sub: 'Así te ven los viajeros en la app.' })}
<section class="grid" aria-label="Perfil">
<div class="span-4">${identity()}</div>
<div class="span-8">${dataForm()}</div>
</section>`,
    }),
  }),
};
