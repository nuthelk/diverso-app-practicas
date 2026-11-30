const TONE_TEXT = { neutral: '', accent: 'text-fern', warning: 'text-sandbox-ink', ok: 'text-fern' } as const;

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
    <div className={`card px-4 py-4 sm:px-5 ${primary ? 'canopy border-forest-2 bg-forest text-on-forest' : ''} ${className}`}>
      <dt className={`text-detail font-bold ${primary ? 'text-on-forest-2' : 'text-ink-2'}`}>{label}</dt>{' '}
      <dd className="mt-1">
        <span
          className={`figure block text-section font-bold [overflow-wrap:anywhere] sm:text-page ${primary ? '' : TONE_TEXT[tone]}`}
        >
          {value}
        </span>{' '}
        {sub && (
          <span className={`mt-0.5 block text-detail ${primary ? 'text-on-forest-2' : 'text-ink-2'}`}>{sub}</span>
        )}
      </dd>
    </div>
  );
}
