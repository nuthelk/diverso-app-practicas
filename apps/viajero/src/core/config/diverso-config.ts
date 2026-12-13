/**
 * Configuración de conexión a Supabase.
 *
 * Se sobreescribe con `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` (ver `.env.example`).
 * Son públicas por diseño (la clave publicable no es secreta); los valores por defecto son los de la
 * instancia LOCAL de `supabase start` (`supabase/config.toml`).
 * Nunca poner aquí claves de producción.
 *
 * En un dispositivo (emulador, simulador o celular con Expo Go), `127.0.0.1` es el propio
 * dispositivo: en desarrollo el cliente pasa [devHost] = el host desde el que Metro sirve
 * la app, que es el PC donde corre `supabase start` (Docker publica el 54331 en 0.0.0.0).
 */
export interface DiversoConfig {
  readonly supabaseUrl: string;
  readonly supabaseKey: string;
  /** Ruta de la app a la que Wompi devuelve al viajero (`?id=<transacción>`). */
  readonly paymentResultPath: string;
  /**
   * URL de retorno en Android/iOS: el WebView la intercepta y nunca se carga (el backend la tiene
   * en su lista de permitidos).
   */
  readonly mobilePaymentReturnUrl: string;
  /** WhatsApp de ayuda listo para `wa.me` ([SUPPORT_WHATSAPP] normalizado), o null si no hay. */
  readonly supportWhatsApp: string | null;
  /** `version.json` de la landing: la versión vigente de la app, para avisar de una nueva. */
  readonly versionManifestUrl: string;
}

/**
 * WhatsApp Business de Diverso para la ayuda (T4, OK-2, D-h): «Escríbenos por WhatsApp» del Perfil y
 * «¿Necesitas ayuda con esta reserva?» del detalle abren `wa.me` con el mensaje ya escrito, y lo
 * atiende una persona del equipo. Va con el indicativo del país: `'573001234567'` (también se puede
 * escribir `'+57 300 123 4567'`; [whatsAppNumber] lo deja en dígitos).
 *
 * **null mientras no tengamos el número: sin número la app no muestra ningún botón de ayuda.** Es
 * público e igual en todos los entornos; por eso es una constante y no una variable `EXPO_PUBLIC_*`,
 * que podría faltar en el build release. Una prueba de `diverso-config.test` falla si se escribe mal.
 */
export const SUPPORT_WHATSAPP: string | null = null;

/**
 * El número de WhatsApp en el formato de `wa.me` (E.164 sin «+»): «57» + los 10 dígitos de un celular
 * (3…) o de un fijo (60…), sin espacios, guiones, puntos ni paréntesis. null si falta o si no es un
 * número colombiano con su indicativo: sin él, `wa.me` lo leería como de otro país («300…» sería
 * Grecia, +30).
 */
export function whatsAppNumber(raw: string | null | undefined): string | null {
  const digits = (raw ?? '').trim().replace(/^\+/, '').replace(/[\s().-]/g, '');
  return /^57(?:3\d{9}|60\d{8})$/.test(digits) ? digits : null;
}

const LOCAL_PORT = 54331;
const LOCAL_URL = `http://127.0.0.1:${LOCAL_PORT}`;
/** Clave publicable de la instancia local (la misma que trae `supabase start` por defecto). */
const LOCAL_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';
const PAYMENT_RESULT_PATH = '/pago/resultado';
/** La landing: de ahí se descarga la app («Compartir plan») y ahí vive su `version.json`. */
export const LANDING_URL = 'https://diverso-landing.vercel.app';
const VERSION_MANIFEST_URL = `${LANDING_URL}/version.json`;

/**
 * Arma la configuración a partir de las variables (vacío = ausente). [devHost]: host de
 * Metro en un dispositivo, solo en desarrollo; la variable explícita siempre gana.
 */
export function configFrom(env: { url?: string; key?: string; devHost?: string }): DiversoConfig {
  const local = env.devHost ? `http://${env.devHost}:${LOCAL_PORT}` : LOCAL_URL;
  return {
    supabaseUrl: env.url || local,
    supabaseKey: env.key || LOCAL_KEY,
    paymentResultPath: PAYMENT_RESULT_PATH,
    mobilePaymentReturnUrl: `https://diverso.app${PAYMENT_RESULT_PATH}`,
    supportWhatsApp: whatsAppNumber(SUPPORT_WHATSAPP),
    versionManifestUrl: VERSION_MANIFEST_URL,
  };
}

/** Host de `Constants.expoConfig.hostUri` («192.168.1.4:8081» → «192.168.1.4»). */
export function metroHost(hostUri: string | undefined): string | undefined {
  if (!hostUri) return undefined;
  return hostUri.slice(0, hostUri.lastIndexOf(':')) || undefined;
}

/** Configuración con las variables de entorno; el cliente le suma el host de Metro en desarrollo. */
export function configFromEnv(devHost?: string): DiversoConfig {
  // Expo solo incrusta `process.env.EXPO_PUBLIC_*` con acceso estático literal (sin desestructurar).
  return configFrom({
    url: process.env.EXPO_PUBLIC_SUPABASE_URL,
    key: process.env.EXPO_PUBLIC_SUPABASE_KEY,
    devHost,
  });
}

export const diversoConfig: DiversoConfig = configFromEnv();
