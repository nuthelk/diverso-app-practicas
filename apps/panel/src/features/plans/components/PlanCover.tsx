import type { ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import { cardUrl } from '../model/photos';

/**
 * La portada del plan con el marco redondeado de las tarjetas: la copia de tarjeta de la primera foto o, sin fotos, un
 * fondo neutro con un ícono. Con `href` la foto lleva a la misma dirección que el título, pero fuera del orden del
 * Tab y de los lectores (el enlace del título es el que se oye). `children` van encima (la etiqueta de estado, el botón).
 */
export default function PlanCover({
  url,
  href,
  className = '',
  children,
}: {
  url: string | null;
  href?: string;
  className?: string;
  children?: ReactNode;
}) {
  const picture = url ? (
    <img src={cardUrl(url)} alt="" className="size-full object-cover" loading="lazy" />
  ) : (
    <span className="grid size-full place-items-center text-ink-4">
      <Icon path={ICONS.image} className="size-8" />
    </span>
  );
  return (
    <div className={`relative overflow-hidden rounded-block bg-sunken ${className}`}>
      {href ? (
        <a href={href} tabIndex={-1} aria-hidden="true" className="block size-full">
          {picture}
        </a>
      ) : (
        picture
      )}
      {children}
    </div>
  );
}
