import { useEffect, useRef, useState } from 'react';
import { mySales, agencySales } from '@/features/sales/api/sales.api';
import { mySettlements, payoutAccountSummaries } from '@/features/settlements/api/settlements.api';
import { errorMessage } from '@/shared/api/errors';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import type { Agency } from '@/features/agencies/model/agency';
import type { Plan } from '@/features/plans/model/plan';
import type { SaleRow } from '@/features/sales/model/sales';
import type { Settlement } from '@/features/settlements/model/settlements';
import { recentReviews, salesBefore } from '../api/overview.api';
import type { RecentReview } from '../model/attendees';
import { initialPeriod, type Period } from '../model/period';

export interface OverviewState {
  /** El momento en que se abrió el Resumen: «hoy» para todo lo que se calcula (no cambia mientras la página está abierta). */
  today: Date;
  loading: boolean;
  error: string;
  agency: Agency | null;
  plans: Plan[];
  salesList: SaleRow[];
  /** null: no se pudieron consultar (el resto del Resumen no depende de ellos). */
  settlements: Settlement[] | null;
  hasAccount: boolean | null;
  /** El banco y los 4 últimos dígitos de la cuenta donde se paga; null si no hay cuenta o no se pudo consultar. */
  payoutAccount: { bank: string; last4: string } | null;
  /** Las ventas de los viajes del período anterior (de igual largo); null mientras llegan o si no se pudieron leer. */
  previousSales: SaleRow[] | null;
  /** Cuándo se trajeron los datos por última vez: al abrir, al volver a la ventana o al cambiar de período. */
  loadedAt: Date | null;
  /** null: no se pudieron consultar. */
  reviews: RecentReview[] | null;
  /** El período elegido (lo que dice el chip). */
  period: Period;
  /** El período de las cifras que se ven: difiere de `period` mientras llegan las ventas del nuevo. */
  shownPeriod: Period;
  /**
   * Cambia cada vez que se asigna `shownPeriod` (aunque sean los mismos días): la tabla de salidas usa este valor como
   * `key` para volver a montarse.
   */
  shownTurn: number;
  loadingPeriod: boolean;
  periodError: string;
  selectPeriod: (p: Period) => void;
  /** «Reintentar» tras un error: vuelve a pedir las ventas del período elegido. */
  retryPeriod: () => void;
}

