import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { miAgencia } from '@/features/agencias/api/agencias.api';
import { consentimientosPendientes } from '@/features/legal/api/legal.api';
import { errorMessage } from '@/shared/api/errors';
import { currentProfile, useAuth } from '../model/auth';

/**
 * Decide a dónde va quien acaba de entrar: admin → /admin; agencia sin registro → /onboarding (el registro incluye la
 * autorización); con consentimientos pendientes → /consentimiento; si no, al resumen.
 * Si no se puede decidir devuelve el `error` (texto legible) y `retry` para volver a probar.
 */
export function useStarterDestination(): { error: string; retry: () => void } {
  const { ready, userId } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready || !userId) return;
    // Si el efecto se repite (otro intento, otra sesión o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    setError('');
    (async () => {
      try {
        const profile = await currentProfile();
        if (!active) return;
        if (profile.rol === 'admin') return navigate('/admin');
        const agency = await miAgencia();
        if (!active) return;
        if (!agency) return navigate('/onboarding');
        const pending = await consentimientosPendientes();
        if (!active) return;
        navigate(pending.length > 0 ? '/consentimiento' : '/dashboard');
      } catch (e) {
        // Mandar a /login con sesión abierta rebota otra vez aquí: se avisa y se deja elegir.
        if (active) setError(errorMessage(e));
      }
    })();
    return () => {
      active = false;
    };
  }, [attempt, ready, userId, navigate]);

  return { error, retry: () => setAttempt((n) => n + 1) };
}
