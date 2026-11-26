import type { ReactNode } from 'react';
import Icon from './Icon';
import { ICONS, type IconName } from './icons';

export default function Empty({
  title,
  message,
  action,
  children,
  icon = 'warning',
}: {
  title: string;
  message: string;
  action?: ReactNode;
  children?: ReactNode;
  icon?: IconName;
}) {
  const extra = action ?? children;
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center sm:px-10 sm:py-16">
      <div className="flex size-14 items-center justify-center rounded-brote bg-niebla-2 text-helecho ring-1 ring-linea">
        <Icon path={ICONS[icon]} className="size-6" />
      </div>
      <h3 className="mt-4 text-seccion">{title}</h3>{' '}
      <p className="mt-1 max-w-sm text-cuerpo text-tinta-2">{message}</p>{' '}
      {extra != null && extra !== false && <div className="mt-5">{extra}</div>}
    </div>
  );
}
