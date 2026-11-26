const TONE_TEXT = { neutral: '', accent: 'text-helecho', warning: 'text-prueba-ink', ok: 'text-helecho' } as const;

/**
 * Una cifra con su etiqueta (va dentro de un `<dl>`, suelta o en una `MetricsStrip`). La tinta indica de qué lado de la
 * plata está; `sub` aclara el alcance de la cifra y `primary` la destaca sobre el monte oscuro.
 */
export default function Metric({
  label,
  value,
  sub,
  tone = 'neutral',
  primary = false,
  className = '',
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'accent' | 'warning' | 'ok';
  primary?: boolean;
  className?: string;
}) {
  return (
    <div className={`tarjeta px-4 py-4 sm:px-5 ${primary ? 'monte border-bosque-2 bg-bosque text-sobre-bosque' : ''} ${className}`}>
      <dt className={`text-detalle font-bold ${primary ? 'text-sobre-bosque-2' : 'text-tinta-2'}`}>{label}</dt>{' '}
      <dd className="mt-1">
        <span
          className={`cifra block text-seccion font-bold [overflow-wrap:anywhere] sm:text-pagina ${primary ? '' : TONE_TEXT[tone]}`}
        >
          {value}
        </span>{' '}
        {sub && (
          <span className={`mt-0.5 block text-detalle ${primary ? 'text-sobre-bosque-2' : 'text-tinta-2'}`}>{sub}</span>
        )}
      </dd>
    </div>
  );
}
