// Admin: 19 verificación de agencias. Lista a la izquierda y ficha de la agencia seleccionada a la derecha.
import {
  avatar, badge, doc, icon, money, pageHead, seg, shell,
} from '../kit.mjs';

const css = `
.search { width: 260px; }
.search .input { min-height: 36px; font-size: 13px; }
.who a { display: block; font-weight: 600; white-space: nowrap; }
.who a:hover { text-decoration: underline; text-underline-offset: 3px; }
.fiche-head { display: flex; align-items: center; gap: 12px; min-width: 0; }
.fiche-name { font-family: var(--font-display); font-size: 18px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.2; }
.fiche-city { font-size: 12.5px; color: var(--ink-3); }
.fiche-body { display: flex; flex-direction: column; gap: 16px; padding-top: 6px; }
.fiche-body .kv dd { overflow-wrap: anywhere; }
.fiche-text { font-size: 13.5px; color: var(--ink-2); line-height: 1.55; }
@media (max-width: 760px) {
  .search { width: 100%; }
  .head-actions .search { flex: 1 1 100%; }
  .fiche-head { flex-wrap: wrap; }
}
`;

// Agencias por verificar; la primera es la seleccionada.
const PENDING = [
  { initials: 'PP', tone: 'blue', name: 'Pueblos Patrimonio Travel', city: 'Jardín', rnt: '90118', sent: '8 dic 2026' },
  { initials: 'OA', tone: 'amber', name: 'Oeste Antioqueño Expediciones', city: 'Santa Fe de Antioquia', rnt: '91377', sent: '9 dic 2026' },
  { initials: 'AC', tone: 'green', name: 'Aventura Claro Expediciones', city: 'Puerto Triunfo', rnt: '88620', sent: '10 dic 2026' },
];

// Cuentas para dispersiones y anticipos de agencias ya verificadas.
const ADVANCES = [
  { initials: 'EA', tone: 'ink', name: 'EcoAndes Viajes', city: 'Medellín', account: 'Bancolombia ···· 4821', advance: 1200000 },
  { initials: 'CO', tone: 'rose', name: 'Cumbres de Oriente Tours', city: 'Rionegro', account: 'Davivienda ···· 7710', advance: 850000 },
  { initials: 'SN', tone: 'blue', name: 'Sendero Norte Viajes', city: 'Santa Rosa de Osos', account: '', advance: 0 },
];

const headActions = () => `<div class="input-wrap lead search">${icon('search', 'sm')}<label class="sr-only" for="agency-search">Buscar agencias</label><input class="input" id="agency-search" type="search" placeholder="Nombre, RNT o ciudad"></div>
${seg([
    { label: 'Por verificar', count: 3 },
    { label: 'RNT por renovar', count: 1 },
    { label: 'Verificadas', count: 12 },
    { label: 'Rechazadas', count: 2 },
    { label: 'Todas', count: 18 },
  ], { label: 'Qué agencias ver' })}`;

const queue = () => `<article class="card span-7" aria-labelledby="queue-title">
<header class="card-head"><h2 class="card-title" id="queue-title">Agencias <span class="count">${PENDING.length}</span></h2></header>
<div class="table-wrap"><table class="table">
<thead><tr><th scope="col">Agencia</th><th scope="col">RNT</th><th scope="col" class="hide-m">Enviada</th><th scope="col">Estado</th></tr></thead>
<tbody>
${PENDING.map((agency, index) => `<tr${index === 0 ? ' class="is-selected"' : ''}>
<td><div class="who">${avatar(agency.initials, agency.tone)}<div><a href="#/admin/${agency.rnt}"${index === 0 ? ' aria-current="true"' : ''}>${agency.name}</a><small>${agency.city}</small></div></div></td>
<td class="num">${agency.rnt}</td>
<td class="hide-m nowrap">${agency.sent}</td>
<td>${badge('warn', 'Por verificar')}</td>
</tr>`).join('\n')}
</tbody></table></div>
<footer class="pager"><span>${PENDING.length} agencias por verificar</span></footer>
</article>`;

const fiche = () => {
  const agency = PENDING[0];
  return `<article class="card span-5" aria-labelledby="fiche-name">
<header class="card-head"><div class="fiche-head">${avatar(agency.initials, agency.tone, 'lg')}<div><h2 class="fiche-name" id="fiche-name">${agency.name}</h2><p class="fiche-city">${agency.city}</p></div></div>${badge('warn', 'Por verificar')}</header>
<div class="card-body fiche-body">
<dl class="kv">
<dt>RNT</dt><dd>${agency.rnt}</dd>
<dt>Matrícula mercantil</dt><dd>03312456-1</dd>
<dt>Ciudad</dt><dd>${agency.city}</dd>
<dt>Teléfono</dt><dd>+57 604 845 3120</dd>
<dt>Correo</dt><dd>reservas@pueblospatrimonio.co</dd>
<dt>WhatsApp</dt><dd>+57 311 555 0190</dd>
<dt>Enviada</dt><dd>${agency.sent}</dd>
</dl>
<div><h3 class="section-title">Descripción</h3><p class="fiche-text">Recorridos por los pueblos patrimonio del suroeste: Jardín, Jericó y Támesis. Caminatas cortas, café de origen y alojamiento en fincas familiares, con guías de la región.</p></div>
<div class="field"><label class="label" for="rnt-valid-until">RNT vigente hasta</label><input class="input" id="rnt-valid-until" type="date" value="2027-05-15"></div>
<p class="notice">${icon('info', 'sm')}<span>Revisa el RNT en el Registro Nacional de Turismo antes de verificar.</span></p>
</div>
<footer class="card-foot"><button class="btn btn-danger" type="button">${icon('x')}Rechazar</button><button class="btn btn-primary" type="button">${icon('shield-check')}Verificar agencia</button></footer>
</article>`;
};

const advances = () => `<article class="card span-12" aria-labelledby="advances-title">
<header class="card-head"><h2 class="card-title" id="advances-title">Anticipos por agencia</h2></header>
<div class="table-wrap"><table class="table compact">
<thead><tr><th scope="col">Agencia</th><th scope="col">Cuenta para dispersiones</th><th scope="col" class="r">Anticipos</th></tr></thead>
<tbody>
${ADVANCES.map((agency) => `<tr>
<td><div class="who">${avatar(agency.initials, agency.tone, 'sm')}<b>${agency.name}</b></div></td>
<td>${agency.account || badge('warn', 'Sin cuenta')}</td>
<td class="r">${money(agency.advance)}</td>
</tr>`).join('\n')}
</tbody></table></div>
<footer class="pager"><span>Mostrando ${ADVANCES.length} de 12 agencias verificadas</span></footer>
</article>`;

export default {
  '19-admin-verificacion.html': () => doc({
    title: 'Verificación de agencias',
    css,
    body: shell({
      nav: 'admin',
      active: 'agencias',
      title: 'Verificación de agencias',
      body: `${pageHead({ title: 'Verificación de agencias', actions: headActions() })}
<section class="grid" aria-label="Agencias por verificar">
${queue()}
${fiche()}
</section>
<section class="grid" aria-label="Anticipos">
${advances()}
</section>`,
    }),
  }),
};
