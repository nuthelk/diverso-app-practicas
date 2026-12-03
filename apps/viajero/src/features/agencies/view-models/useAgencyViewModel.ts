import { useCallback, useRef, useState } from 'react';

import type {
  AgencySummary,
  CatalogRepository,
  Plan,
  Public,
  PublicReview,
  RatingDistribution,
  ReviewRepository,
} from '@/core';

/** Cuántas reseñas (las más recientes) muestra la página de la agencia; el resto, «Ver todas». */
export const LATEST_REVIEWS = 3;

interface AgencyState {
  agency: AgencySummary | null;
  plans: readonly Plan[];
  loading: boolean;
  notFound: boolean;
  error: string | null;
  errorDetails: string | null;
  /** Las [LATEST_REVIEWS] reseñas más recientes de sus planes. */
  latestReviews: readonly PublicReview[];
  /** Cuántas reseñas tiene de cada puntaje; null mientras no llega. */
  ratingDistribution: RatingDistribution | null;
  /** Las reseñas están en camino y no hay ninguna a la vista (la sección pinta su marcador). */
  reviewsLoading: boolean;
  /** La última carga de las reseñas falló y no hay ninguna a la vista. */
  reviewsError: boolean;
}

const initialState: AgencyState = {
  agency: null,
  plans: [],
  loading: true,
  notFound: false,
  error: null,
  errorDetails: null,
  latestReviews: [],
  ratingDistribution: null,
  reviewsLoading: false,
  reviewsError: false,
};

/**
 * ViewModel de la página de una agencia (`AgenciaViewModel`): su resumen público y sus planes
 * publicados, por id (sobrevive a una recarga en web). «No encontrada» no distingue a propósito
 * entre «no existe» y «no habilitada». Una recarga que falla conserva lo ya cargado.
 *
 * Las reseñas (las [LATEST_REVIEWS] más recientes y la distribución de puntajes, a la vez) se piden
 * DESPUÉS de la agencia y solo si tiene alguna (`reviewsTotal > 0`): la cabecera se pinta sin
 * esperarlas y una agencia sin reseñas no gasta dos consultas. Si fallan, la página sigue entera y
 * solo su sección marca el error ([retryReviews] las vuelve a pedir); una recarga que falla conserva
 * las ya cargadas. Si llegan dos respuestas, manda la del último pedido.
 */
export function useAgencyViewModel({
  catalog,
  reviews,
  agencyId,
}: {
  catalog: Pick<Public<CatalogRepository>, 'agencyWithPlans'>;
  reviews: Pick<Public<ReviewRepository>, 'byAgency' | 'ratingDistribution'>;
  agencyId: string;
}) {
  const [state, setState] = useState<AgencyState>(initialState);
  const latest = useRef<AgencyState>(initialState);
  const reviewsRequest = useRef(0);
  const update = useCallback((changes: Partial<AgencyState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const loadReviews = useCallback(
    async (agency: AgencySummary): Promise<void> => {
      const request = ++reviewsRequest.current;
      if (agency.reviewsTotal === 0) {
        update({ latestReviews: [], ratingDistribution: null, reviewsLoading: false, reviewsError: false });
        return;
      }
      const shown = latest.current.ratingDistribution !== null;
      update({ reviewsLoading: !shown, reviewsError: false });
      try {
        const [list, distribution] = await Promise.all([
          reviews.byAgency(agencyId, { limit: LATEST_REVIEWS }),
          reviews.ratingDistribution(agencyId),
        ]);
        if (request !== reviewsRequest.current) return;
        update({ latestReviews: Object.freeze([...list]), ratingDistribution: distribution, reviewsLoading: false });
      } catch (e) {
        console.warn('AgencyViewModel.loadReviews:', e);
        if (request !== reviewsRequest.current) return;
        // Con reseñas a la vista (una recarga), se quedan: el error es solo para la sección vacía.
        update({ reviewsLoading: false, reviewsError: !shown });
      }
    },
    [reviews, agencyId, update],
  );

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null, errorDetails: null });
    let loaded: AgencySummary | null = null;
    try {
      const r = await catalog.agencyWithPlans(agencyId);
      loaded = r?.agency ?? null;
      update({ notFound: r === null, agency: loaded, plans: Object.freeze([...(r?.plans ?? [])]) });
    } catch (e) {
      console.warn('AgencyViewModel.load:', e);
      update({
        error: 'No pudimos cargar la agencia. Revisa tu conexión e intenta de nuevo.',
        errorDetails: String(e),
      });
    } finally {
      update({ loading: false });
    }
    if (loaded !== null) await loadReviews(loaded);
  }, [catalog, agencyId, update, loadReviews]);

  /** Vuelve a pedir solo las reseñas (el «Reintentar» de su sección). */
  const retryReviews = useCallback(async (): Promise<void> => {
    const agency = latest.current.agency;
    if (agency !== null) await loadReviews(agency);
  }, [loadReviews]);

  return { ...state, rntNumber: rntNumberOf(state.plans), load, retryReviews };
}

/**
 * El RNT de la agencia para la tarjeta «Agencia verificada»: `agencias_publicas` no lo trae, pero cada
 * plan embebe su agencia (`plans[0].agency`). Se toma el primero que lo tenga; null sin planes o si
 * ninguno trae la agencia (la vista no inventa un número).
 */
function rntNumberOf(plans: readonly Plan[]): string | null {
  const rnt = plans.find((plan) => (plan.agency?.rntNumber ?? '') !== '')?.agency?.rntNumber;
  return rnt ?? null;
}
