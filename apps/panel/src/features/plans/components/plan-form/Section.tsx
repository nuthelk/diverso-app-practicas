import type { ReactNode } from 'react';
import { planSection, sectionTitleId, type PlanSectionKey } from '../../model/plan-form-sections';

/**
 * Tarjeta de una sección del formulario de plan (la misma de `Card`): su `id` es el ancla del índice lateral y su
 * título recibe el foco al llegar desde ahí (`tabIndex={-1}`: no entra al orden del Tab). `aside` va a la derecha del
 * título (el contador de fotos). El cuerpo es un contenedor (`@container`): sus cuadrículas se acomodan al ancho de la
 * columna, no al de la ventana.
 */
export default function Section({
  section,
  aside,
  description,
  children,
}: {
  section: PlanSectionKey;
  aside?: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  const { id, title } = planSection(section);
  const titleId = sectionTitleId(id);
  // `scroll-mt`: al desplazarse a la sección, el título no queda bajo la barra del panel (ni bajo la de «Guardar» en el celular).
  return (
    <section id={id} aria-labelledby={titleId} className="card scroll-mt-20 overflow-hidden max-lg:scroll-mt-36">
      <div className="border-b border-line px-5 pt-4 pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id={titleId} tabIndex={-1} className="text-section">
            {title}
          </h2>{' '}
          {aside}
        </div>
        {description && <p className="mt-0.5 text-detail text-ink-2">{description}</p>}
      </div>
      <div className="@container p-5">{children}</div>
    </section>
  );
}
