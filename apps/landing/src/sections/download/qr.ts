import { toQR } from 'toqr';

/** Módulos de silencio (blancos) alrededor del código, como pide la norma para que lo lean las cámaras. */
const QUIET_ZONE = 4;
const DARK = '#0B1A13';
const LIGHT = '#FFFFFF';

export interface QrModules {
  /** Lado de la matriz, en módulos. */
  size: number;
  /** `size × size` módulos por filas; distinto de 0 es un módulo oscuro. */
  modules: Uint8Array;
}

export function qrModules(url: string): QrModules {
  const modules = toQR(url, 0);
  return { size: Math.round(Math.sqrt(modules.length)), modules };
}

/**
 * Código QR como SVG: módulos oscuros sobre fondo blanco con zona de silencio, igual en modo claro y oscuro.
 * Cada fila se dibuja con un tramo por cada racha de módulos seguidos, para que el SVG pese poco.
 */
export function qrSvg(url: string): string {
  const { size, modules } = qrModules(url);
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!modules[y * size + x]) continue;
      let run = 1;
      while (x + run < size && modules[y * size + x + run]) run++;
      path += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h${run}v1h-${run}z`;
      x += run - 1;
    }
  }
  const full = size + QUIET_ZONE * 2;
  return (
    `<svg viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">` +
    `<rect width="${full}" height="${full}" fill="${LIGHT}"/><path d="${path}" fill="${DARK}"/></svg>`
  );
}
