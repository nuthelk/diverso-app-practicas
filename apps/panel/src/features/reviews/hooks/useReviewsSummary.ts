import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { myReviewsSummary } from '../api/summary.api';
import { useReviewChanges } from '../model/review-changes';
import type { ReviewsSummary } from '../model/summary';

/**
 * La calificación general de la agencia (distribución, promedio por plan y reseñas sin responder). Carga al montar
 * (`reload` la pide de nuevo tras un error) y se vuelve a leer en silencio cuando se publica una respuesta, al volver
 * a la ventana y con «Actualizar datos»: si esa lectura falla se queda con lo que tenía.
 */
export function useReviewsSummary() {
  const { version } = useReviewChanges();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<ReviewsSummary | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Cuenta las lecturas: una respuesta que llega después de otra lectura se descarta. */
  const reads = useRef(0);
  /** Ya hay algo que mostrar: una lectura que falla después no lo reemplaza por un error. */
  const shown = useRef(false);

  useEffect(() => {
    // Si el efecto se repite (Reintentar, una respuesta nueva o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    reads.current++;
    myReviewsSummary()
      .then((fresh) => {
        if (!active) return;
        shown.current = true;
        setSummary(fresh);
        setError('');
      })
      .catch((e) => {
        if (active && !shown.current) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, version]);

  useLiveRefresh(async () => {
    if (loading) return;
    const own = reads.current;
    const fresh = await myReviewsSummary();
    if (own !== reads.current) return;
    shown.current = true;
    setSummary(fresh);
    setError('');
  });

  return {
    loading,
    error,
    summary,
    reload: () => {
      setLoading(true);
      setError('');
      setAttempt((n) => n + 1);
    },
  };
}
