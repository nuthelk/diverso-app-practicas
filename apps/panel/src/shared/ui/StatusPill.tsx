type Tone = 'ok' | 'warning' | 'error' | 'neutral';

const STATUS_MAP: Record<string, { text: string; tone: Tone }> = {
  verificado: { text: 'Verificada', tone: 'ok' },
  rechazado: { text: 'Rechazada', tone: 'error' },
  pendiente: { text: 'Pendiente', tone: 'warning' },
  en_verificacion: { text: 'En verificación', tone: 'warning' },
  confirmada: { text: 'Confirmada', tone: 'ok' },
  pendiente_pago: { text: 'Pendiente', tone: 'warning' },
  cancelada: { text: 'Cancelada', tone: 'error' },
  completada: { text: 'Completada', tone: 'neutral' },
  publicado: { text: 'Publicado', tone: 'ok' },
  borrador: { text: 'Borrador', tone: 'neutral' },
  aprobado: { text: 'Aprobado', tone: 'ok' },
  reembolsado: { text: 'Reembolsado', tone: 'neutral' },
  pagada_prueba: { text: 'Pagada (prueba)', tone: 'ok' },
  anulada: { text: 'Anulada', tone: 'neutral' },
  compensada: { text: 'Compensada', tone: 'neutral' },
  sin_saldo: { text: 'Sin saldo', tone: 'neutral' },
  valid: { text: 'RNT vigente', tone: 'ok' },
  expiring: { text: 'RNT por vencer', tone: 'warning' },
  expired: { text: 'RNT vencido', tone: 'error' },
  missing: { text: 'Sin vigencia', tone: 'error' },
};

export default function StatusPill({ status }: { status: string }) {
  const info = STATUS_MAP[status] ?? { text: status, tone: 'neutral' as Tone };
  return <span className={`pill pill-${info.tone}`}>{info.text}</span>;
}
