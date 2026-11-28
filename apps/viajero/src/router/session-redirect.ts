import { ConsentState } from '@/features/legal/view-models/consent-view-model';

import { AppRoutes, encodeQueryComponent, decodeQueryComponent } from './routes';

/** Path y query de una ubicación interna (`/a/b?x=1#h`), sin depender del `URL` de React Native. */
function splitLocation(location: string): { path: string; query: string } {
  const withoutHash = location.split('#')[0] ?? '';
  const i = withoutHash.indexOf('?');
  return i < 0 ? { path: withoutHash, query: '' } : { path: withoutHash.slice(0, i), query: withoutHash.slice(i + 1) };
}

/** `uri.queryParameters[nombre]` de Dart (el primero, decodificado; `+` = espacio). */
function queryParam(query: string, name: string): string | null {
  for (const pair of query.split('&')) {
    if (pair === '') continue;
    const i = pair.indexOf('=');
    const key = decodeQueryComponent(i < 0 ? pair : pair.slice(0, i));
    if (key === name) return decodeQueryComponent(i < 0 ? '' : pair.slice(i + 1));
  }
  return null;
}

/**
 * Decide a dónde mandar al usuario según la sesión y el consentimiento (Ley 1581 de 2012).
 * Devuelve `null` si puede quedarse donde está. Es una función pura: el guard solo le pasa el
 * estado y la ubicación completa (con query). Port 1:1 de `sesion_redirect.dart`.
 *
 * Con sesión, mientras el consentimiento no esté **aceptado** (se está verificando, falta
 * aceptar, o la consulta falló y no se sabe) todo lleva a `/consentimiento?desde=<ubicación>`,
 * salvo los documentos legales: ninguna pantalla protegida se abre ni carga datos antes de
 * saberlo, y un fallo de red nunca deja entrar. Al quedar aceptado, quien está en
 * `/consentimiento` vuelve a `desde` (si es una ubicación interna segura) o al inicio.
 *
 * [holdAuthScreen] (D-l): la pantalla de acceso pidió una pausa para terminar su animación (el
 * abanico que se reúne al entrar). Mientras dura, nadie sale de ella aunque ya tenga sesión; al
 * soltarla, el guard decide como siempre. Así no se pasa por pantallas vacías.
 *
 * Recién creada la cuenta (`/registro` con sesión), mientras el consentimiento se **verifica** el
 * registro se queda donde está (T21): no es una pantalla protegida, sigue a la vista con «Crear
 * cuenta» cargando y, con la respuesta, va directo a «Completa tus datos» o a la autorización. Pasar
 * por el progreso de `/consentimiento` eran dos navegaciones, y al quedar aceptado esa pantalla se
 * cambiaba por el fondo vacío hasta que montaba la siguiente. La consulta no se salta: el trigger
 * `handle_new_user` guarda la autorización solo si la versión legal de la app coincide con la del
 * servidor, y si no, la omite sin error; el registro no puede saber cuál pasó. El login no hace lo
 * mismo: al soltar su pausa ya no tiene nada que mostrar (el abanico subió), así que si todavía se
 * verifica va al progreso del consentimiento.
 */
export function sessionRedirect({
  hasSession,
  consent,
  location,
  holdAuthScreen = false,
}: {
  hasSession: boolean;
  consent: ConsentState;
  location: string;
  holdAuthScreen?: boolean;
}): string | null {
  const { path, query } = splitLocation(location);
  const atLegal = path.startsWith(AppRoutes.legalPrefix);
  const atLogin = path === AppRoutes.login;
  const atSignUp = path === AppRoutes.signUp;
  const atConsent = path === AppRoutes.consent;

  // Sin sesión se entra o se crea la cuenta; «Completa tus datos» ya necesita la cuenta.
  if (!hasSession) return atLogin || atSignUp || atLegal ? null : AppRoutes.login;
  if (holdAuthScreen && isAuthScreen(path)) return null;
  if (atLegal) return null;

  if (consent === ConsentState.accepted) {
    if (atLogin) return AppRoutes.explore;
    // Recién creada la cuenta (D-j): el paso 2 del registro.
    if (atSignUp) return AppRoutes.travelerDetails;
    if (atConsent) return safeDestination(queryParam(query, 'desde')) ?? AppRoutes.explore;
    return null;
  }
  // Recién creada la cuenta: el registro espera a la vista la respuesta del consentimiento.
  if (atSignUp && consent === ConsentState.checking) return null;
  // Desde el registro, al aceptar se sigue con el paso 2 (no se vuelve al formulario de la cuenta).
  return atConsent ? null : AppRoutes.consentFrom(atSignUp ? AppRoutes.travelerDetails : location);
}

