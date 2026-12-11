import type { MouseEvent, ReactNode } from 'react';
import Icon from '@/shared/ui/Icon';
import Logo from '@/shared/ui/Logo';
import type { NavItem } from '../../model/navigation';

const MENU = 'M4 6h16M4 12h16M4 18h16';

/** Abre el menú deslizable; recibe el botón que lo pidió para devolverle el foco al cerrar. */
type OpenDrawer = (trigger: HTMLElement) => void;

/** La barra de arriba en el celular: abrir el menú, la marca, la sección actual y la cuenta. */
export function MobileBar({
  title,
  avatar,
  drawer,
  railId,
  onOpen,
}: {
  title: string;
  avatar: ReactNode;
  drawer: boolean;
  railId: string;
  onOpen: OpenDrawer;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2.5 border-b border-line bg-canvas/90 px-3 backdrop-blur lg:hidden print:hidden">
      <button
        type="button"
        aria-label="Abrir menú"
        aria-controls={railId}
        aria-expanded={drawer}
        className="icon-button border-transparent bg-transparent"
        onClick={(e: MouseEvent<HTMLButtonElement>) => onOpen(e.currentTarget)}
      >
        <Icon path={MENU} className="size-5" />
      </button>
      <span className="grid size-8 shrink-0 place-items-center rounded-soft bg-primary text-on-primary">
        <Logo size={20} />
      </span>
      <b className="min-w-0 flex-1 truncate font-display text-lead">{title}</b>
      {avatar}
    </header>
  );
}

/** La barra de abajo en el celular: los accesos del día a día y «Más», que abre el riel. Fija sobre la zona segura del teléfono. */
export function TabBar({
  tabs,
  activePath,
  drawer,
  railId,
  onOpen,
}: {
  tabs: NavItem[];
  activePath: string | null;
  drawer: boolean;
  railId: string;
  onOpen: OpenDrawer;
}) {
  const itemClass = 'flex flex-col items-center gap-0.5 rounded-block py-1.5 text-note font-semibold no-underline';
  const pill = 'grid h-[26px] w-11 place-items-center rounded-pill';
  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-surface px-1.5 pt-1.5 pb-[calc(10px+env(safe-area-inset-bottom))] lg:hidden print:hidden"
      style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}
    >
      {tabs.map((tab) => {
        const active = tab.path === activePath;
        return (
          <a
            key={tab.path}
            href={'#' + tab.path}
            aria-current={active ? 'page' : undefined}
            className={`${itemClass} ${active ? 'text-ink' : 'text-ink-3'}`}
          >
            <span className={`${pill} ${active ? 'bg-primary text-on-primary' : ''}`}>
              <Icon path={tab.icon} className="size-5" />
            </span>
            {tab.label}
          </a>
        );
      })}
      <button
        type="button"
        aria-controls={railId}
        aria-expanded={drawer}
        className={`${itemClass} border-0 bg-transparent text-ink-3`}
        onClick={(e) => onOpen(e.currentTarget)}
      >
        <span className={pill}>
          <Icon path={MENU} className="size-5" />
        </span>
        Más
      </button>
    </nav>
  );
}
