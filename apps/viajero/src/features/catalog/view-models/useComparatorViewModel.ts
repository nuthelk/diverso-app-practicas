import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { bestPriceIds, buildComparisonRows, travelersLimit, type CatalogRepository, type Plan, type Public } from '@/core';

/** `listEquals` de los ids: mismos ids y en el mismo orden. */
function sameIds(plans: readonly Plan[], ids: readonly string[]): boolean {
  return plans.length === ids.length && plans.every((p, i) => p.id === ids[i]);
}

function startingPlans(ids: readonly string[], initialPlans?: readonly Plan[] | null): readonly Plan[] | null {
  if (initialPlans && sameIds(initialPlans, ids)) return initialPlans;
  if (ids.length === 0) return [];
  return null;
}

/**
 * ViewModel del comparador (`ComparatorViewModel`): carga los planes por sus ids
 * (`/comparar?ids=a,b`), así la pantalla se reconstruye igual tras recargar en web.
 * [initialPlans] (los que el catálogo ya tenía, el `extra` de go_router) solo se usan si son
 * EXACTAMENTE los de [ids], en el mismo orden (gotcha 5).
 */
export function useComparatorViewModel({
  catalog,
  ids,
  initialPlans,
}: {
  catalog: Pick<Public<CatalogRepository>, 'planDetail'>;
  ids: readonly string[];
  initialPlans?: readonly Plan[] | null;
}) {
  const [plans, setPlans] = useState<readonly Plan[] | null>(() => startingPlans(ids, initialPlans));
  const [error, setError] = useState<string | null>(null);
  const plansRef = useRef(plans);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async (): Promise<void> => {
    if (plansRef.current !== null) return;
    setError(null);
    try {
      const loaded = await Promise.all(ids.map((id) => catalog.planDetail(id)));
      if (!mounted.current) return;
      plansRef.current = loaded;
      setPlans(loaded);
    } catch (e) {
      if (!mounted.current) return;
      console.warn('ComparatorViewModel.load:', e);
      setError('No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.');
    }
  }, [catalog, ids]);

  return {
    /** Los planes a comparar, en el orden de los ids; null mientras se cargan o si falló. */
    plans,
    loading: plans === null && error === null,
    /** Mensaje para el usuario si no se pudieron cargar los planes. */
    error,
    load,
  };
}

/** Las personas con las que arranca «¿Cuántos viajan?» (el mockup), si caben. */
const DEFAULT_TRAVELERS = 2;
const MIN_TRAVELERS = 1;

const defaultClock = () => new Date();

const clampTravelers = (value: number, max: number) => Math.min(Math.max(MIN_TRAVELERS, value), max);

/**
 * ViewModel de la comparación ya cargada (T11, `FinalComparar`): «¿Cuántos viajan?» (2 por defecto)
 * entre 1 y el mínimo de cupos de los planes comparados (`travelersLimit`, con el reloj de [clock]),
 * las filas con el «Total para N personas» de esas personas y el «Mejor precio» (menor precio final
 * por persona; con empate, todos los que empatan).
 */
export function useComparisonViewModel({
  plans,
  clock = defaultClock,
}: {
  plans: readonly Plan[];
  /** «Ahora» de los cupos (inyectable en pruebas). */
  clock?: () => Date;
}) {
  const maxTravelers = useMemo(() => travelersLimit(plans, clock()), [plans, clock]);
  // Lo pedido se acota al tope al mostrarlo: el 2 inicial pasa a 1 si solo cabe una persona.
  const [requested, setRequested] = useState(DEFAULT_TRAVELERS);
  const travelers = clampTravelers(requested, maxTravelers);
  const rows = useMemo(() => buildComparisonRows(plans, { pax: travelers }), [plans, travelers]);
  const best = useMemo(() => bestPriceIds(plans), [plans]);

  return {
    /** Las personas que viajan, siempre entre 1 y [maxTravelers]. */
    travelers,
    maxTravelers,
    setTravelers: (value: number) => setRequested(clampTravelers(value, maxTravelers)),
    /** Las filas de la comparación (precio, «Total para N personas», duración…). */
    rows,
    /** Los ids con «Mejor precio», en el orden de la comparación. */
    bestPriceIds: best,
    isBestPrice: (plan: Plan) => best.includes(plan.id),
  };
}

export type ComparisonViewModel = ReturnType<typeof useComparisonViewModel>;
