// Acceso: iniciar sesión, crear cuenta y registrar la agencia. Pantallas sin riel lateral.
import { avatar, badge, brandMark, doc, icon, mockStates, pageHead, seats, sprite, topo } from '../kit.mjs';

const css = `
/* Esqueleto de acceso: formulario a la izquierda y panel de marca a la derecha */
.auth { display: grid; grid-template-columns: minmax(0, 44fr) minmax(0, 56fr); min-height: 100vh; }
.auth-col { display: flex; flex-direction: column; min-width: 0; padding: 28px 48px 24px; }
.auth-top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.auth-brand { display: flex; align-items: center; gap: 10px; line-height: 1.15; }
.auth-brand b { display: block; font-family: var(--font-display); font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
.auth-brand small { font-size: 12px; color: var(--ink-3); }
.auth-main { flex: 1; width: 100%; max-width: 380px; margin: 0 auto; padding: 32px 0; display: flex; flex-direction: column; justify-content: center; }
.auth-title { font-family: var(--font-display); font-size: 32px; line-height: 1.1; font-weight: 600; letter-spacing: -0.02em; }
.auth-lead { margin-top: 8px; font-size: 14.5px; color: var(--ink-2); }
.auth-lead b { color: var(--ink); font-weight: 600; }
.auth-form { display: flex; flex-direction: column; gap: 16px; margin-top: 28px; }
.auth-form .btn { margin-top: 4px; }
.auth-switch { margin-top: 20px; text-align: center; font-size: 13.5px; color: var(--ink-2); }
.auth-foot { display: flex; align-items: center; justify-content: space-between; gap: 6px 12px; flex-wrap: wrap; font-size: 12.5px; color: var(--ink-3); }
.auth-foot a:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
.auth-sent-icon { width: 56px; height: 56px; display: grid; place-items: center; margin-bottom: 20px; border-radius: 50%; background: var(--sunken); color: var(--ink); }
.auth-sent-icon svg.i { width: 24px; height: 24px; }
.auth-sent .btn { margin-top: 28px; }
.input-wrap.has-end .input { padding-right: 44px; }

/* Panel de marca: reutiliza el fondo y las curvas de .hero */
.auth-aside { margin: 16px; padding: 48px 56px; border-radius: 28px; gap: 0; justify-content: flex-end; }
.aside-title { font-family: var(--font-display); font-size: 44px; line-height: 1.05; font-weight: 600; letter-spacing: -0.02em; max-width: 14ch; text-wrap: balance; }
.benefits { display: grid; gap: 14px; margin-top: 32px; }
.benefits li { display: flex; align-items: center; gap: 14px; font-size: 15px; }
.benefit-icon {
  width: 36px; height: 36px; flex: none; display: grid; place-items: center; border-radius: 10px;
  border: 1px solid var(--hero-line); background: color-mix(in srgb, var(--on-hero) 8%, transparent);
}
.sample {
  position: absolute; top: 48px; right: 48px; width: 288px; padding: 16px; display: grid; gap: 14px;
  border-radius: var(--r-lg); border: 1px solid var(--line); background: var(--surface); color: var(--ink); box-shadow: var(--shadow-pop);
}
.sample .badge { position: absolute; top: -11px; right: 16px; background: var(--surface); color: var(--ink-2); }
.sample-row { display: flex; align-items: center; gap: 12px; }
.sample-title { font-size: 13.5px; font-weight: 600; }
.sample-meta { display: flex; align-items: center; gap: 5px; margin-top: 2px; font-size: 12.5px; color: var(--ink-3); }

/* Pasos numerados: en el panel de marca (sobre --hero) y en el registro de la agencia */
.steps { --step-edge: var(--line-strong); --step-ink: var(--ink); --step-sub: var(--ink-3); --step-line: var(--line-strong); }
.steps li { position: relative; display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 0 14px; padding-bottom: 24px; }
.steps li:last-child { padding-bottom: 0; }
.steps li:not(:last-child)::after { content: ""; position: absolute; left: 15px; top: 36px; bottom: 6px; width: 1px; background: var(--step-line); }
.step-n {
  width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%;
  border: 1px solid var(--step-edge); font-family: var(--font-display); font-size: 14px; font-weight: 600; color: var(--step-ink);
}
.steps li[aria-current="step"] .step-n { background: var(--primary); border-color: var(--primary); color: var(--on-primary); }
.steps b { display: block; padding-top: 4px; font-size: 14.5px; font-weight: 600; color: var(--step-ink); }
.steps p { margin-top: 2px; font-size: 13px; color: var(--step-sub); }
.auth-aside .steps { --step-edge: var(--on-hero-2); --step-ink: var(--on-hero); --step-sub: var(--on-hero-2); --step-line: var(--hero-line); margin-top: 32px; }
.auth-aside .steps li { padding-bottom: 28px; }
.auth-aside .steps b { font-size: 17px; }
.auth-aside .steps p { font-size: 14px; }

/* Registro de la agencia: barra superior + pasos fijos + formulario */
.onb-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 32px; border-bottom: 1px solid var(--line); background: var(--surface); }
.onb-bar .tools { display: flex; align-items: center; gap: 12px; }
.onb-user { display: flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 600; }
.onb { width: 100%; max-width: 1080px; margin: 0 auto; padding: 28px 32px 32px; display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 48px; align-items: start; }
.onb-steps { position: sticky; top: 32px; padding-top: 6px; }
.onb-content { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.form-section { padding: 18px 24px 20px; }
.form-section + .form-section { border-top: 1px solid var(--line); }
.form-title { margin-bottom: 14px; font-size: 14.5px; font-weight: 600; }
.checks { display: grid; gap: 12px; }
.onb-card .card-foot { padding: 14px 24px; }
.onb-card textarea.input { min-height: 64px; }

@media (max-width: 900px) {
  .auth { grid-template-columns: minmax(0, 1fr); }
  .auth-aside { display: none; }
  .auth-col { padding: 20px 20px 20px; }
}
@media (max-width: 860px) {
  .onb-bar { padding: 12px 16px; }
  .onb { grid-template-columns: minmax(0, 1fr); gap: 24px; padding: 24px 16px 40px; }
  .onb-steps { position: static; }
}
@media (max-width: 560px) {
  .onb-user span { display: none; }
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  .card-foot { flex-direction: column; align-items: stretch; }
}
`;

