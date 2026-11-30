import type { ReactNode } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';

/** Error en línea (falló un guardado, un campo no es válido): se anuncia como alerta y lleva ícono, no solo color. */
export default function ErrorAlert({ id, className = '', children }: { id?: string; className?: string; children?: ReactNode }) {
  return (
    <p id={id} className={`flex items-start gap-2 font-semibold text-heliconia ${className}`} role="alert">
      <Icon path={ICONS.warning} className="mt-[3px] size-4" />
      <span>{children}</span>
    </p>
  );
}
