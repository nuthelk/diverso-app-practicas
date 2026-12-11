import { useId, type ReactNode } from 'react';

/** Tarjeta: con título lleva una cabecera compacta (título y descripción a la izquierda, una acción a la derecha). */
export default function Card({
  title,
  description,
  label,
  action,
  flush = false,
  className = '',
  children,
}: {
  title?: string;
  description?: string;
  /** Nombre accesible cuando la tarjeta no lleva título visible. */
  label?: string;
  action?: ReactNode;
  /** El contenido llega a los bordes (tablas, listas con divisores). */
  flush?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const uid = useId();
  return (
    <section
      className={`card ${title ? 'overflow-hidden' : ''} ${className}`}
      aria-labelledby={title ? uid : undefined}
      aria-label={title ? undefined : label}
    >
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-3 px-4.5 py-3.5">
          <div className="min-w-0">
            <h2 id={uid} className="font-sans text-body font-semibold">
              {title}
            </h2>{' '}
            {description && <p className="text-detail text-ink-3">{description}</p>}
          </div>{' '}
          {action}
        </div>
      )}{' '}
      <div className={flush ? '' : title ? 'px-4.5 pb-4.5' : 'p-4.5'}>{children}</div>
    </section>
  );
}
