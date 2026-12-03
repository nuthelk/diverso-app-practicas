import { useCallback, useRef, useState } from 'react';

import type { AgencySummary, CatalogRepository, Plan, Public, PublicReview, ReviewRepository } from '@/core';

/** Reseñas por página (el `p_limite` de cada consulta); una página incompleta es la última. */
export const REVIEWS_PAGE_SIZE = 20;

/** Un filtro de la lista: «Todas» (planId null) o un plan, con cuántas reseñas tiene. */
export interface ReviewFilter {
  planId: string | null;
  title: string;
  count: number;
}

const LOAD_ERROR = 'No pudimos cargar las reseñas. Revisa tu conexión e intenta de nuevo.';

interface AgencyReviewsState {
  agency: AgencySummary | null;
  plans: readonly Plan[];
  /** No hay nada que mostrar todavía (sin agencia) y la carga está en camino. */
  loading: boolean;
  notFound: boolean;
  /** Mensaje si la última carga falló (sin agencia, la pantalla entera; con ella, la lista vacía). */
  error: string | null;
  errorDetails: string | null;
  /** El plan elegido; null = todas. */
  selectedPlanId: string | null;
  items: readonly PublicReview[];
  /** La primera página del filtro está en camino (al cambiar de filtro). */
  listLoading: boolean;
  /** La última página vino completa: puede haber más. */
  hasMore: boolean;
  loadingMore: boolean;
  /** «Cargar más» falló (se quedan las que había y se puede volver a tocar). */
  loadMoreError: boolean;
}

const initialState: AgencyReviewsState = {
  agency: null,
  plans: [],
  loading: true,
  notFound: false,
  error: null,
  errorDetails: null,
  selectedPlanId: null,
  items: [],
  listLoading: false,
  hasMore: false,
  loadingMore: false,
  loadMoreError: false,
};

/** Agrega [page] al final de [items] sin repetir ninguna (el desplazamiento corre si entra una nueva). */
function appendUnique(items: readonly PublicReview[], page: readonly PublicReview[]): readonly PublicReview[] {
  const seen = new Set(items.map((r) => r.id));
  return Object.freeze([...items, ...page.filter((r) => !seen.has(r.id))]);
}

/**
 * ViewModel de todas las reseñas de una agencia (`/agencia/:id/resenas`): la agencia (nombre, puntaje,
 * total y sus planes, por id: sobrevive a una recarga en web) y la primera página de reseñas, pedidas
 * A LA VEZ. Si falla la agencia, la pantalla entera es el error; si solo fallan las reseñas, la
 * cabecera y los filtros quedan y el error es de la lista.
 *
 * - Filtros: «Todas» con el total de la agencia y un filtro por cada plan con reseñas (más reseñas
 *   primero). Elegir uno pide sus reseñas desde el principio; con un plan elegido, la tarjeta no lleva
 *   el enlace al plan ([showPlanLink]).
 * - «Cargar más» (solo si la última página vino completa) pide la siguiente con `p_desde` y la agrega
 *   sin repetir. Si falla, se quedan las que había.
 * - Recargar conserva el filtro y vuelve a la primera página; si falla, conserva lo ya cargado.
 * - Respuestas tardías: cada pedido de la primera página invalida los anteriores (y las páginas que
 *   estaban en camino); manda el último.
 */
