/** El menú del panel de agencias (el riel lateral y la barra inferior del celular) y su estado activo. */

export interface NavItem {
  path: string;
  label: string;
  /** Trazo (`d`) del ícono de 24 × 24, en línea. */
  icon: string;
  /** Pendientes por atender (p. ej. reseñas sin responder): una insignia junto a la etiqueta; sin él no se dibuja nada. */
  count?: number;
  /** Cómo se lee el contador junto al nombre («2 reseñas sin responder»); sin él se lee el número. */
  countLabel?: string;
}

/** Un grupo del riel; sin `label` es el grupo principal, que no lleva encabezado. */
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        path: '/dashboard',
        label: 'Resumen',
        icon: 'M4.5 3h4A1.5 1.5 0 0 1 10 4.5v6a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 3 10.5v-6A1.5 1.5 0 0 1 4.5 3zM15.5 3h4A1.5 1.5 0 0 1 21 4.5v2A1.5 1.5 0 0 1 19.5 8h-4A1.5 1.5 0 0 1 14 6.5v-2A1.5 1.5 0 0 1 15.5 3zM15.5 12h4a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-6a1.5 1.5 0 0 1 1.5-1.5zM4.5 16h4a1.5 1.5 0 0 1 1.5 1.5v2A1.5 1.5 0 0 1 8.5 21h-4A1.5 1.5 0 0 1 3 19.5v-2A1.5 1.5 0 0 1 4.5 16z',
      },
      {
        path: '/planes',
        label: 'Planes',
        icon: 'M14.1 5.55a2 2 0 0 0 1.8 0l3.65-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.55 2.27a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0l-3.65 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9L8.1 3.45a2 2 0 0 1 1.8 0zM15 5.76v15M9 3.24v15',
      },
      {
        path: '/ventas',
        label: 'Ventas',
        icon: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2zM13 5v2M13 17v2M13 11v2',
      },
      { path: '/estadisticas', label: 'Estadísticas', icon: 'M3 3v16a2 2 0 0 0 2 2h16M18 17V9M13 17V5M8 17v-3' },
      {
        path: '/resenas',
        label: 'Reseñas',
        icon: 'M12 2.8l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 17.13l-5.62 2.97 1.07-6.27L2.9 9.4l6.3-.9z',
      },
    ],
  },
  {
    label: 'Pagos',
    items: [
      {
        path: '/liquidaciones',
        label: 'Liquidaciones',
        icon: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
      },
      {
        path: '/cuenta-dispersiones',
        label: 'Cuenta para dispersiones',
        icon: 'M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z',
      },
    ],
  },
  {
    label: 'Agencia',
    items: [
      {
        path: '/perfil',
        label: 'Perfil de la agencia',
        icon: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01',
      },
    ],
  },
];

/** Todas las secciones del menú, en el orden del riel. */
export const SECTIONS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/** Una de las secciones del menú (por su ruta), para armar las pestañas del celular con los mismos íconos. */
function section(path: string): NavItem {
  return SECTIONS.find((s) => s.path === path)!;
}

/**
 * La barra inferior del celular: lo del día a día; el resto está en «Más», que abre el riel. «Pagos» lleva a las
 * liquidaciones.
 */
export const TABS: NavItem[] = [
  section('/dashboard'),
  section('/planes'),
  section('/ventas'),
  { ...section('/liquidaciones'), label: 'Pagos' },
];

/** La ruta es la de la sección o cuelga de ella (`/planes/nuevo` está en `/planes`). */
export function isActive(path: string, sectionPath: string): boolean {
  return path === sectionPath || path.startsWith(sectionPath + '/');
}

/** La sección a la que pertenece la ruta; null en páginas fuera del menú (p. ej. el registro de la agencia). */
export function currentSection(path: string): NavItem | null {
  return SECTIONS.find((s) => isActive(path, s.path)) ?? null;
}
