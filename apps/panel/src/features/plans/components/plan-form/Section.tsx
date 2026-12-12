import type { ReactNode } from 'react';
import { planSection, sectionTitleId, type PlanSectionKey } from '../../model/plan-form-sections';

/**
 * Tarjeta de una sección del formulario de plan (la misma de `Card`): su `id` es el ancla del índice lateral y su
 * título recibe el foco al llegar desde ahí (`tabIndex={-1}`: no entra al orden del Tab). `description` es la línea de
 * ayuda bajo el título y `aside` va a la derecha (el contador de fotos). El cuerpo es un contenedor (`@container`): sus
 * cuadrículas se acomodan al ancho de la columna, no al de la ventana.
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
  // `scroll-mt`: al desplazarse a la sección, el título no queda bajo la barra superior del panel en el celular.
  return (
    <section id={id} aria-labelledby={titleId} className="card scroll-mt-20 overflow-hidden">
      <div className="px-4.5 pt-4 pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id={titleId} tabIndex={-1} className="font-sans text-body font-semibold">
            {title}
          </h2>{' '}
          {aside}
        </div>
        {description && <p className="mt-0.5 text-detail text-ink-3">{description}</p>}
      </div>
      <div className="@container px-4.5 pb-4.5">{children}</div>
    </section>
  );
}
