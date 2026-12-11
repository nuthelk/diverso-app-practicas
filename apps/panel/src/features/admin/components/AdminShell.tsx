import type { ReactNode } from 'react';
import Avatar from '@/shared/ui/Avatar';
import { ICONS } from '@/shared/ui/icons';
import { useAuth } from '@/features/auth/model/auth';
import PanelFrame from '@/features/agencies/components/rail/PanelFrame';
import type { NavGroup, NavItem } from '@/features/agencies/model/navigation';

const BRAND = { href: '#/admin', label: 'Diverso, administración, ir a agencias', subtitle: 'Administración' };

const AGENCIES: NavItem = {
  path: '/admin',
  label: 'Agencias',
  icon: ICONS['shield-check'],
};
const PAYOUTS: NavItem = {
  path: '/admin/dispersiones',
  label: 'Dispersiones',
  icon: ICONS.wallet,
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
