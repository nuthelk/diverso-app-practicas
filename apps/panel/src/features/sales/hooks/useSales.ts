import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { mySales } from '../api/sales.api';
import { NO_RANGE, tripRangeQuery, type SaleRow, type TripRange } from '../model/sales';

export interface SalesData {
  sales: SaleRow[];
  /** La comisión de la agencia; sin agencia, la de por defecto (12 %). */
  commissionPct: number;
}

/**
 * Las ventas de la agencia y su comisión, de los viajes en [range] (sin fechas: las últimas 200 creadas). Solo la
 * primera carga muestra los marcadores (`loading`) y, si falla, el error de la página (`error`); al cambiar las fechas
 * se siguen viendo las ventas anteriores mientras llegan las nuevas (`updating`) y, si fallan, lo dice `updateError`.
 * Al volver a la ventana y con «Actualizar datos» se vuelven a pedir en silencio, con las fechas de ese momento.
 */
export function useSales(range: TripRange = NO_RANGE): {
  loading: boolean;
  updating: boolean;
  error: string;
  updateError: string;
  data: SalesData;
  reload: () => void;
} {
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [updateError, setUpdateError] = useState('');
  const [data, setData] = useState<SalesData>({ sales: [], commissionPct: 12 });
  const [attempt, setAttempt] = useState(0);
  // Número de la carga más reciente: la respuesta de una anterior (otras fechas, o llegada tras desmontar) se ignora.
  const latest = useRef(0);
  // Si ya hubo datos, una carga nueva no vuelve a los marcadores.
  const loaded = useRef(false);
  const { from, to } = range;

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
    mySales(tripRangeQuery({ from, to }))
      .then((r) => {
        if (own !== latest.current) return;
        setData(toSalesData(r));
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
  }, [from, to, attempt]);

  // Sin marcadores y con las fechas elegidas. Si falla, se siguen viendo las de antes y la promesa se rechaza (para
  // «Actualizar datos»); si funciona, quita el error que hubiera. No pisa otra carga: si mientras tanto empezó una
  // (otras fechas), se descarta esta respuesta.
  useLiveRefresh(async () => {
    if (loading || updating) return;
    const own = latest.current;
    const r = await mySales(tripRangeQuery({ from, to }));
    if (own !== latest.current) return;
    setData(toSalesData(r));
    loaded.current = true;
    setError('');
    setUpdateError('');
  });

  return { loading, updating, error, updateError, data, reload: () => setAttempt((n) => n + 1) };
}

function toSalesData(r: Awaited<ReturnType<typeof mySales>>): SalesData {
  return { sales: r.sales, commissionPct: r.agency?.comision_pct ?? 12 };
}
