import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { planInsights, type PlanInsights } from '../api/plan-insights.api';

/**
 * El plan, sus reservas y su última reseña. Solo la primera carga y `retry` muestran los marcadores (`loading`);
 * `reload` (al cerrar «Fechas y cupos») y la recarga al volver a la ventana o con «Actualizar datos» no parpadean.
 * `data` es null si el plan no existe o no es de la agencia.
 */
export function usePlanInsights(planId: string): {
  loading: boolean;
  error: string;
  data: PlanInsights | null;
  reload: () => Promise<void>;
  retry: () => void;
} {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<PlanInsights | null>(null);
  // Número de la carga más reciente: la respuesta de una anterior (o llegada tras desmontar) se ignora.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const thisLoad = ++latest.current;
    setError('');
    try {
      const result = await planInsights(planId);
      if (thisLoad === latest.current) setData(result);
    } catch (e) {
      if (thisLoad === latest.current) setError(errorMessage(e));
    } finally {
      if (thisLoad === latest.current) setLoading(false);
    }
  }, [planId]);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  // Una reserva hecha en la app con la página abierta. Sin marcadores; si falla se sigue viendo lo de antes y la
  // promesa se rechaza (para «Actualizar datos»). No pisa otra carga: si mientras tanto empezó una, se descarta.
  useLiveRefresh(async () => {
    if (loading) return;
    const own = latest.current;
    const result = await planInsights(planId);
    if (own !== latest.current) return;
    setData(result);
    setError('');
  });

  function retry() {
    setLoading(true);
    reload();
  }

  return { loading, error, data, reload, retry };
}
