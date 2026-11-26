/** Logo de la agencia: validación previa a la subida, nombres de objeto y respaldo de iniciales. */

export const LOGO_BUCKET = 'agency-logos';
/** Mismo tope y tipos que impone el bucket (0010): aquí se avisa antes de subir. */
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

const EXTENSION_BY_TYPE: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** Mensaje en español si el archivo no sirve de logo; null si se puede subir. */
export function validateLogo(file: { type: string; size: number }): string | null {
  if (!(file.type in EXTENSION_BY_TYPE)) return 'El logo debe ser una imagen PNG, JPG o WebP.';
  if (file.size === 0) return 'El archivo está vacío. Elige otra imagen.';
  if (file.size > LOGO_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `El logo pesa ${mb} MB y el máximo es 2 MB. Elige una imagen más liviana.`;
  }
  return null;
}

/** Ruta nueva en la carpeta de la agencia; el nombre cambia en cada subida para no servir el logo viejo de la caché. */
export function newLogoPath(agencyId: string, type: string): string {
  return `${agencyId}/logo-${Date.now().toString(36)}.${EXTENSION_BY_TYPE[type]}`;
}

/** Ruta del objeto si `logoUrl` es un logo de la carpeta de esta agencia en nuestro bucket; si no, null. */
export function logoPath(logoUrl: string | null | undefined, agencyId: string): string | null {
  const marker = `/storage/v1/object/public/${LOGO_BUCKET}/`;
  const i = logoUrl?.indexOf(marker) ?? -1;
  if (!logoUrl || i < 0) return null;
  const path = logoUrl.slice(i + marker.length);
  return /^[^/?#]+\/[^/?#]+$/.test(path) && path.startsWith(agencyId + '/') ? path : null;
}

const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en']);

/** Letras del círculo cuando no hay logo; mismas reglas que `AgenciaResumen.iniciales` de la app. */
export function agencyInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((p) => p && !CONNECTORS.has(p.toLowerCase()));
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

/** Colores de marca del círculo de iniciales (los de la app del viajero). */
const PALETTE = ['#0E6E4F', '#2D4A73', '#7A4A21', '#6B3A5B', '#1F6F7A', '#8A4B14', '#4A6A2A', '#4F4A8A'];

/** Color estable por agencia: FNV-1a de 32 bits sobre el id, igual que `colorDeAgencia` de la app. */
export function agencyColor(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
  }
  return PALETTE[h % PALETTE.length]!;
}
