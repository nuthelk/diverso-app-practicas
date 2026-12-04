import { useState } from 'react';

import { cardPhotoUrl } from '@/core';

/**
 * Qué copia de una foto de plan baja un marco: `card`, la liviana de 640 px (con densidad 3 cubre
 * ~213 de ancho, y se acepta hasta [CARD_PHOTO_MAX_WIDTH]), o `full`, la principal (fotos a lo ancho).
 */
export type PlanPhotoSize = 'card' | 'full';

/** Hasta qué ancho (en pt) de marco alcanza la copia liviana. */
export const CARD_PHOTO_MAX_WIDTH = 240;

/** La copia para un marco de [width] pt de ancho, cuando el ancho se conoce recién al pintar. */
export function planPhotoSizeFor(width: number): PlanPhotoSize {
  return width <= CARD_PHOTO_MAX_WIDTH ? 'card' : 'full';
}

/**
 * Las URLs a probar, en orden, para la foto [uri] en un marco [size]: con `card`, la copia liviana y,
 * si no carga (una foto subida antes de las copias: 404), la principal. Sin copia (otro host), una sola.
 */
export function planPhotoCandidates(uri: string, size: PlanPhotoSize): readonly string[] {
  const card = size === 'card' ? cardPhotoUrl(uri) : uri;
  return card === uri ? [uri] : [card, uri];
}

/** Las URLs de [uri] que ya fallaron en este marco. */
interface Failures {
  uri: string;
  sources: readonly string[];
}

const NONE: readonly string[] = [];
const ignore = () => {};

/**
 * La URL que tiene que pintar un marco con la foto [uri] ([planPhotoCandidates]) y qué hacer cuando
 * expo-image avisa que no cargó (`onError`): pasar a la siguiente; sin más, `source` es null y el
 * marco pinta su reemplazo. Los fallos se recuerdan para la foto que tiene el marco: si recibe otra
 * (una celda reciclada de una lista), vuelve a empezar por su copia.
 */
export function usePlanPhotoSource(uri: string | null, size: PlanPhotoSize = 'full'): { source: string | null; onError: () => void } {
  const [failures, setFailures] = useState<Failures | null>(null);
  if (uri === null) return { source: null, onError: ignore };
  const failed = failures?.uri === uri ? failures.sources : NONE;
  const source = planPhotoCandidates(uri, size).find((candidate) => !failed.includes(candidate)) ?? null;
  const onError = () => {
    if (source === null) return;
    setFailures((current) => {
      const before = current?.uri === uri ? current.sources : NONE;
      return before.includes(source) ? current : { uri, sources: [...before, source] };
    });
  };
  return { source, onError };
}
