import { useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/model/auth';
import { backDestination } from '../model/back';

/**
 * «Volver» de un documento legal: atrás si la pestaña tiene historial; si se abrió en una pestaña nueva, al resumen con
 * sesión o a iniciar sesión sin ella (la regla vive en `backDestination`).
 */
export function useLegalBack(): () => void {
  const { userId } = useAuth();
  const navigate = useNavigate();
  return () => {
    const destination = backDestination(history.length, !!userId);
    if (destination === 'back') history.back();
    else navigate(destination);
  };
}
