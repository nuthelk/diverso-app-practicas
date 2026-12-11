/**
 * CONFIGURACIÓN — lo único que hay que tocar para publicar.
 *
 * Cada constante dice entre paréntesis cómo se llama en el brief. Los componentes la importan, así que los valores
 * quedan escritos en el HTML estático al correr `npm run build`. Lo que sigue entre llaves, como `{FECHA}`, es un
 * marcador visible: la página lo muestra tal cual hasta que pongas el dato real.
 */

/** (APK_URL) Enlace de descarga del APK. También es lo que codifica el código QR. */
export const APK_URL = '{APK_URL}';

/** (VERSION) Versión de la app. */
export const VERSION = '1.0.0';

/** (TAMAÑO) Peso del APK en MB. */
export const SIZE_MB = '33';

/** (FECHA) Fecha de publicación del APK. */
export const RELEASE_DATE = '{FECHA}';

/** (ANDROID_MIN) Requisito mínimo: el APK actual es solo arm64. */
export const ANDROID_MIN = 'Android 7.0 o superior (64 bits)';

/** (URL_PANEL) Panel de agencias, al que lleva «Quiero publicar». */
export const PANEL_URL = '{URL_PANEL}';

/** Enlace a los Términos y condiciones. */
export const TERMS_URL = '{URL_TERMINOS}';

/** Enlace a la Política de tratamiento de datos (Ley 1581 de 2012). */
export const PRIVACY_URL = '{URL_PRIVACIDAD}';

/** Correo de contacto. */
export const CONTACT_EMAIL = '{CORREO_CONTACTO}';

/**
 * (URL_SITIO) Dominio donde se publica la página, con https y sin barra final (p. ej. https://tu-dominio.co).
 * Mientras sea un marcador, `astro.config.mjs` no define `site` y la página no emite el canonical: la imagen de Open
 * Graph y la de Twitter exigen URL absoluta, así que ahí se ve el marcador.
 */
export const SITE_URL = '{URL_SITIO}';