/** Los datos del Resumen: la carga inicial (ventas, planes, pagos, cuenta y reseñas) y las ventas de cada período elegido. */
export function useOverview(): OverviewState {
  const [today] = useState(() => new Date());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [agency, setAgency] = useState<Agency | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [salesList, setSalesList] = useState<SaleRow[]>([]);
  const [settlements, setSettlements] = useState<Settlement[] | null>(null);
  const [hasAccount, setHasAccount] = useState<boolean | null>(null);
  const [payoutAccount, setPayoutAccount] = useState<OverviewState['payoutAccount']>(null);
  const [previousSales, setPreviousSales] = useState<SaleRow[] | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [reviews, setReviews] = useState<RecentReview[] | null>(null);

  const [period, setPeriod] = useState<Period>(() => initialPeriod(today));
  const [shown, setShown] = useState<{ period: Period; turn: number }>(() => ({ period: initialPeriod(today), turn: 0 }));
  const [loadingPeriod, setLoadingPeriod] = useState(false);
  const [periodError, setPeriodError] = useState('');
  /** Solo vale la última petición de ventas: si se cambia de período antes de que llegue una, se descarta. */
  const request = useRef(0);

  const show = (p: Period) => setShown((m) => ({ period: p, turn: m.turn + 1 }));

  /**
   * Todo el Resumen del período que se ve: ventas y planes y, con agencia, pagos, cuenta y reseñas (estos tres, si
   * fallan, quedan en null). Se rechaza si fallan las ventas. `isCurrent` dice si la respuesta todavía vale.
   */
  async function loadAll(isCurrent: () => boolean) {
    // Viajes del período: lo que se vendió y lo que corresponde. Las salidas salen de los planes.
    const r = await mySales({ from: shown.period.from, to: shown.period.to });
    if (!isCurrent()) return;
    setAgency(r.agency);
    setPlans(r.plans);
    setSalesList(r.sales);
    if (r.agency) {
      const id = r.agency.id;
      const [settlementList, accounts, latest] = await Promise.all([
        mySettlements(id).catch(() => null),
        payoutAccountSummaries().catch(() => null),
        recentReviews(2).catch(() => null),
      ]);
      if (!isCurrent()) return;
      setSettlements(settlementList);
      const own = accounts?.find((c) => c.agency_id === id);
      setHasAccount(accounts === null ? null : own !== undefined);
      setPayoutAccount(own ? { bank: own.banco, last4: own.ultimos4 } : null);
      setReviews(latest);
    }
    setLoadedAt(new Date());
  }

  // Carga al montar. Si el efecto se repite (doble montaje de StrictMode) o se desmonta, la respuesta vieja se ignora.
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadAll(() => active)
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // Solo al montar: el período inicial es el de `today`, que no cambia.
  }, []);

  // Al volver a la ventana o con «Actualizar datos»: ventas y salidas del período que se ve, sin marcadores (en la
  // demo, la venta recién hecha en el celular). No pisa un cambio de período: no toca `request`, y si mientras tanto
  // empezó uno, se descarta. Si falla, se siguen viendo los datos de antes y la promesa se rechaza. Liquidaciones,
  // cuenta y reseñas quedan como al abrir, salvo si la carga había fallado: entonces se trae todo el Resumen.
  useLiveRefresh(async () => {
    if (loading || loadingPeriod) return;
    const own = request.current;
    const isCurrent = () => own === request.current;
    if (error) {
      await loadAll(isCurrent);
      if (isCurrent()) setError('');
      return;
    }
    if (!agency) return;
    const r = await mySales({ from: shown.period.from, to: shown.period.to });
    if (!isCurrent()) return;
    setAgency(r.agency);
    setPlans(r.plans);
    setSalesList(r.sales);
    setLoadedAt(new Date());
  });

  // Las ventas del período anterior, para la variación de las cifras de plata: se piden con cada período que se ve. Si no
  // llegan, esas cifras solo dejan de decir su variación; nada más del Resumen depende de ellas.
  useEffect(() => {
    if (!agency) return;
    let active = true;
    setPreviousSales(null);
    salesBefore(agency.id, shown.period)
      .then((rows) => {
        if (active) setPreviousSales(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [agency?.id, shown.period.from, shown.period.to]);

  /** Trae las ventas de los viajes del período elegido; mientras tanto se siguen viendo las del anterior. */
  async function loadPeriod(p: Period) {
    const own = ++request.current;
    setPeriodError('');
    if (!agency) return;
    if (p.from === shown.period.from && p.to === shown.period.to) {
      // Mismos días que ya están cargados (p. ej. «Este mes» y ese mes elegido a mano): no hay nada que pedir.
      show(p);
      setLoadingPeriod(false);
      return;
    }
    setLoadingPeriod(true);
    try {
      const rows = await agencySales(agency.id, p.from, p.to);
      if (own !== request.current) return;
      setSalesList(rows);
      setLoadedAt(new Date());
      show(p);
    } catch (e) {
      if (own === request.current) setPeriodError(errorMessage(e));
    } finally {
      if (own === request.current) setLoadingPeriod(false);
    }
  }

  function selectPeriod(p: Period) {
    setPeriod(p);
    loadPeriod(p);
  }

  return {
    today,
    loading,
    error,
    agency,
    plans,
    salesList,
    settlements,
    hasAccount,
    payoutAccount,
    previousSales,
    loadedAt,
    reviews,
    period,
    shownPeriod: shown.period,
    shownTurn: shown.turn,
    loadingPeriod,
    periodError,
    selectPeriod,
    retryPeriod: () => loadPeriod(period),
  };
}
