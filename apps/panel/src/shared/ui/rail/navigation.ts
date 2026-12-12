/** Los tipos y reglas de navegación del marco del panel (el riel lateral y la barra inferior del celular). */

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

/** La ruta es la de la sección o cuelga de ella (`/planes/nuevo` está en `/planes`). */
export function isActive(path: string, sectionPath: string): boolean {
  return path === sectionPath || path.startsWith(sectionPath + '/');
}

/** La sección de `sections` a la que pertenece la ruta; null en páginas fuera del menú (p. ej. el registro de la agencia). */
export function currentSection(sections: NavItem[], path: string): NavItem | null {
  return sections.find((s) => isActive(path, s.path)) ?? null;
}
