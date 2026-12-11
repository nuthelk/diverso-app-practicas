/** Colores de un aviso según su tono (info, alerta o error); la tinta llega a AA en claro y oscuro. */
export const NOTICE_TONES = {
  info: 'bg-sunken text-ink border-line',
  warning: 'bg-warn-soft text-warn border-warn/40',
  error: 'bg-bad-soft text-bad border-bad',
} as const;

/** El brote del ícono de un aviso: el único acento cálido se queda para lo urgente (error). */
export const NOTICE_BADGE_TONES = {
  info: 'bg-surface text-primary',
  warning: 'bg-warn text-warn-soft',
  error: 'bg-bad text-on-bad',
} as const;
