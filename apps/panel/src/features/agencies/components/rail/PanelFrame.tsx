import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import Icon from '@/shared/ui/Icon';
import RefreshDataButton from '@/shared/ui/RefreshDataButton';
import { ICONS } from '@/shared/ui/icons';
import { useRail } from '@/shared/lib/rail';
import { useMediaQuery } from '@/shared/lib/useMediaQuery';
import type { NavGroup, NavItem } from '../../model/navigation';
import { MobileBar, TabBar } from './MobileBars';
import Rail, { type RailBrand } from './Rail';
import type { RailAccount } from './RailFooter';

/**
 * El marco del panel, el mismo para la agencia y para el administrador: el riel a la izquierda y, en la columna de
 * contenido, el «Modo de prueba», «Actualizar datos», el aviso opcional y la página. En el celular (< `lg`) el riel es
 * un menú deslizable con telón, la barra de arriba pone la sección actual y la de abajo los accesos del día a día.
 */
export default function PanelFrame({
  brand,
  groups,
  tabs,
  activePath,
  title,
  account,
  notice,
  children,
}: {
  brand: RailBrand;
  groups: NavGroup[];
  /** Los accesos de la barra inferior del celular (se suma «Más»). */
  tabs: NavItem[];
  /** La ruta del renglón activo del menú; null si la página no está en el menú. */
  activePath: string | null;
  /** La sección actual, en la barra de arriba del celular. */
  title: string;
  account: RailAccount;
  /** Un aviso de la cuenta (verificación) entre las herramientas y la página. */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const railId = useId();
  const path = useLocation().pathname;
  const { open } = useRail();
  const desktop = useMediaQuery('(min-width: 64rem)');

  const [drawer, setDrawer] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  /** El botón que abrió el menú deslizable: al cerrarlo el foco vuelve a él. */
  const trigger = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);

  // El menú deslizable no sigue abierto sobre la sección nueva ni al ensanchar la pantalla (donde el riel es fijo).
  useEffect(() => {
    setDrawer(false);
  }, [path, desktop]);

  // Al abrir, el foco entra por el primer enlace del menú; al cerrar, vuelve al botón que lo abrió.
  useEffect(() => {
    if (drawer) panel.current?.querySelector<HTMLElement>('a[href]')?.focus();
    else if (wasOpen.current) trigger.current?.focus();
    wasOpen.current = drawer;
  }, [drawer]);

  // Escape cierra el menú deslizable.
  useEffect(() => {
    if (!drawer) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawer(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawer]);

  function openDrawer(button: HTMLElement) {
    trigger.current = button;
    setDrawer(true);
  }

  return (
    <>
      <button type="button" className="skip-link print:hidden" onClick={() => main.current?.focus()}>
        Saltar al contenido
      </button>

      <div
        className={`min-h-screen print:block lg:grid lg:transition-[grid-template-columns] lg:duration-200 motion-reduce:transition-none ${
          open ? 'lg:grid-cols-[248px_minmax(0,1fr)]' : 'lg:grid-cols-[72px_minmax(0,1fr)]'
        }`}
      >
        <Rail
          id={railId}
          panel={panel}
          brand={brand}
          groups={groups}
          activePath={activePath}
          expanded={open || drawer}
          open={open}
          drawer={drawer}
          account={account}
        />
        {drawer && (
          <div data-testid="rail-scrim" aria-hidden="true" className="fixed inset-0 z-[70] bg-black/40 lg:hidden" onClick={() => setDrawer(false)} />
        )}

        {/* Con el menú deslizable abierto, lo de atrás no recibe foco ni clics. */}
        <div className="flex min-w-0 flex-col" inert={drawer}>
          <MobileBar title={title} avatar={account.avatar(32)} drawer={drawer} railId={railId} onOpen={openDrawer} />

          <div className="flex items-center gap-2 px-4 py-1 lg:px-7 print:hidden">
            <p className="sandbox mx-auto" role="note">
              <Icon path={ICONS.info} className="size-4 max-[380px]:hidden" />{' '}
              <span>Modo de prueba: los pagos no mueven dinero real.</span>
            </p>
            <RefreshDataButton />
          </div>

          {notice}

          <main id="main-content" tabIndex={-1} ref={main} className="min-w-0 flex-1 outline-none max-lg:pb-[calc(84px+env(safe-area-inset-bottom))]">
            {children}
          </main>

          <TabBar tabs={tabs} activePath={activePath} drawer={drawer} railId={railId} onOpen={openDrawer} />
        </div>
      </div>
    </>
  );
}
