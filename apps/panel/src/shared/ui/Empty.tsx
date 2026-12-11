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
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center sm:px-10 sm:py-14">
      <div className="flex size-11 items-center justify-center rounded-block bg-sunken text-ink-2">
        <Icon path={ICONS[icon]} className="size-5" />
      </div>
      <h3 className="mt-3.5 text-lead">{title}</h3>{' '}
      <p className="mt-1 max-w-sm text-detail text-ink-2">{message}</p>{' '}
      {extra != null && extra !== false && <div className="mt-4">{extra}</div>}
    </div>
  );
}
