import type { ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import { ICONS } from '@/shared/ui/icons';
import RailItem, { railItemClass } from './RailItem';
import ThemeControl from './ThemeControl';

export interface RailAccount {
  /** Nombre de la cuenta (la agencia, o «Administración»); vacío mientras carga. */
  name: string;
  /** Ciudad, verificación, correo… bajo el nombre. */
  status: ReactNode;
  /** La imagen de la cuenta en el tamaño (px) que se pida. */
  avatar: (size: number) => ReactNode;
  /** Cierra la sesión (y lleva donde corresponda): lo decide quien arma el marco, el riel no conoce la autenticación. */
  onSignOut: () => void;
}

/**
 * Lo de abajo del riel: Términos y privacidad, el tema y la cuenta con su salida. Contraído, la cuenta es solo el avatar
 * (su nombre queda para el lector de pantalla) y «Cerrar sesión» es un renglón con ícono; extendido, el cierre es el
 * botón junto al nombre.
 */
export default function RailFooter({ expanded, account }: { expanded: boolean; account: RailAccount }) {
  return (
    <div className="mt-auto flex flex-col gap-0.5">
      <RailItem href="#/legal/terminos-agencias" icon={ICONS.document} label="Términos y privacidad" expanded={expanded} />
      <ThemeControl expanded={expanded} />
      {!expanded && (
        <button type="button" aria-label="Cerrar sesión" data-tip="Cerrar sesión" className={railItemClass(false)} onClick={account.onSignOut}>
          <Icon path={ICONS.logout} />
        </button>
      )}
      <div className={`mt-2 flex items-center gap-2.5 border-t border-line pt-2.5 pb-1 ${expanded ? 'px-1.5' : 'justify-center'}`}>
        {account.avatar(36)}
        <div className={expanded ? 'min-w-0 flex-1 leading-tight' : 'sr-only'}>
          <p className="truncate text-detail font-semibold">{account.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-note text-ink-3">{account.status}</div>
        </div>
        {expanded && (
          <button
            type="button"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="grid size-9 shrink-0 place-items-center rounded-field text-ink-2 transition-colors hover:bg-hover hover:text-ink"
            onClick={account.onSignOut}
          >
            <Icon path={ICONS.logout} className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
