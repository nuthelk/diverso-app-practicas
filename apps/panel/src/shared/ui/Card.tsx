import { useId, type ReactNode } from 'react';

/** Tarjeta: con título lleva una cabecera con línea inferior, una acción a la derecha y descripción opcional. */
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
      className={`tarjeta ${title ? 'overflow-hidden' : ''} ${className}`}
      aria-labelledby={title ? uid : undefined}
      aria-label={title ? undefined : label}
    >
      {title && (
        <div className="border-b border-linea px-5 pt-4 pb-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id={uid} className="text-seccion">
              {title}
            </h2>{' '}
            {action}
          </div>{' '}
          {description && <p className="mt-0.5 text-detalle text-tinta-2">{description}</p>}
        </div>
      )}{' '}
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}
