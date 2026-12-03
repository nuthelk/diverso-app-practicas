import { useCallback, useEffect, useRef, useState } from 'react';
import { myAgency } from '@/features/agencies/api/agencies.api';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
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

/** Lo que muestra la página; null si la cuenta todavía no tiene agencia. */
async function fetchSettlements(): Promise<SettlementsData | null> {
  const agency = await myAgency();
  if (!agency) return null;
  const [settlements, accounts, rendered] = await Promise.all([
    mySettlements(agency.id),
    payoutAccountSummaries(),
    servicesRendered(agency.id).catch(() => null),
  ]);
  return {
    agency,
    settlements,
    account: accounts.find((c) => c.agency_id === agency.id) ?? null,
    services: rendered,
  };
}

/** Sin agencia se conserva lo demás (como antes) y solo se quita la agencia. */
const applyTo = (fresh: SettlementsData | null) => (prev: SettlementsData) => fresh ?? { ...prev, agency: null };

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
      const fresh = await fetchSettlements();
      if (isCurrent()) setData(applyTo(fresh));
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

  // Al volver a la ventana o con «Actualizar datos»: sin marcadores; si falla, se siguen viendo los datos de antes y la
  // promesa se rechaza. Tras un error de carga, traerlos lo quita. No pisa otra carga: si mientras tanto empezó una, se
  // descarta esta respuesta.
  useLiveRefresh(async () => {
    if (loading) return;
    const own = lastLoad.current;
    const fresh = await fetchSettlements();
    if (!mounted.current || own !== lastLoad.current) return;
    setData(applyTo(fresh));
    setError('');
  });

  return { loading, error, data, reload: load };
}