/** Pantallas de acceso: pueden pedir la pausa del guard (D-l). */
export function isAuthScreen(path: string): boolean {
  return path === AppRoutes.login || path === AppRoutes.signUp;
}

/**
 * Pantallas sin datos protegidos de las que el guard saca al usuario: las de acceso y el
 * consentimiento. Una vez a la vista, no pasan al fondo vacío cuando el guard las saca
 * (`StickyScreenLayout`): se quedan montadas hasta que la navegación las quita, y la pantalla
 * siguiente entra encima sin cuadros vacíos (D-l; el consentimiento, T21). Las protegidas sí se
 * cambian por el fondo vacío en ese mismo render: sin sesión o sin el consentimiento al día no
 * pueden seguir a la vista.
 *
 * El consentimiento es la sala de espera del guard: con la respuesta «aceptado», `isScreenVisible`
 * pasa a false (el redirect lo manda a `desde`) un render ANTES de que la navegación monte el
 * destino. Si en ese render se cambiara por el fondo vacío, quedarían commits sin ninguna pantalla.
 */
export function isStickyScreen(path: string): boolean {
  return isAuthScreen(path) || path === AppRoutes.consent;
}

/**
 * [desde] si es una ubicación interna a la que se puede volver; null si no. Viene de la URL, así
 * que no se confía en ella: debe empezar por `/` (no `//` ni `/\`, que el navegador toma como otro
 * sitio), no llevar esquema ni autoridad, poder decodificarse, y no ser `/login`, `/registro` ni
 * `/consentimiento` (pantallas de acceso o bucle).
 */
export function safeDestination(from: string | null | undefined): string | null {
  if (from == null || !from.startsWith('/') || from.startsWith('//')) return null;
  if (from.includes('\\')) return null;
  const { path, query } = splitLocation(from);
  // Empieza por «/» y no por «//»: no tiene esquema ni autoridad. Falta que «parsee».
  if (decodeQueryComponent(path) === null || decodeQueryComponent(query) === null) return null;
  if (path === AppRoutes.login || path === AppRoutes.signUp || path === AppRoutes.consent) return null;
  return from;
}

/**
 * La ubicación de una pantalla del stack a partir de su nombre de ruta de Expo Router y sus
 * parámetros (`plan/[id]` + `{id: 'p1'}` → `/plan/p1`; grupos `(tabs)` e `index` no suman).
 */
export function routeLocation(routeName: string, params: Record<string, unknown> = {}): string {
  const segments = routeName
    .split('/')
    .filter((s) => s !== '' && s !== 'index' && !/^\(.*\)$/.test(s))
    .map((s) => {
      const dynamic = /^\[(?:\.\.\.)?(.+)\]$/.exec(s);
      if (!dynamic) return s;
      const value = params[dynamic[1]!];
      const text = Array.isArray(value) ? value.join('/') : String(value ?? '');
      return encodeQueryComponent(text);
    });
  return `/${segments.join('/')}`;
}

/**
 * Si una pantalla del stack puede montarse: es lo mismo que «el redirect no la sacaría de su
 * ubicación». Con Expo Router el guard no corre ANTES de construir la pantalla (como el `redirect`
 * de go_router), así que cada pantalla se monta solo si esto es `true`; mientras tanto el guard
 * navega al destino. Así una pantalla protegida no se monta ni carga datos mientras el
 * consentimiento se verifica, está pendiente o falló (gotcha 3), tampoco las que quedan debajo en
 * el stack.
 */
export function isScreenVisible({
  hasSession,
  consent,
  routeName,
  params,
  holdAuthScreen = false,
}: {
  hasSession: boolean;
  consent: ConsentState;
  routeName: string;
  params?: Record<string, unknown>;
  holdAuthScreen?: boolean;
}): boolean {
  return sessionRedirect({ hasSession, consent, location: routeLocation(routeName, params), holdAuthScreen }) === null;
}