/* ---------- Utilidades de la pantalla ---------- */

// Visible solo en los estados indicados; app.js lo conmuta en vivo y aquí se resuelve el estado inicial.
const when = (ids, current) => `data-when="${ids.join(' ')}"${ids.includes(current) ? '' : ' hidden'}`;

const labelOf = (text, { required = false, optional = false } = {}) => `<span>${text}${required ? '<span class="req" aria-hidden="true">*</span>' : ''}</span>${optional ? '<span class="opt">Opcional</span>' : ''}`;

/** Campo con etiqueta, icono inicial opcional, botón para mostrar la contraseña, ayuda o error. */
const field = ({ id, label, type = 'text', value = '', placeholder = '', lead = '', autocomplete = '', required = false, optional = false, help = '', error = '', reveal = false, multiline = false, full = false }) => {
  const describedBy = error ? `${id}-error` : help ? `${id}-help` : '';
  const attributes = `class="input${error ? ' invalid' : ''}" id="${id}"${autocomplete ? ` autocomplete="${autocomplete}"` : ''}${placeholder ? ` placeholder="${placeholder}"` : ''}${required ? ' required' : ''}${error ? ' aria-invalid="true"' : ''}${describedBy ? ` aria-describedby="${describedBy}"` : ''}`;
  const control = multiline ? `<textarea ${attributes} rows="2">${value}</textarea>` : `<input ${attributes} type="${type}"${value ? ` value="${value}"` : ''}>`;
  const revealButton = reveal ? `<button class="icon-btn ghost sm end-btn" type="button" data-reveal="${id}" aria-label="Mostrar contraseña">${icon('eye', 'sm')}</button>` : '';
  const wrapped = lead ? `<span class="input-wrap lead${reveal ? ' has-end' : ''}">${icon(lead, 'sm')}${control}${revealButton}</span>` : control;
  return `<div class="field${full ? ' full' : ''}">
<label class="label" for="${id}">${labelOf(label, { required, optional })}</label>
${wrapped}
${error ? `<p class="err" id="${id}-error" role="alert">${icon('alert', 'xs')}<span>${error}</span></p>` : help ? `<p class="help" id="${id}-help">${help}</p>` : ''}
</div>`;
};

const themeButton = `<button class="icon-btn" type="button" data-theme-cycle aria-label="Cambiar a modo oscuro">${icon('sun')}</button>`;

