import type { ReactNode } from 'react';
import Avatar from '@/shared/ui/Avatar';
import PanelFrame from '@/shared/ui/rail/PanelFrame';
import { useAuth } from '@/features/auth/model/auth';
import { useSignOut } from '@/features/auth/hooks/useSignOut';
import { ADMIN_GROUPS, ADMIN_SECTIONS, ADMIN_TABS } from '../model/navigation';

const BRAND = { href: '#/admin', label: 'Diverso, administración, ir a agencias', subtitle: 'Administración' };

/**
 * El marco de las pantallas de administración: el mismo riel y el mismo «Modo de prueba» que el panel de agencias, con
 * Agencias y Dispersiones y la cuenta «Administración» (su correo bajo el nombre).
 */
export default function AdminShell({ active, children }: { active: keyof typeof ADMIN_SECTIONS; children: ReactNode }) {
  const { email } = useAuth();
  const signOut = useSignOut();
  const section = ADMIN_SECTIONS[active];

  return (
    <PanelFrame
      brand={BRAND}
      groups={ADMIN_GROUPS}
      tabs={ADMIN_TABS}
      activePath={section.path}
      title={section.label}
      account={{
        name: 'Administración',
        avatar: (size) => <Avatar initials="Administración" size={size} />,
        // Siempre un nodo, aunque aún no haya correo.
        status: <>{email}</>,
        onSignOut: () => void signOut(),
      }}
    >
      {children}
    </PanelFrame>
  );
}
