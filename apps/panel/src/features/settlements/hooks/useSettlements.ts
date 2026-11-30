import { useCallback, useEffect, useRef, useState } from 'react';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { errorMessage } from '@/shared/api/errors';
import type { Agency } from '@/features/agencies/model/agency';
import { mySettlements, payoutAccountSummaries, servicesRendered } from '../api/settlements.api';
import type { PayoutAccountSummary, Settlement } from '../model/settlements';

export interface SettlementsData {
  agency: Agency | null;
  settlements: Settlement[];
  account: PayoutAccountSummary | null;
  /** Servicios prestados (null si no se pudieron contar: la página simplemente no explica el anticipo). */
  services: number | null;
}

const NO_DATA: SettlementsData = { agency: null, settlements: [], account: null, services: null };

/** Las liquidaciones de la agencia, su cuenta para dispersiones (resumida) y cuántos servicios lleva prestados. */
export function useSettlements() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<SettlementsData>(NO_DATA);

  // Solo la última carga escribe: una respuesta vieja (o llegada tras desmontar) se ignora.
  const lastLoad = useRef(0);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const thisLoad = ++lastLoad.current;
    const isCurrent = () => mounted.current && thisLoad === lastLoad.current;
    setLoading(true);
    setError('');
    try {
      const agency = await myAgency();
      if (!isCurrent()) return;
      if (agency) {
        const [settlements, accounts, rendered] = await Promise.all([
          mySettlements(agency.id),
          payoutAccountSummaries(),
          servicesRendered(agency.id).catch(() => null),
        ]);
        if (!isCurrent()) return;
        setData({
          agency,
          settlements,
          account: accounts.find((c) => c.agency_id === agency.id) ?? null,
          services: rendered,
        });
      } else {
        setData((prev) => ({ ...prev, agency: null }));
      }
    } catch (e) {
      if (isCurrent()) setError(errorMessage(e));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return { loading, error, data, reload: load };
}
