type Tone = 'ok' | 'alerta' | 'error' | 'neutra';

const STATUS_MAP: Record<string, { text: string; tone: Tone }> = {
  verificado: { text: 'Verificada', tone: 'ok' },
  rechazado: { text: 'Rechazada', tone: 'error' },
  pendiente: { text: 'Pendiente', tone: 'alerta' },
  en_verificacion: { text: 'En verificación', tone: 'alerta' },
  confirmada: { text: 'Confirmada', tone: 'ok' },
  pendiente_pago: { text: 'Pendiente', tone: 'alerta' },
  cancelada: { text: 'Cancelada', tone: 'error' },
  completada: { text: 'Completada', tone: 'neutra' },
  publicado: { text: 'Publicado', tone: 'ok' },
  borrador: { text: 'Borrador', tone: 'neutra' },
  aprobado: { text: 'Aprobado', tone: 'ok' },
  reembolsado: { text: 'Reembolsado', tone: 'neutra' },
  pagada_prueba: { text: 'Pagada (prueba)', tone: 'ok' },
  anulada: { text: 'Anulada', tone: 'neutra' },
  compensada: { text: 'Compensada', tone: 'neutra' },
  sin_saldo: { text: 'Sin saldo', tone: 'neutra' },
  vigente: { text: 'RNT vigente', tone: 'ok' },
  por_vencer: { text: 'RNT por vencer', tone: 'alerta' },
  vencido: { text: 'RNT vencido', tone: 'error' },
  sin_vigencia: { text: 'Sin vigencia', tone: 'error' },
};

export default function StatusPill({ status }: { status: string }) {
  const info = STATUS_MAP[status] ?? { text: status, tone: 'neutra' as Tone };
  return <span className={`pildora pildora-${info.tone}`}>{info.text}</span>;
}
