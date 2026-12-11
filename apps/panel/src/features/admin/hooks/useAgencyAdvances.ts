import { useCallback, useEffect, useRef, useState } from 'react';
import { payoutAccountSummaries } from '@/features/settlements/api/settlements.api';
import type { PayoutAccountSummary } from '@/features/settlements/model/settlements';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { paidAdvances } from '../api/advances.api';
import { advanceTotals } from '../model/admin';

interface AdvancesData {
  accounts: PayoutAccountSummary[];
  totals: Map<string, number>;
}

async function read(): Promise<AdvancesData> {
  const [accounts, payments] = await Promise.all([payoutAccountSummaries(), paidAdvances()]);
  return { accounts, totals: advanceTotals(payments) };
}

/**
 * La tabla «Anticipos por agencia» de la verificación: la cuenta para dispersiones de cada agencia y cuánto se le ha
 * anticipado. Carga aparte de la cola de agencias, así que si falla la cola sigue funcionando; al volver a la ventana y
 * con «Actualizar datos» se lee en silencio y, si esa lectura falla, se queda con lo que tenía.
 */
export function useAgencyAdvances() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<AdvancesData>({ accounts: [], totals: new Map() });
  /** Cuenta las lecturas: una respuesta que llega después de otra lectura se descarta. */
  const reads = useRef(0);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const own = ++reads.current;
    setLoading(true);
    setError('');
    try {
      const fresh = await read();
      if (mounted.current && own === reads.current) setData(fresh);
    } catch (e) {
      if (mounted.current && own === reads.current) setError(errorMessage(e));
    } finally {
      if (mounted.current && own === reads.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  useLiveRefresh(async () => {
    if (loading) return;
    const own = reads.current;
    const fresh = await read();
    if (!mounted.current || own !== reads.current) return;
    setData(fresh);
    setError('');
  });

  return {
    loading,
    error,
    reload: load,
    accountOf: (agencyId: string) => data.accounts.find((a) => a.agency_id === agencyId),
    advancedTo: (agencyId: string) => data.totals.get(agencyId) ?? 0,
  };
}
