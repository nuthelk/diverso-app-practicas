import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { pendingConsents } from '@/features/legal/api/legal.api';
import { errorMessage } from '@/shared/api/errors';
import { currentProfile, useAuth } from '../model/auth';

/**
 * Decide a dónde va quien acaba de entrar: admin → /admin; cuenta de viajero → ninguna parte (`travelerAccount`: el
 * panel es solo para agencias); agencia sin registro → /onboarding (el registro incluye la
 * autorización); con consentimientos pendientes → /consentimiento; si no, al resumen.
 * Si no se puede decidir devuelve el `error` (texto legible) y `retry` para volver a probar.
 */
export function useStarterDestination(): { error: string; travelerAccount: boolean; retry: () => void } {
  const { ready, userId } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [travelerAccount, setTravelerAccount] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!ready || !userId) return;
    // Si el efecto se repite (otro intento, otra sesión o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    setError('');
    setTravelerAccount(false);
    (async () => {
      try {
        const profile = await currentProfile();
        if (!active) return;
        if (profile.rol === 'admin') return navigate('/admin');
        if (profile.rol === 'viajero') return setTravelerAccount(true);
        const agency = await myAgency();
        if (!active) return;
        if (!agency) return navigate('/onboarding');
        const pending = await pendingConsents();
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

  return { error, travelerAccount, retry: () => setAttempt((n) => n + 1) };
}
