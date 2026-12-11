import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/model/auth';
import { sessionRedirect } from '@/features/auth/model/session';
import { initRail } from '@/shared/lib/rail';
import { initTheme } from '@/shared/lib/theme';
import Toast from '@/shared/ui/Toast';
import ConfirmDialog from '@/shared/ui/ConfirmDialog';
import Spinner from '@/shared/ui/Spinner';
import RouteAnnouncer from '../RouteAnnouncer';

/**
 * Layout raíz: envuelve TODAS las rutas, también login, admin y la página de error.
 * Arranca el tema, aplica el guard de sesión, muestra un spinner mientras Supabase dice si hay sesión, y monta una
 * sola vez el Toast, el diálogo de confirmación globales y el anunciador de rutas para lectores de pantalla.
 */
export default function RootLayout() {
  const { ready, userId } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // El tema (Sistema / Claro / Oscuro) vale para todo el panel, también login y admin. Se inicia una sola vez.
  useEffect(() => initTheme(), []);

  // El riel lateral recuerda en el dispositivo si quedó extendido.
  useEffect(() => initRail(), []);

  // Guard de sesión: la decisión vive en session.ts (sin sesión → /login; con sesión en /login → /starter).
  useEffect(() => {
    if (!ready) return;
    const destination = sessionRedirect(pathname, userId);
    if (destination) navigate(destination);
  }, [ready, userId, pathname, navigate]);

  return (
    <>
      {!ready ? <LoadingScreen /> : <Outlet />}

      <Toast />
      <ConfirmDialog />
      <RouteAnnouncer />
    </>
  );
}

/** Spinner de pantalla completa: mientras se sabe si hay sesión (y mientras el router resuelve la primera ruta). */
export function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-label="Cargando">
      <Spinner />
    </div>
  );
}
