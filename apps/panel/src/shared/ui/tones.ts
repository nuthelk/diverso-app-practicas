/** Colores de un aviso según su tono (info, alerta o error); la tinta llega a AA en claro y oscuro. */
export const NOTICE_TONES = {
  info: 'bg-surface-2 text-ink-2 border-line',
  warning: 'bg-warn-soft text-warn border-transparent',
  error: 'bg-bad-soft text-bad border-transparent',
} as const;
