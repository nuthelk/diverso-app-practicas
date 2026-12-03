import { useId, type ReactNode } from 'react';

/** Un panel de Estadísticas: tarjeta de hoja con su título (h2), una línea que lo explica y el contenido. */
export default function Panel({
  title,
  description,
  aside,
  className = '',
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Lo que va a la derecha del título (en el gráfico principal, la aclaración). */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`card flex min-w-0 flex-col gap-4 rounded-leaf p-5 sm:p-6 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 id={id} className="text-section">
            {title}
          </h2>{' '}
          {description && <p className="mt-1 text-detail text-ink-2">{description}</p>}
        </div>{' '}
        {aside}
      </div>{' '}
      {children}
    </section>
  );
}

/** Lo que dice un panel cuando no tiene datos del período. */
export function PanelEmpty({ children }: { children: ReactNode }) {
  return <p className="rounded-leaf-sm bg-fog-2 px-4 py-3 text-detail text-ink-2">{children}</p>;
}
