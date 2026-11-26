import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/model/auth';
import { myAgency } from '../api/agencies.api';
import { useAgencyChanges } from '../model/agency-changes';
import type { Agency } from '../model/agency';

/**
 * La agencia que muestra el marco (nombre, logo y estado en el menú de cuenta, y el aviso de verificación).
 * Se vuelve a leer al navegar (`path`: cambios de verificación sin F5) y cuando una página avisa que la cambió (el logo
 * del perfil). Sin agencia el marco sigue funcionando; cada página muestra su propio error de carga.
 */
export function useShellAgency(path: string): Agency | null {
  const { userId } = useAuth();
  const { version } = useAgencyChanges();
  const [agency, setAgency] = useState<Agency | null>(null);

  useEffect(() => {
    if (!userId) return;
    // Las lecturas se pueden cruzar (navegar mientras cambia el logo): solo cuenta la última pedida. Lo decide la
    // bandera `active`, que apaga la limpieza del efecto anterior.
    let active = true;
    myAgency()
      .then((a) => {
        if (active) setAgency(a);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, path, version]);

  return agency;
}
