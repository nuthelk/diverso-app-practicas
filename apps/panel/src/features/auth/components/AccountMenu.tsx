import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import Avatar from '@/shared/ui/Avatar';
import Icon from '@/shared/ui/Icon';
import SegmentedControl from '@/shared/ui/SegmentedControl';
import { ICONS } from '@/shared/ui/icons';
import { chooseTheme, useTheme, type ThemePreference } from '@/shared/lib/theme';
import { useSignOut } from '../hooks/useSignOut';

const THEME_OPTIONS = [
  { value: 'system', label: 'Sistema', icon: ICONS.monitor },
  { value: 'light', label: 'Claro', icon: ICONS.sun },
  { value: 'dark', label: 'Oscuro', icon: ICONS.moon },
];

const ITEM_CLASS =
  'flex min-h-11 w-full items-center gap-3 rounded-field px-3 text-left text-body font-semibold text-ink transition-colors hover:bg-fog-2';

/**
 * El menú de la cuenta, único en todo el panel: quién eres (título y estado), Términos y privacidad, el tema
 * (Sistema / Claro / Oscuro, el ÚNICO control de tema) y Cerrar sesión. No lista las secciones del panel; solo los
 * `links` propios de la cuenta que le pase quien lo usa (el perfil de la agencia).
 * El botón es una píldora sin borde con el avatar en un círculo; se adapta al fondo: sobre el monte (`.canopy`) es
 * transparente y de tinta clara.
 */
export default function AccountMenu({
  title,
  status,
  avatar,
  links = [],
}: {
  /** Nombre de la cuenta (la agencia); vacío mientras carga. */
  title: string;
  /** Ciudad, verificación… bajo el título dentro del menú. */
  status?: ReactNode;
  /**
   * Imagen de la cuenta en el tamaño (px) que pida; por defecto las iniciales del título. `round`: el botón la pide en
   * un círculo; el panel, con su forma de siempre.
   */
  avatar?: (size: number, options: { round: boolean }) => ReactNode;
  /** Páginas de la cuenta (`path` del panel, sin `#`) que van arriba de Términos; la ruta actual lleva `aria-current`. */
  links?: { path: string; text: string; icon: string }[];
}) {
  const uid = useId();
  const panelId = `${uid}-panel`;
  const themeLabelId = `${uid}-theme`;

  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Los oyentes de la ventana se registran una vez: leen si está abierto en el momento del evento.
  const openRef = useRef(open);
  openRef.current = open;

  const { preference } = useTheme();
  const signOut = useSignOut();
  const currentPath = useLocation().pathname;

  // Al navegar se cierra (el menú no sigue abierto sobre la sección nueva).
  useEffect(() => {
    setOpen(false);
  }, [currentPath]);

  // Al abrir, el foco entra por su primer control (el efecto corre cuando el panel ya está dibujado).
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>('a[href], button')?.focus();
  }, [open]);

  function openMenu() {
    setOpen(true);
  }

  function closeMenu(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) button.current?.focus();
  }

  // Oyentes en `window`: Escape cierra y un clic fuera también.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && openRef.current) {
        setOpen(false);
        button.current?.focus();
      }
    }
    function handleWindowClick(e: MouseEvent) {
      if (openRef.current && !root.current?.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('click', handleWindowClick);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('click', handleWindowClick);
    };
  }, []);

  function handleBlur(e: FocusEvent) {
    const nextFocus = e.relatedTarget as Node | null;
    if (open && nextFocus && !root.current?.contains(nextFocus)) closeMenu();
  }

  return (
    <div className="relative" ref={root} onBlur={handleBlur}>
      <button
        type="button"
        ref={button}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-pill bg-surface py-1 pr-2.5 pl-1.5 text-ink transition-colors
      hover:bg-fog-2 in-[.canopy]:bg-transparent in-[.canopy]:text-on-forest in-[.canopy]:hover:bg-forest-2"
        aria-label={title ? `Cuenta de ${title}` : 'Cuenta'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault();
            openMenu();
          }
        }}
      >
        {avatar ? avatar(32, { round: true }) : <Avatar initials={title} size={32} round />}
        <Icon path={ICONS.chevron} className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div
        id={panelId}
        ref={panel}
        hidden={!open}
        role="group"
        aria-label="Cuenta"
        className="appear absolute top-[calc(100%+8px)] right-0 z-[60] w-[292px] max-w-[calc(100vw-24px)] rounded-leaf border border-line
      bg-surface p-2 text-ink shadow-[0_18px_40px_-12px_rgb(0_0_0/0.35)] [--focus-halo:var(--halo)]"
      >
        <div className="mb-1.5 flex items-center gap-3 border-b border-line px-2 pt-2 pb-3">
          {avatar ? avatar(42, { round: false }) : <Avatar initials={title} size={42} />}
          <div className="min-w-0">
            <p className="font-bold leading-tight [overflow-wrap:anywhere]">{title}</p>
            {status != null && status !== false && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-detail text-ink-2">{status}</div>
            )}
          </div>
        </div>

        {links.map((e) => (
          <a key={e.path} href={'#' + e.path} className={ITEM_CLASS} aria-current={currentPath === e.path ? 'page' : undefined}>
            <Icon path={e.icon} />
            {e.text}
          </a>
        ))}

        <a href="#/legal/terminos-agencias" className={ITEM_CLASS}>
          <Icon path={ICONS.document} />
          Términos y privacidad
        </a>

        <div className="px-2 pt-2 pb-2.5">
          <span id={themeLabelId} className="mb-1.5 block text-detail font-bold text-ink-2">
            Tema
          </span>
          <SegmentedControl options={THEME_OPTIONS} value={preference} labelledBy={themeLabelId} onChange={(v) => chooseTheme(v as ThemePreference)} />
        </div>

        <div className="mt-1 border-t border-line pt-1.5">
          <button
            type="button"
            className={ITEM_CLASS}
            onClick={() => {
              closeMenu();
              signOut();
            }}
          >
            <Icon path={ICONS.logout} />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