const brand = `<div class="auth-brand">${brandMark()}<span><b>Diverso</b><small>Panel de agencias</small></span></div>`;

const legalFoot = `<footer class="auth-foot"><span>© Diverso · Turismo de Antioquia</span><a href="#/legal">Términos y privacidad</a></footer>`;

const STEPS = [
  { title: 'Registra tus datos', text: 'Nombre, RNT y matrícula mercantil de tu agencia.' },
  { title: 'Verificamos', text: 'Revisamos tu RNT y te avisamos por correo.' },
  { title: 'Publica y vende', text: 'Crea planes con fechas y cupos, y recibe pagos.' },
];

const steps = ({ current = -1, label }) => `<ol class="steps" aria-label="${label}">
${STEPS.map((step, index) => `<li${index === current ? ' aria-current="step"' : ''}><span class="step-n" aria-hidden="true">${index + 1}</span><div><b>${step.title}</b><p>${step.text}</p></div></li>`).join('\n')}
</ol>`;

/** Marco de acceso: columna del formulario + panel de marca. */
const authLayout = ({ main, aside }) => `<a class="skip" href="#contenido">Saltar al contenido</a>${sprite}
<div class="auth">
<div class="auth-col">
<header class="auth-top">${brand}${themeButton}</header>
<main class="auth-main" id="contenido">
${main}
</main>
${legalFoot}
</div>
${aside}
</div>`;

/* ---------- 02 · Iniciar sesión ---------- */

const LOGIN_STATES = [
  { id: 'normal', label: 'Normal' },
  { id: 'error', label: 'Error' },
  { id: 'loading', label: 'Entrando' },
];

// Una copia del formulario por estado: en «Error» y «Entrando» los campos conservan lo escrito.
const loginForm = (variant, current) => {
  const filled = variant !== 'normal';
  const loading = variant === 'loading';
  return `<form class="auth-form" aria-labelledby="login-title" onsubmit="return false" ${when([variant], current)}${loading ? ' aria-busy="true"' : ''}>
${variant === 'error' ? `<p class="notice bad" role="alert">${icon('alert', 'sm')}<span>Correo o contraseña incorrectos, o no hay conexión. Intenta de nuevo.</span></p>` : ''}
${field({ id: `login-${variant}-email`, label: 'Correo de la agencia', type: 'email', lead: 'mail', placeholder: 'tucorreo@agencia.com', autocomplete: 'email', required: true, value: filled ? 'contacto@ecoandes.co' : '' })}
${field({ id: `login-${variant}-password`, label: 'Contraseña', type: 'password', lead: 'lock', autocomplete: 'current-password', required: true, reveal: true, value: filled ? 'clave-de-ejemplo' : '' })}
${loading ? '<button class="btn btn-primary btn-lg btn-block" type="submit" disabled aria-busy="true">Entrando…</button>' : '<button class="btn btn-primary btn-lg btn-block" type="submit">Entrar</button>'}
</form>`;
};

const BENEFITS = [
  { icon: 'shield-check', text: 'Sello «Verificada RNT» en tus planes' },
  { icon: 'calendar', text: 'Cupos por fecha en tiempo real, sin sobreventa' },
  { icon: 'wallet', text: 'Conciliación clara de tu comisión y del saldo a dispersar' },
];

const loginAside = () => `<aside class="hero auth-aside" aria-labelledby="login-pitch">
${topo({ width: 774, height: 868, seed: 21, peaks: [{ x: 600, y: 230, r0: 18, rings: 15, step: 27, highlight: [4, 10] }, { x: 90, y: 790, r0: 26, rings: 9, step: 30, highlight: [5] }, { x: 700, y: 680, r0: 12, rings: 6, step: 22 }] })}
<div class="sample" role="group" aria-label="Ejemplo de una salida en el panel">
${badge('outline', 'Ejemplo')}
<div class="sample-row"><span class="datebox" aria-hidden="true"><small>sáb</small><b>12</b></span>
<div><p class="sample-title">Guatapé y Piedra del Peñol</p><p class="sample-meta">${icon('clock', 'xs')}sáb 12 dic · 7:00 a. m.</p></div></div>
${seats(9, 12)}
</div>
<h2 class="aside-title" id="login-pitch">Vende Antioquia al viajero correcto</h2>
<ul class="benefits">
${BENEFITS.map((benefit) => `<li><span class="benefit-icon" aria-hidden="true">${icon(benefit.icon)}</span>${benefit.text}</li>`).join('\n')}
</ul>
</aside>`;

