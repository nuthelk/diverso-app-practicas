import type { ReactNode } from 'react';
import Avatar from '@/shared/ui/Avatar';
import { useAuth } from '@/features/auth/model/auth';
import PanelFrame from '@/features/agencies/components/rail/PanelFrame';
import type { NavGroup, NavItem } from '@/features/agencies/model/navigation';

const BRAND = { href: '#/admin', label: 'Diverso, administración, ir a agencias', subtitle: 'Administración' };

const AGENCIES: NavItem = {
  path: '/admin',
  label: 'Agencias',
  icon: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4',
};
const PAYOUTS: NavItem = {
  path: '/admin/dispersiones',
  label: 'Dispersiones',
  icon: 'M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4',
};

const GROUPS: NavGroup[] = [{ items: [AGENCIES, PAYOUTS] }];
const TABS: NavItem[] = [AGENCIES, PAYOUTS];

/**
 * El marco de las pantallas de administración: el mismo riel y el mismo «Modo de prueba» que el panel de agencias, con
 * Agencias y Dispersiones y la cuenta «Administración» (su correo bajo el nombre).
 */
export default function AdminShell({ active, children }: { active: 'agencies' | 'payouts'; children: ReactNode }) {
  const { email } = useAuth();
  const section = active === 'agencies' ? AGENCIES : PAYOUTS;

  return (
    <PanelFrame
      brand={BRAND}
      groups={GROUPS}
      tabs={TABS}
      activePath={section.path}
      title={section.label}
      account={{
        name: 'Administración',
        avatar: (size) => <Avatar initials="Administración" size={size} />,
        // Siempre un nodo, aunque aún no haya correo.
        status: <>{email}</>,
      }}
    >
      {children}
    </PanelFrame>
  );
}
