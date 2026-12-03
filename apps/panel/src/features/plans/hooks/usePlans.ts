import { useCallback, useEffect, useRef, useState } from 'react';
import { mySales } from '@/features/sales/api/sales.api';
import { errorMessage } from '@/shared/api/errors';
import { confirm } from '@/shared/lib/confirm';
import { notify } from '@/shared/lib/toast';
import { useRefreshOnFocus } from '@/shared/lib/useRefreshOnFocus';
import { publishPlan } from '../api/plans.api';
import { upcomingDates, type Plan } from '../model/plan';

/**
 * La lista de planes de la agencia y la acción de publicarlos o despublicarlos (con confirmación).
 * Solo la primera carga y `reintentar` muestran los marcadores (`cargando`); `recargar` tras un cambio no parpadea, y
 * tampoco al volver a la ventana.
 */
export function usePlans(): {
  loading: boolean;
  error: string;
  data: Plan[];
  reload: () => Promise<void>;
  retry: () => void;
  togglePublished: (p: Plan) => Promise<void>;
} {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [plans, setPlans] = useState<Plan[]>([]);
  // Número de la carga más reciente: la respuesta de una carga anterior (o llegada tras desmontar) se ignora.
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const thisLoad = ++latest.current;
    setError('');
    try {
      const r = await mySales();
      if (thisLoad === latest.current) setPlans(r.plans);
    } catch (e) {
      if (thisLoad === latest.current) setError(errorMessage(e));
    } finally {
      if (thisLoad === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return () => {
      latest.current++;
    };
  }, [reload]);

  // Una reserva hecha en la app mientras la lista estaba abierta (sin esto, «Cancelar salida» no aparecía).
  useRefreshOnFocus(() => void reload());

  function retry() {
    setLoading(true);
    reload();
  }

  async function togglePublished(p: Plan) {
    const published = p.estado === 'publicado';
    const noDates = upcomingDates(p).length === 0;
    const proceed = await confirm(
      published
        ? {
            title: `¿Despublicar «${p.titulo}»?`,
            message: 'Los viajeros dejarán de verlo en la app y no podrán hacer reservas nuevas. Podrás publicarlo de nuevo cuando quieras.',
            confirmLabel: 'Despublicar',
          }
        : {
            title: `¿Publicar «${p.titulo}»?`,
            message:
              'Los viajeros lo verán en la app y podrán reservar.' +
              (noDates ? ' Todavía no tiene fechas con cupos, así que nadie podrá reservar hasta que agregues alguna.' : ''),
            confirmLabel: 'Publicar',
          },
    );
    if (!proceed) return;
    try {
      await publishPlan(p.id, !published);
      notify(published ? 'Plan pasado a borrador.' : 'Plan publicado: ya lo ven los viajeros.');
      await reload();
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  return { loading, error, data: plans, reload, retry, togglePublished };
}
