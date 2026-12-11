import { Outlet } from 'react-router';
import Shell from '@/features/agencies/components/Shell';
import TravelerAccountNotice from '@/features/auth/components/TravelerAccountNotice';
import { usePanelAccess } from '@/features/auth/hooks/usePanelAccess';
import { LoadingScreen } from './RootLayout';

/**
 * Las secciones de la agencia: todas van dentro del marco con navegación (`Shell`). Es una ruta sin `path`.
 * Una cuenta de viajero no entra a ninguna: ve el aviso en lugar del panel, también si escribe la URL.
 */
export default function PanelLayout() {
  const access = usePanelAccess();

  if (access === 'checking') return <LoadingScreen />;
  if (access === 'traveler') return <TravelerAccountNotice />;

  return (
    <Shell>
      <Outlet />
    </Shell>
  );
}
