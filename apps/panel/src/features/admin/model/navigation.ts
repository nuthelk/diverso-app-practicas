import { ICONS } from '@/shared/ui/icons';
import type { NavGroup, NavItem } from '@/shared/ui/rail/navigation';

/** El menú de las pantallas de administración (el riel lateral y la barra inferior del celular), con los tipos del marco compartido. */

export const ADMIN_SECTIONS = {
  agencies: { path: '/admin', label: 'Agencias', icon: ICONS['shield-check'] },
  payouts: { path: '/admin/dispersiones', label: 'Dispersiones', icon: ICONS.wallet },
} satisfies Record<string, NavItem>;

export const ADMIN_GROUPS: NavGroup[] = [{ items: [ADMIN_SECTIONS.agencies, ADMIN_SECTIONS.payouts] }];

/** La barra inferior del celular lleva las mismas dos secciones. */
export const ADMIN_TABS: NavItem[] = [ADMIN_SECTIONS.agencies, ADMIN_SECTIONS.payouts];
