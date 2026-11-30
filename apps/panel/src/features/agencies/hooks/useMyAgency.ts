import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { myAgency } from '../api/agencies.api';
import type { Agency } from '../model/agency';

/**
 * La agencia de la cuenta, cargada al montar. `setData` deja cambiar la copia en pantalla después de guardar (el logo
 * o los datos de contacto) sin volver a pedirla.
 */
export function useMyAgency(): {
  loading: boolean;
  error: string;
  data: Agency | null;
  setData: Dispatch<SetStateAction<Agency | null>>;
  reload: () => void;
} {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<Agency | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Si el efecto se repite (Reintentar o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    setLoading(true);
    setError('');
    myAgency()
      .then((a) => {
        if (active) setData(a);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return { loading, error, data, setData, reload: () => setAttempt((n) => n + 1) };
}
