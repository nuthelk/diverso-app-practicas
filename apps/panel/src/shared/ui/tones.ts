/** Colores de un aviso según su tono (info, alerta o error); la tinta llega a AA en claro y oscuro. */
export const NOTICE_TONES = {
  info: 'bg-fog-2 text-ink border-line',
  warning: 'bg-sandbox-bg text-sandbox-ink border-sandbox-ink/40',
  error: 'bg-heliconia-bg text-heliconia border-heliconia',
} as const;

/** El brote del ícono de un aviso: el único acento cálido se queda para lo urgente (error). */
export const NOTICE_BADGE_TONES = {
  info: 'bg-surface text-fern',
  warning: 'bg-sandbox-ink text-sandbox-bg',
  error: 'bg-heliconia text-on-heliconia',
} as const;