const loginPage = (current) => authLayout({
  main: `<h1 class="auth-title" id="login-title">Entra a tu panel</h1>
<p class="auth-lead">Publica planes, gestiona cupos y concilia tus pagos.</p>
${LOGIN_STATES.map(({ id }) => loginForm(id, current)).join('\n')}
<p class="auth-switch">¿Tu agencia aún no tiene cuenta? <a class="link" href="#/registro">Créala aquí</a></p>`,
  aside: loginAside(),
}) + mockStates(LOGIN_STATES, current);

/* ---------- 03 · Crear cuenta ---------- */

const SIGNUP_STATES = [
  { id: 'form', label: 'Formulario' },
  { id: 'taken', label: 'Correo ya registrado' },
  { id: 'sent', label: 'Correo enviado' },
];
const SIGNUP_FORM_STATES = ['form', 'taken'];

const signupForm = (variant, current) => {
  const taken = variant === 'taken';
  return `<form class="auth-form" aria-labelledby="signup-title" onsubmit="return false" ${when([variant], current)}>
${field({ id: `signup-${variant}-name`, label: 'Tu nombre', lead: 'user', placeholder: 'Nombre y apellido', autocomplete: 'name', required: true, value: taken ? 'Mariana Ruiz' : '' })}
${field({ id: `signup-${variant}-email`, label: 'Correo de la agencia', type: 'email', lead: 'mail', placeholder: 'tucorreo@agencia.com', autocomplete: 'email', required: true, value: taken ? 'contacto@ecoandes.co' : '', error: taken ? 'Ese correo ya tiene una cuenta. <a class="link" href="#/login">Inicia sesión</a>' : '' })}
${field({ id: `signup-${variant}-password`, label: 'Contraseña', type: 'password', lead: 'lock', autocomplete: 'new-password', required: true, reveal: true, help: 'Mínimo 6 caracteres.', value: taken ? 'clave-de-ejemplo' : '' })}
<button class="btn btn-primary btn-lg btn-block" type="submit">Crear cuenta</button>
</form>`;
};

const signupAside = () => `<aside class="hero auth-aside" aria-labelledby="signup-pitch">
${topo({ width: 774, height: 868, seed: 34, peaks: [{ x: 150, y: 200, r0: 20, rings: 14, step: 28, highlight: [3, 9] }, { x: 640, y: 720, r0: 24, rings: 10, step: 30, highlight: [6] }] })}
<h2 class="aside-title" id="signup-pitch">Así empiezas a vender</h2>
${steps({ label: 'Pasos para empezar a vender' })}
</aside>`;

const signupPage = (current) => authLayout({
  main: `<div class="auth-sent-icon" ${when(['sent'], current)} aria-hidden="true">${icon('mail')}</div>
<h1 class="auth-title" id="signup-title"><span ${when(SIGNUP_FORM_STATES, current)}>Crea la cuenta de tu agencia</span><span ${when(['sent'], current)}>Revisa tu correo</span></h1>
<p class="auth-lead"><span ${when(SIGNUP_FORM_STATES, current)}>Primero tu cuenta; después registras tu agencia y la verificamos.</span><span ${when(['sent'], current)}>Te enviamos un enlace de confirmación a <b>contacto@ecoandes.co</b>. Ábrelo para activar tu cuenta.</span></p>
${SIGNUP_FORM_STATES.map((id) => signupForm(id, current)).join('\n')}
<p class="auth-switch" ${when(SIGNUP_FORM_STATES, current)}>¿Ya tienes cuenta? <a class="link" href="#/login">Inicia sesión</a></p>
<div class="auth-sent" ${when(['sent'], current)}><a class="btn btn-secondary btn-lg btn-block" href="#/login">Volver a iniciar sesión</a></div>`,
  aside: signupAside(),
}) + mockStates(SIGNUP_STATES, current);

/* ---------- 04 · Registrar la agencia ---------- */

const ONBOARDING_STATES = [
  { id: 'form', label: 'Formulario' },
  { id: 'missing', label: 'Faltan datos' },
];

const agreement = (id, text, checked) => `<label class="check" for="${id}"><input type="checkbox" id="${id}"${checked ? ' checked' : ''} required><span>${text}</span></label>`;

