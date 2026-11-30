import { useCallback, useEffect, useRef, useState } from 'react';
import { payoutAccountSummaries, settlementDetail } from '@/features/settlements/api/settlements.api';
import { errorMessage } from '@/shared/api/errors';
import { notify } from '@/shared/lib/toast';
import {
  filterSettlements,
  previousWeek,
  type PayoutAccountSummary,
  type SettlementsFilter,
  type Settlement,
  type SettlementItem,
} from '@/features/settlements/model/settlements';
import type { Agency } from '@/features/agencies/model/agency';
import {
  allAgencies,
  allSettlements,
  generateSettlements,
  generateAdvances,
  executeSettlement,
  blockAdvance,
} from '../api/admin.api';
import { advancesGeneratedNotice, weekGeneratedNotice } from '../model/admin';

/**
 * Las dispersiones de prueba: liquidaciones de todas las agencias con su filtro, el generador manual (semana y
 * anticipos), la confirmación antes de ejecutar una dispersión, las reservas desplegadas y el bloqueo de anticipos.
 */
export function useAdminPayouts() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [accounts, setAccounts] = useState<PayoutAccountSummary[]>([]);
  const [filter, setFilter] = useState<SettlementsFilter>('pending');

  const [week, setWeek] = useState(previousWeek);
  const [generating, setGenerating] = useState(false);

  const [confirming, setConfirming] = useState<string | null>(null);
  const [executing, setExecuting] = useState(false);
  const [actionError, setActionError] = useState('');

  const [expanded, setExpanded] = useState<string | null>(null);
  const [items, setItems] = useState<SettlementItem[]>([]);
  // Después de un `await` se lee la liquidación desplegada en ese momento, no la del render viejo.
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;

  // Solo la última carga escribe: una respuesta vieja (o llegada tras desmontar) se ignora.
  const lastLoad = useRef(0);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const thisLoad = ++lastLoad.current;
    const isCurrent = () => mounted.current && thisLoad === lastLoad.current;
    setLoading(true);
    setError('');
    try {
      const [settlementList, agencyList, accountList] = await Promise.all([allSettlements(), allAgencies(), payoutAccountSummaries()]);
      if (!isCurrent()) return;
      setSettlements(settlementList);
      setAgencies(agencyList);
      setAccounts(accountList);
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

  const visible = filterSettlements(settlements, filter);
  const counts: Record<SettlementsFilter, number> = {
    pending: filterSettlements(settlements, 'pending').length,
    paid: filterSettlements(settlements, 'paid').length,
    all: settlements.length,
  };
  const toConfirm = settlements.find((l) => l.id === confirming);
  const accountOf = (agencyId: string) => accounts.find((c) => c.agency_id === agencyId);
  const verified = agencies.filter((a) => a.estado_verificacion === 'verificado');

  async function generateWeek() {
    setGenerating(true);
    try {
      notify(weekGeneratedNotice(await generateSettlements(week)));
      await load();
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      if (mounted.current) setGenerating(false);
    }
  }

  async function advancesNow() {
    setGenerating(true);
    try {
      notify(advancesGeneratedNotice(await generateAdvances()));
      await load();
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      if (mounted.current) setGenerating(false);
    }
  }

  async function execute(l: Settlement) {
    setExecuting(true);
    setActionError('');
    try {
      const r = await executeSettlement(l.id);
      notify(`Dispersión de prueba registrada: ${r.referencia_prueba}`);
      setConfirming(null);
      await load();
    } catch (e) {
      if (mounted.current) setActionError(errorMessage(e));
    } finally {
      if (mounted.current) setExecuting(false);
    }
  }

  function askConfirmation(l: Settlement) {
    setConfirming(l.id);
    setActionError('');
  }

  async function toggleItems(l: Settlement) {
    if (expandedRef.current === l.id) {
      setExpanded(null);
      expandedRef.current = null;
      return;
    }
    setExpanded(l.id);
    expandedRef.current = l.id;
    setItems([]);
    try {
      const fresh = (await settlementDetail(l.id))?.liquidacion_items ?? [];
      // Si mientras tanto se desplegó otra (o se cerró), esta respuesta ya no corresponde.
      if (mounted.current && expandedRef.current === l.id) setItems(fresh);
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  async function toggleBlock(a: Agency) {
    const block = !a.anticipo_bloqueado;
    try {
      await blockAdvance(a.id, block);
      notify(block ? `Anticipos de ${a.nombre} bloqueados.` : `Anticipos de ${a.nombre} habilitados.`);
      setAgencies((prev) => prev.map((x) => (x.id === a.id ? { ...x, anticipo_bloqueado: block } : x)));
    } catch (e) {
      notify(errorMessage(e));
    }
  }

  return {
    loading,
    error,
    reload: load,
    filter,
    setFilter,
    counts,
    visible,
    verified,
    accountOf,
    week,
    setWeek,
    generating,
    generateWeek,
    advancesNow,
    expanded,
    items,
    toggleItems,
    toggleBlock,
    toConfirm,
    askConfirmation,
    cancelConfirmation: () => setConfirming(null),
    executing,
    actionError,
    execute,
  };
}
