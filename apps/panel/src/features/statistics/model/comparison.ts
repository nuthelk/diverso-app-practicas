/**
 * El cambio de una cifra frente al período anterior del mismo largo: hacia dónde va (`trend`) y su texto («+12 %»,
 * «−2 pts», «+0,1»). El texto lleva siempre el signo: la dirección no se dice solo con el color ni con la flecha.
 * Sin dato del período anterior (o con 0 para un porcentaje) no hay comparación: «—».
 */

import { decimal1 } from '@/shared/lib/format';
import { NBSP } from './format';

export type Trend = 'up' | 'down' | 'flat' | 'none';

export interface Change {
  trend: Trend;
  text: string;
}

const NONE: Change = { trend: 'none', text: '—' };
const FLAT: Change = { trend: 'flat', text: 'Sin cambio' };

/** «+» o el signo menos tipográfico «−». */
const sign = (n: number) => (n > 0 ? '+' : '−');

/** Cambio relativo, en porcentaje entero: «+18 %». Menos de medio punto es «Sin cambio». */
export function percentChange(current: number | null, previous: number | null): Change {
  if (current == null || previous == null || previous === 0) return NONE;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return FLAT;
  return { trend: pct > 0 ? 'up' : 'down', text: `${sign(pct)}${Math.abs(pct)}${NBSP}%` };
}

/** Diferencia de dos tasas (0 a 1) en puntos porcentuales enteros: «+5 pts», «−1 pt». */
export function pointsChange(current: number | null, previous: number | null): Change {
  if (current == null || previous == null) return NONE;
  const points = Math.round((current - previous) * 100);
  if (points === 0) return FLAT;
  const abs = Math.abs(points);
  return { trend: points > 0 ? 'up' : 'down', text: `${sign(points)}${abs}${NBSP}${abs === 1 ? 'pt' : 'pts'}` };
}

/** Diferencia con un decimal (la calificación de 1 a 5): «+0,1». */
export function decimalChange(current: number | null, previous: number | null): Change {
  if (current == null || previous == null) return NONE;
  const diff = Math.round((current - previous) * 10) / 10;
  if (diff === 0) return FLAT;
  return { trend: diff > 0 ? 'up' : 'down', text: `${sign(diff)}${decimal1(Math.abs(diff))}` };
}

/** Lo que cambió, sin el signo («20 %», «8 pts», «0,1»): la flecha y el «Subió» o «Bajó» dicen el sentido. Null sin cambio o sin dato. */
export function deltaAmount(change: Change): string | null {
  return change.trend === 'up' || change.trend === 'down' ? change.text.slice(1) : null;
}
