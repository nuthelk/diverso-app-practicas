import { useEffect, useState } from 'react';
import { currentProfile, useAuth } from '../model/auth';

/** Si la cuenta puede usar el panel: `checking` mientras se lee el perfil, `traveler` si es de viajero. */
export type PanelAccess = 'checking' | 'allowed' | 'traveler';

/**
 * Decide si la cuenta de la sesión entra a las secciones de la agencia. El panel es solo para agencias: una cuenta de
 * viajero no entra aunque escriba la URL (el Starter la frena antes, esto cubre las direcciones directas).
 * Si el perfil no se puede leer no se bloquea: cada página muestra su propio error de carga y la base (RLS) es la
 * que protege los datos.
 */
export function usePanelAccess(): PanelAccess {
  const { userId } = useAuth();
  const [access, setAccess] = useState<PanelAccess>('checking');

  useEffect(() => {
    // Si el efecto se repite (otra sesión o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    setAccess('checking');
    (async () => {
      try {
        const profile = await currentProfile();
        if (active) setAccess(profile.rol === 'viajero' ? 'traveler' : 'allowed');
      } catch {
        if (active) setAccess('allowed');
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  return access;
}
