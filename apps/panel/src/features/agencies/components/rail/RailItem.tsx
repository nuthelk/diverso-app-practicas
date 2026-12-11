import Icon from '@/shared/ui/Icon';

/** El globo con el nombre que sale a la derecha del ícono cuando el riel está contraído (con el cursor o el foco). */
const TOOLTIP = `after:pointer-events-none after:absolute after:top-1/2 after:left-[calc(100%+14px)] after:-translate-y-1/2 after:rounded-soft
  after:bg-ink after:px-2.5 after:py-1 after:text-note after:font-semibold after:whitespace-nowrap after:text-canvas after:opacity-0
  after:transition-opacity after:content-[attr(data-tip)] hover:after:opacity-100 focus-visible:after:opacity-100`;

/**
 * Las clases de un renglón del riel (enlace o botón): 40 px de alto, el ícono a 15 px del borde para que quede al centro
 * del riel contraído. El activo es el bloque `primary`; los demás se iluminan con `hover`.
 */
export function railItemClass(expanded: boolean, active = false): string {
  return `relative flex h-10 w-full items-center gap-3 rounded-block border-0 px-[15px] text-left text-detail font-medium whitespace-nowrap
    no-underline transition-colors ${active ? 'bg-primary text-on-primary' : 'bg-transparent text-ink-2 hover:bg-hover hover:text-ink'}
    ${expanded ? '' : TOOLTIP}`;
}

/** Un enlace del menú del riel. Contraído solo se ve el ícono: el nombre accesible y el globo salen de la etiqueta. */
export default function RailItem({
  href,
  icon,
  label,
  expanded,
  active = false,
  count,
  countLabel,
}: {
  href: string;
  icon: string;
  label: string;
  expanded: boolean;
  active?: boolean;
  /** Pendientes: una insignia con el número (extendido) o un punto sobre el ícono (contraído). */
  count?: number;
  /** Cómo se lee el contador junto al nombre; por defecto, el número. */
  countLabel?: string;
}) {
  return (
    <a
      href={href}
      aria-label={count ? `${label}, ${countLabel ?? count}` : label}
      aria-current={active ? 'page' : undefined}
      data-tip={expanded ? undefined : label}
      className={railItemClass(expanded, active)}
    >
      <Icon path={icon} />
      {expanded && <span className="min-w-0 truncate">{label}</span>}
      {count ? (
        expanded ? (
          <span
            aria-hidden="true"
            className={`ml-auto min-w-5 rounded-pill px-1.5 text-center text-note font-semibold ${
              active ? 'bg-on-primary text-primary' : 'bg-primary text-on-primary'
            }`}
          >
            {count}
          </span>
        ) : (
          <span
            aria-hidden="true"
            className={`absolute top-2 left-7 size-2 rounded-full bg-accent-bright ring-2 ${active ? 'ring-primary' : 'ring-surface'}`}
          />
        )
      ) : null}
    </a>
  );
}
