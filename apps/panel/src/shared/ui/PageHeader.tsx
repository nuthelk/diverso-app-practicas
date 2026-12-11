import type { ReactNode } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';

/**
 * Cabecera de pantalla: arriba el enlace para volver y el sobretítulo, luego el título (28 px), una línea de contexto y,
 * a la derecha (o debajo, en el celular), las acciones.
 */
export default function PageHeader({
  title,
  back,
  eyebrow,
  beside,
  context,
  action,
}: {
  title: string;
  /** Enlace pequeño sobre el título para volver a la lista. */
  back?: { href: string; text: string };
  /** Línea tenue sobre el título (la fecha de hoy, el nombre de la sección). */
  eyebrow?: ReactNode;
  /** Algo que va pegado al título (una píldora de estado). */
  beside?: ReactNode;
  context?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-1">
      <div className="flex min-w-0 flex-1 basis-[260px] flex-col gap-1">
        {back && (
          <a
            href={back.href}
            className="inline-flex min-h-8 items-center gap-1.5 self-start text-detail font-medium text-ink-2 hover:text-ink"
          >
            <Icon path={ICONS.back} className="size-4" />
            {back.text}
          </a>
        )}{' '}
        {eyebrow != null && eyebrow !== false && <p className="text-detail text-ink-3">{eyebrow}</p>}{' '}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-page text-balance">{title}</h1>{' '}
          {beside}
        </div>{' '}
        {context != null && context !== false && <p className="max-w-[68ch] text-body text-ink-2">{context}</p>}
      </div>{' '}
      {action != null && action !== false && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{action}</div>
      )}
    </header>
  );
}
