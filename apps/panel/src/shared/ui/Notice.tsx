import type { AriaRole, ReactNode } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';
import { NOTICE_TONES } from './tones';

// Una información no lleva el triángulo de advertencia.
const TONE_ICONS = { info: ICONS.info, warning: ICONS.warning, error: ICONS.warning } as const;

/** Franja de aviso compacta: ícono, mensaje con el tinte del tono y, si hace falta, una acción a la derecha. */
export default function Notice({
  tone = 'warning',
  role,
  children,
  action,
}: {
  tone?: keyof typeof NOTICE_TONES;
  role?: AriaRole;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-block border px-3.5 py-3 text-detail ${NOTICE_TONES[tone]}`}
      role={role}
    >
      <Icon path={TONE_ICONS[tone]} className="size-4" />
      <span className="min-w-[200px] flex-1">{children}</span>{' '}
      {action}
    </div>
  );
}
