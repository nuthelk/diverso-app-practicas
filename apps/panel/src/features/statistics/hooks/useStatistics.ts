import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { agencySales } from '@/features/sales/api/sales.api';
import { myPlans } from '@/features/plans/api/plans.api';
import { bookingRefunds, cancellationOrigins, reviewsSince } from '../api/statistics.api';
import { previousPeriod, type StatsPeriod } from '../model/period';
import type { StatisticsData } from '../model/statistics';

/**
 * Todo lo que necesita Estadísticas para [period]: la agencia; a la vez, las ventas del período y del anterior, los
 * planes (salidas y cupos) y las reseñas desde el inicio del anterior; y después, el origen y los reembolsos de las
 * reservas canceladas de los dos períodos (sin canceladas no se consultan). Se rechaza si algo falla.
 */
async function loadStatistics(period: StatsPeriod): Promise<StatisticsData> {
  const previous = previousPeriod(period);
  const agency = await myAgency();
  const base = { agency, period, previous };
  if (!agency) return { ...base, sales: [], previousSales: [], plans: [], cancellations: [], refunds: [], reviews: [] };
  const [sales, previousSales, plans, reviews] = await Promise.all([
    agencySales(agency.id, period.from, period.to),
    agencySales(agency.id, previous.from, previous.to),
    myPlans(agency.id),
    reviewsSince(previous.from),
  ]);
  const cancelled = [...new Set([...sales, ...previousSales].filter((r) => r.booking_estado === 'cancelada').map((r) => r.booking_id))];
  const [cancellations, refunds] =
    cancelled.length > 0 ? await Promise.all([cancellationOrigins(cancelled), bookingRefunds(cancelled)]) : [[], []];
  return { ...base, sales, previousSales, plans, cancellations, refunds, reviews };
}

/**
 * Los datos de Estadísticas del período elegido. Solo la primera carga muestra los marcadores (`loading`) y, si falla,
 * el error de la página (`error`); al cambiar de período se siguen viendo las cifras anteriores mientras llegan las
 * nuevas (`updating`) y, si fallan, lo dice `updateError`. Al volver a la ventana y con «Actualizar datos» se vuelven a
 * pedir en silencio, con el período de ese momento: si falla, se siguen viendo las de antes y la promesa se rechaza.
 * Solo vale la respuesta de la carga más reciente (otro período, o llegada tras desmontar): las viejas se ignoran.
 */
export function useStatistics(period: StatsPeriod): {
  loading: boolean;
  updating: boolean;
  error: string;
  updateError: string;
  data: StatisticsData | null;
  reload: () => void;
} {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [updateError, setUpdateError] = useState('');
  const [data, setData] = useState<StatisticsData | null>(null);
  const [attempt, setAttempt] = useState(0);
  // Número de la carga más reciente.
  const latest = useRef(0);
  // Si ya hubo datos, una carga nueva no vuelve a los marcadores.
  const loaded = useRef(false);
  const { kind, from, to } = period;

  useEffect(() => {
    const own = ++latest.current;
    const first = !loaded.current;
    if (first) {
      setLoading(true);
      setError('');
    } else {
      setUpdating(true);
      setUpdateError('');
    }
    loadStatistics({ kind, from, to })
      .then((d) => {
        if (own !== latest.current) return;
        setData(d);
        loaded.current = true;
      })
      .catch((e) => {
        if (own === latest.current) (first ? setError : setUpdateError)(errorMessage(e));
      })
      .finally(() => {
        if (own !== latest.current) return;
        setLoading(false);
        setUpdating(false);
      });
    return () => {
      latest.current++;
    };
  }, [kind, from, to, attempt]);

  // Sin marcadores. No pisa otra carga: si mientras tanto empezó una (otro período), se descarta esta respuesta.
  useLiveRefresh(async () => {
    if (loading || updating) return;
    const own = latest.current;
    const d = await loadStatistics({ kind, from, to });
    if (own !== latest.current) return;
    setData(d);
    loaded.current = true;
    setError('');
    setUpdateError('');
  });

  return { loading, updating, error, updateError, data, reload: () => setAttempt((n) => n + 1) };
}
