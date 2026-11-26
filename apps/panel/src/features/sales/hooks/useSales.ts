import { useEffect, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { mySales } from '../api/sales.api';
import type { SaleRow } from '../model/sales';

export interface SalesData {
  sales: SaleRow[];
  /** La comisión de la agencia; sin agencia, la de por defecto (12 %). */
  commissionPct: number;
}

/** Las ventas de la agencia y su comisión, cargadas al montar. */
export function useSales(): { loading: boolean; error: string; data: SalesData; reload: () => void } {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<SalesData>({ sales: [], commissionPct: 12 });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Si el efecto se repite (otro intento o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    setLoading(true);
    setError('');
    mySales()
      .then((r) => {
        if (active) setData({ sales: r.sales, commissionPct: r.agency?.comision_pct ?? 12 });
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

  return { loading, error, data, reload: () => setAttempt((n) => n + 1) };
}
