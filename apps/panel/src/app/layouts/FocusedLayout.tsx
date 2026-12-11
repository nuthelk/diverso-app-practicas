import { useRef } from 'react';
import { Outlet } from 'react-router';
import TravelerAccountNotice from '@/features/auth/components/TravelerAccountNotice';
import { usePanelAccess } from '@/features/auth/hooks/usePanelAccess';
import { LoadingScreen } from './RootLayout';

/**
 * Pantallas de la agencia sin el riel (hoy, el registro de la agencia): la misma guarda que `PanelLayout`, pero la
 * página trae su propia barra. El layout pone el enlace «Saltar al contenido» y el `<main>`.
 */
export default function FocusedLayout() {
  const access = usePanelAccess();
  const main = useRef<HTMLElement>(null);

  if (access === 'checking') return <LoadingScreen />;
  if (access === 'traveler') return <TravelerAccountNotice />;

  return (
    <>
      <button type="button" className="skip-link print:hidden" onClick={() => main.current?.focus()}>
        Saltar al contenido
      </button>
      <main id="main-content" tabIndex={-1} ref={main} className="outline-none">
        <Outlet />
      </main>
    </>
  );
}
