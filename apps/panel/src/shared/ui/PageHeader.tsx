import type { ReactNode } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';

/** Cabecera de pantalla: título (28 px), una línea de contexto y, a la derecha, la acción principal. */
export default function PageHeader({
  title,
  back,
  beside,
  context,
  action,
}: {
  title: string;
  /** Enlace pequeño sobre el título para volver a la lista. */
  back?: { href: string; text: string };
  /** Algo que va pegado al título (una píldora de estado). */
  beside?: ReactNode;
  context?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-[260px]">
        {back && (
          <a href={back.href} className="enlace mb-1 inline-flex min-h-11 items-center gap-1.5 text-cuerpo">
            <Icon path={ICONS.back} className="size-4" />
            {back.text}
          </a>
        )}{' '}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-pagina text-balance">{title}</h1>{' '}
          {beside}
        </div>{' '}
        {context != null && context !== false && (
          <p className="mt-1 max-w-[68ch] text-cuerpo text-tinta-2">{context}</p>
        )}
      </div>{' '}
      {action != null && action !== false && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>
      )}
    </header>
  );
}
