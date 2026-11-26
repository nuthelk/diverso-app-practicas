import type { AriaRole, ReactNode } from 'react';
import Icon from './Icon';
import { ICONS } from './icons';
import { NOTICE_BADGE_TONES, NOTICE_TONES } from './tones';

// Una información no lleva el triángulo de advertencia.
const TONE_ICONS = { info: ICONS.info, warning: ICONS.warning, error: ICONS.warning } as const;

/** Franja de aviso con el ícono en un brote, tinte del tono y, si hace falta, una acción a la derecha. */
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
      className={`flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-hoja border px-4 py-3 text-cuerpo ${NOTICE_TONES[tone]}`}
      role={role}
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-brote ${NOTICE_BADGE_TONES[tone]}`}>
        <Icon path={TONE_ICONS[tone]} className="size-[19px]" />
      </span>
      <span className="min-w-[200px] flex-1">{children}</span>{' '}
      {action}
    </div>
  );
}
