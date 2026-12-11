import type { Ref } from 'react';
import Icon from '@/shared/ui/Icon';
import Logo from '@/shared/ui/Logo';
import { setRailOpen } from '@/shared/lib/rail';
import type { NavGroup } from '../../model/navigation';
import RailFooter, { type RailAccount } from './RailFooter';
import RailItem from './RailItem';

const CHEVRON_RIGHT = 'M9 18l6-6-6-6';

export interface RailBrand {
  href: string;
  /** Nombre accesible del enlace de la marca. */
  label: string;
  /** Lo que acompaña a «Diverso» cuando el riel está extendido («Panel de agencias»). */
  subtitle: string;
}

/**
 * El riel lateral: 72 px con íconos (con globo de nombre) o 248 px con etiquetas y grupos. Desde `lg` empuja el contenido
 * y se queda fijo al desplazar; debajo de `lg` es un menú deslizable que sale por la izquierda (siempre extendido) y se
 * muestra con `drawer`. El asa del borde extiende o contrae el riel de escritorio; el estado extendido se recuerda.
 */
export default function Rail({
  id,
  panel,
  brand,
  groups,
  activePath,
  expanded,
  open,
  drawer,
  account,
}: {
  id: string;
  panel: Ref<HTMLDivElement>;
  brand: RailBrand;
  groups: NavGroup[];
  /** La ruta del renglón que se marca como la página actual; null si ninguno. */
  activePath: string | null;
  /** Se dibujan las etiquetas: el riel de escritorio extendido o el menú deslizable. */
  expanded: boolean;
  /** El riel de escritorio está extendido (lo que recuerda el dispositivo). */
  open: boolean;
  /** El menú deslizable del celular está a la vista. */
  drawer: boolean;
  account: RailAccount;
}) {
  return (
    <div
      id={id}
      ref={panel}
      className={`border-r border-line bg-surface print:hidden lg:sticky lg:top-0 lg:z-30 lg:h-screen
        max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-[75] max-lg:w-[284px] max-lg:shadow-[var(--shadow-pop)]
        max-lg:transition-[transform,visibility] max-lg:duration-200 motion-reduce:transition-none
        ${drawer ? 'max-lg:visible max-lg:translate-x-0' : 'max-lg:invisible max-lg:-translate-x-full'}`}
    >
      <nav
        aria-label="Menú principal"
        className="flex h-full flex-col gap-0.5 px-3 pt-3.5 pb-3 max-lg:overflow-y-auto [@media(max-height:680px)]:overflow-y-auto"
      >
        <a href={brand.href} aria-label={brand.label} className="mb-2.5 flex h-11 items-center gap-2.5 px-1 no-underline">
          <span className="grid size-10 shrink-0 place-items-center rounded-block bg-primary text-on-primary">
            <Logo size={24} />
          </span>
          {expanded && (
            <span className="min-w-0 leading-tight whitespace-nowrap">
              <b className="block font-display text-lead">Diverso</b>
              <small className="text-detail text-ink-3">{brand.subtitle}</small>
            </span>
          )}
        </a>

        {groups.map((group, g) => (
          <div key={group.label ?? g} className="flex flex-col gap-0.5">
            {group.label &&
              (expanded ? (
                <p className="px-3.5 pt-3.5 pb-1.5 text-note font-semibold tracking-wide text-ink-3">{group.label}</p>
              ) : (
                <span aria-hidden="true" className="mx-2.5 my-2 h-px bg-line" />
              ))}
            {group.items.map((item) => (
              <RailItem
                key={item.path}
                href={'#' + item.path}
                icon={item.icon}
                label={item.label}
                expanded={expanded}
                active={item.path === activePath}
                count={item.count}
                countLabel={item.countLabel}
              />
            ))}
          </div>
        ))}

        <RailFooter expanded={expanded} account={account} />
      </nav>

      {/* El asa va al final del marcado: al abrir el menú deslizable el foco entra por la marca, no por un botón oculto. */}
      <button
        type="button"
        aria-controls={id}
        aria-expanded={open}
        aria-label={open ? 'Contraer menú' : 'Expandir menú'}
        className="absolute top-[26px] -right-3 z-[2] grid size-6 place-items-center rounded-full border border-line-strong bg-surface text-ink-2
          transition-colors hover:border-edge hover:text-ink max-lg:hidden"
        onClick={() => setRailOpen(!open)}
      >
        <Icon path={CHEVRON_RIGHT} className={`size-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
    </div>
  );
}