// Una copia por estado: en «Faltan datos» lo demás está completo y solo RNT y Ciudad marcan error.
const agencyForm = (variant, current) => {
  const missing = variant === 'missing';
  const id = (name) => `agency-${variant}-${name}`;
  const section = (name, title, content) => `<section class="form-section" aria-labelledby="${id(name)}-title"><h2 class="form-title" id="${id(name)}-title">${title}</h2>${content}</section>`;
  return `<div class="stack" ${when([variant], current)}>
${missing ? `<p class="notice bad" role="alert">${icon('alert', 'sm')}<span>Para enviar falta completar <b>Número de RNT</b> y <b>Ciudad</b>.</span></p>` : ''}
<form class="card onb-card" aria-label="Datos de la agencia" onsubmit="return false">
${section('legal', 'Datos legales', `<div class="form-grid">
${field({ id: id('name'), label: 'Nombre de la agencia', autocomplete: 'organization', required: true, full: true, value: missing ? 'EcoAndes Viajes' : '' })}
${field({ id: id('rnt'), label: 'Número de RNT', placeholder: 'Ej. 85421', required: true, help: 'De 4 a 8 dígitos.', error: missing ? 'Escribe el número de RNT, de 4 a 8 dígitos.' : '' })}
${field({ id: id('registry'), label: 'Matrícula mercantil', placeholder: 'Ej. 02345678-9', required: true, value: missing ? '02345678-9' : '' })}
</div>`)}
${section('contact', 'Contacto', `<div class="form-grid">
${field({ id: id('city'), label: 'Ciudad', autocomplete: 'address-level2', required: true, error: missing ? 'Escribe la ciudad de tu agencia.' : '' })}
${field({ id: id('phone'), label: 'Teléfono', type: 'tel', autocomplete: 'tel', required: true, value: missing ? '604 444 2310' : '' })}
${field({ id: id('email'), label: 'Correo de contacto', type: 'email', autocomplete: 'email', required: true, value: missing ? 'contacto@ecoandes.co' : '' })}
${field({ id: id('whatsapp'), label: 'WhatsApp', type: 'tel', placeholder: '+57…', optional: true, value: missing ? '+57 300 555 0142' : '' })}
</div>`)}
${section('profile', 'Presentación', field({ id: id('about'), label: 'Descripción', optional: true, multiline: true, value: missing ? 'Operador de turismo de naturaleza y cultura en el oriente y el occidente antioqueño.' : '' }))}
<div class="form-section checks">
${agreement(id('privacy'), 'Acepto la <a href="#/legal/privacidad">Política de privacidad</a> y el tratamiento de mis datos.', missing)}
${agreement(id('terms'), 'Acepto los <a href="#/legal/terminos">Términos y condiciones</a> para agencias.', missing)}
</div>
<footer class="card-foot"><span>Te avisaremos por correo cuando verifiquemos tu agencia.</span><button class="btn btn-primary" type="submit">Enviar a verificación</button></footer>
</form>
</div>`;
};

const onboardingPage = (current) => `<a class="skip" href="#contenido">Saltar al contenido</a>${sprite}
<header class="onb-bar">${brand}<div class="tools">${themeButton}<span class="onb-user">${avatar('MR', 'ink', 'sm')}<span>Mariana Ruiz</span></span><button class="btn btn-ghost btn-sm" type="button">${icon('logout')}Cerrar sesión</button></div></header>
<main class="onb" id="contenido">
<aside class="onb-steps" aria-label="Pasos del registro">${steps({ current: 0, label: 'Pasos para vender en Diverso' })}</aside>
<div class="onb-content">
${pageHead({ title: 'Registra tu agencia', sub: 'Completa los datos de tu agencia. Con el RNT vigente verificamos que puedes vender planes turísticos.' })}
${ONBOARDING_STATES.map(({ id }) => agencyForm(id, current)).join('\n')}
</div>
</main>${mockStates(ONBOARDING_STATES, current)}`;

export default {
  '02-login.html': () => doc({ title: 'Iniciar sesión', state: 'normal', css, body: loginPage('normal') }),
  '03-registro.html': () => doc({ title: 'Crear cuenta', state: 'form', css, body: signupPage('form') }),
  '04-onboarding.html': () => doc({ title: 'Registrar la agencia', state: 'form', css, body: onboardingPage('form') }),
};