export function useAgencyReviewsViewModel({
  catalog,
  reviews,
  agencyId,
}: {
  catalog: Pick<Public<CatalogRepository>, 'agencyWithPlans'>;
  reviews: Pick<Public<ReviewRepository>, 'byAgency'>;
  agencyId: string;
}) {
  const [state, setState] = useState<AgencyReviewsState>(initialState);
  const latest = useRef<AgencyReviewsState>(initialState);
  /** Pedido vigente de la primera página: uno anterior que llega tarde se descarta. */
  const listRequest = useRef(0);
  const update = useCallback((changes: Partial<AgencyReviewsState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const firstPage = useCallback(
    (planId: string | null) => reviews.byAgency(agencyId, { planId, limit: REVIEWS_PAGE_SIZE, offset: 0 }),
    [reviews, agencyId],
  );

  const showFirstPage = useCallback(
    (page: readonly PublicReview[]) =>
      update({
        items: Object.freeze([...page]),
        hasMore: page.length === REVIEWS_PAGE_SIZE,
        error: null,
        errorDetails: null,
        loadMoreError: false,
      }),
    [update],
  );

  /** La primera página falló: con reseñas a la vista (una recarga) se quedan; si no, la lista es el error. */
  const failFirstPage = useCallback(
    (e: unknown) => {
      const shown = latest.current.items.length > 0;
      update({ error: LOAD_ERROR, errorDetails: String(e), ...(shown ? null : { items: [], hasMore: false }) });
    },
    [update],
  );

  const load = useCallback(async (): Promise<void> => {
    const request = ++listRequest.current;
    const planId = latest.current.selectedPlanId;
    update({ loading: latest.current.agency === null, error: null, errorDetails: null, loadingMore: false });
    const [agencyResult, pageResult] = await Promise.allSettled([catalog.agencyWithPlans(agencyId), firstPage(planId)]);
    if (agencyResult.status === 'rejected') {
      console.warn('AgencyReviewsViewModel.load:', agencyResult.reason);
      update({ loading: false, error: LOAD_ERROR, errorDetails: String(agencyResult.reason) });
      return;
    }
    const found = agencyResult.value;
    update({
      loading: false,
      notFound: found === null,
      agency: found?.agency ?? null,
      plans: Object.freeze([...(found?.plans ?? [])]),
    });
    if (found === null || request !== listRequest.current) return;
    if (pageResult.status === 'fulfilled') {
      showFirstPage(pageResult.value);
    } else {
      console.warn('AgencyReviewsViewModel.load:', pageResult.reason);
      failFirstPage(pageResult.reason);
    }
    update({ listLoading: false });
  }, [catalog, agencyId, firstPage, showFirstPage, failFirstPage, update]);

  const selectPlan = useCallback(
    async (planId: string | null): Promise<void> => {
      if (planId === latest.current.selectedPlanId) return;
      const request = ++listRequest.current;
      update({
        selectedPlanId: planId,
        items: [],
        hasMore: false,
        listLoading: true,
        loadingMore: false,
        loadMoreError: false,
        error: null,
        errorDetails: null,
      });
      try {
        const page = await firstPage(planId);
        if (request !== listRequest.current) return;
        showFirstPage(page);
      } catch (e) {
        console.warn('AgencyReviewsViewModel.selectPlan:', e);
        if (request !== listRequest.current) return;
        failFirstPage(e);
      }
      update({ listLoading: false });
    },
    [firstPage, showFirstPage, failFirstPage, update],
  );

  const loadMore = useCallback(async (): Promise<void> => {
    const current = latest.current;
    if (!current.hasMore || current.loadingMore || current.listLoading) return;
    const request = listRequest.current;
    update({ loadingMore: true, loadMoreError: false });
    try {
      const page = await reviews.byAgency(agencyId, {
        planId: current.selectedPlanId,
        limit: REVIEWS_PAGE_SIZE,
        offset: current.items.length,
      });
      if (request !== listRequest.current) return;
      update({ items: appendUnique(latest.current.items, page), hasMore: page.length === REVIEWS_PAGE_SIZE, loadingMore: false });
    } catch (e) {
      console.warn('AgencyReviewsViewModel.loadMore:', e);
      if (request !== listRequest.current) return;
      update({ loadingMore: false, loadMoreError: true });
    }
  }, [reviews, agencyId, update]);

  const filters = filtersOf(state.agency, state.plans);

  return {
    ...state,
    filters,
    /** Con todas las reseñas cada tarjeta dice de qué plan es; con un plan elegido, sobra. */
    showPlanLink: state.selectedPlanId === null,
    load,
    selectPlan,
    loadMore,
  };
}

/** «Todas» con el total de la agencia y un filtro por cada plan con reseñas, más reseñas primero. */
function filtersOf(agency: AgencySummary | null, plans: readonly Plan[]): readonly ReviewFilter[] {
  if (agency === null) return [];
  const byPlan = plans
    .filter((plan) => plan.reviewsCount > 0)
    .sort((a, b) => b.reviewsCount - a.reviewsCount)
    .map((plan) => ({ planId: plan.id, title: plan.title, count: plan.reviewsCount }));
  return [{ planId: null, title: 'Todas', count: agency.reviewsTotal }, ...byPlan];
}
