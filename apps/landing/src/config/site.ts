/**
 * CONFIGURACIÓN — lo único que hay que tocar para publicar.
 *
 * Cada constante dice entre paréntesis cómo se llama en el brief. Los componentes la importan, así que los valores
 * quedan escritos en el HTML estático al correr `npm run build`. Lo que sigue entre llaves, como `{FECHA}`, es un
 * marcador visible: la página lo muestra tal cual hasta que pongas el dato real.
 */

/**
 * (APK_URL) Enlace de descarga del APK. También es lo que codifica el código QR. Apunta a la última versión publicada
 * en GitHub Releases con el nombre fijo `diverso.apk`, así que no cambia al publicar una versión nueva.
 */
export const APK_URL = 'https://github.com/nuthelk/diverso-app-practicas/releases/latest/download/diverso.apk';

/** (VERSION) Versión de la app. */
export const VERSION = '1.0.2';

/**
 * (VERSION_CODE) Número de versión que compara la app (`android.versionCode` de `apps/viajero/app.json`): 1.0.0 = 1,
 * 1.0.1 = 2. Súbelo en cada APK nuevo; la app avisa cuando es mayor que el suyo. Se publica en `/version.json`.
 */
export const VERSION_CODE = 3;

/**
 * (MIN_VERSION_CODE) Versión más vieja que aún puede usarse. La app con un `versionCode` menor a este debe actualizar
 * y no puede posponerlo. Déjalo en 1 mientras ninguna versión publicada deba retirarse.
 */
export const MIN_VERSION_CODE = 1;

/** (NOTAS) Qué cambió en esta versión, en una o dos frases: es el texto del aviso de actualización en la app. */
export const RELEASE_NOTES =
  'La app vuelve a conectarse al servidor y, al abrirla, ya no aparece «Antes de continuar» mientras se comprueba que aceptaste los documentos legales.';

/** (TAMAÑO) Peso del APK en MB (34 674 527 bytes en la v1.0.2, como lo muestra Android). */
export const SIZE_MB = '34,7';

/** (FECHA) Fecha de publicación del APK. */
export const RELEASE_DATE = '11 de diciembre de 2026';

/** Misma fecha que `RELEASE_DATE` en ISO (AAAA-MM-DD), para `/version.json`. Cámbialas juntas. */
export const RELEASE_DATE_ISO = '2026-12-11';

/** (ANDROID_MIN) Requisito mínimo: el APK actual es solo arm64. */
export const ANDROID_MIN = 'Android 7.0 o superior (64 bits)';

/** (URL_PANEL) Panel de agencias; «Iniciar sesión» lleva aquí y el panel abre en su login. */
export const PANEL_URL = 'https://diverso-panel.vercel.app';

/** «Quiero publicar»: crear la cuenta de la agencia en el panel, que sigue con su inscripción y la verificación del RNT. */
export const SIGNUP_URL = `${PANEL_URL}/#/registro`;

/** Términos y condiciones para viajeros: los publica el panel en una página sin inicio de sesión. */
export const TERMS_URL = `${PANEL_URL}/#/legal/terminos-viajeros`;

/** Política de tratamiento de datos (Ley 1581 de 2012), la misma para viajeros y agencias. */
export const PRIVACY_URL = `${PANEL_URL}/#/legal/privacidad`;

/** Correo de contacto. Con `null` la página no muestra correo (ni en el pie ni en las preguntas frecuentes). */
export const CONTACT_EMAIL: string | null = null;

/**
 * (URL_SITIO) Dominio donde se publica la página, con https y sin barra final (p. ej. https://tu-dominio.co).
 * Mientras sea un marcador, `astro.config.mjs` no define `site` y la página no emite el canonical: la imagen de Open
 * Graph y la de Twitter exigen URL absoluta, así que ahí se ve el marcador.
 */
export const SITE_URL = 'https://diverso-landing.vercel.app';
