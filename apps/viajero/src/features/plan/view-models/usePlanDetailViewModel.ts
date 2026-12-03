import { useCallback, useEffect, useRef, useState } from 'react';

import type { CatalogRepository, Plan, PlanDate, Public, PublicReview, ReviewRepository } from '@/core';

import { confirmDateLabel, dateGroups, type DateMonthGroup } from '../date-options';

/** Cuántas reseñas se muestran en la ficha (no hay «ver todas»). */
export const MAX_REVIEWS = 4;

interface PlanDetailState {
  plan: Plan | null;
  reviews: readonly PublicReview[];
  /** No hay nada que mostrar todavía (sin plan) y la carga está en camino. */
  loading: boolean;
  /** Las reseñas están en camino (con el plan de la tarjeta a la vista, la sección espera). */
  reviewsLoading: boolean;
  error: string | null;
  dateId: string | null;
  /** «Elige la fecha» abierta. */
  dateSheetOpen: boolean;
  /** La que se marcó en la hoja y todavía no se confirmó. */
  pendingDateId: string | null;
}

const stateWith = (plan: Plan | null): PlanDetailState => ({
  plan,
  reviews: [],
  loading: plan === null,
  reviewsLoading: true,
  error: null,
  dateId: null,
  dateSheetOpen: false,
  pendingDateId: null,
});

/** Aviso si el refresco falla con el plan de la tarjeta a la vista (como «No pudimos actualizar la reserva.»). */
export const REFRESH_FAILED_NOTICE = 'No pudimos actualizar el plan.';

/**
 * Los dos planes traen los mismos datos (otra lectura de la misma fila). `Plan` es un valor sin ciclos
 * (agencia, fechas, itinerario), así que su JSON alcanza; cuesta mucho menos que re-pintar la hoja.
 */
function samePlan(a: Plan, b: Plan): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/**
 * ViewModel de la ficha del plan (`PlanDetailViewModel`): carga el plan y sus 4 reseñas más
 * recientes A LA VEZ (si fallan las reseñas, falla toda la ficha: comportamiento preservado,
 * gotcha 13) y guarda la fecha elegida en la barra de reserva.
 *
 * Abierta desde una tarjeta, [initial] es el plan que ya tenía la lista (`catalog.search` trae la
 * misma fila que `planDetail`: `*, agencies(*), plan_dates(*)`): se pinta en el primer cuadro, sin
 * esqueleto, y `load` lo refresca en segundo plano (cupos y fechas frescos, y las reseñas, que la
 * tarjeta no trae). Si ese refresco falla, el plan de la tarjeta se queda y se avisa con [notify],
 * como el detalle de la reserva con la que trae «Mis reservas» (L28). Sin [initial], como siempre.
 *
 * La fecha se elige en la hoja «Elige la fecha» (`FinalPlan`): al abrirla la pendiente es la
 * elegida; marcar otra solo cambia la pendiente (y el botón: «Mantener esta fecha» / «Elegir …»);
 * confirmar la pasa a la barra y cierra; cerrar la descarta. Una agotada se lista pero no se marca.
 *
 * `dates`, `dateGroups`, `selectedDate` y `pendingDate` dependen del reloj (una salida que ya partió
 * deja de ofrecerse): se derivan en cada render, nunca se guardan (gotcha 10). [clock] se inyecta en
 * pruebas.
 */
export function usePlanDetailViewModel({
  catalog,
  reviews,
  planId,
  initial = null,
  notify,
  clock = () => new Date(),
}: {
  catalog: Pick<Public<CatalogRepository>, 'planDetail'>;
  reviews: Pick<Public<ReviewRepository>, 'byPlan'>;
  planId: string;
  /** El plan que ya tenía la tarjeta (solo si es el de [planId]). */
  initial?: Plan | null;
  /** Avisos para el viajero (la vista pasa el snackbar). */
  notify?: (text: string) => void;
  clock?: () => Date;
}) {
  const [first] = useState(() => stateWith(initial?.id === planId ? initial : null));
  const [state, setState] = useState<PlanDetailState>(first);
  const latest = useRef<PlanDetailState>(first);
  // Solo pinta si algo cambió: el refresco del plan de la tarjeta arranca sin tocar nada, y un render
  // de la hoja entera justo al montar le quitaría el hilo de JS a la apertura.
  const update = useCallback((changes: Partial<PlanDetailState>) => {
    const current = latest.current;
    if ((Object.keys(changes) as (keyof PlanDetailState)[]).every((key) => Object.is(current[key], changes[key]))) return;
    latest.current = { ...current, ...changes };
    setState(latest.current);
  }, []);
  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  });

  const load = useCallback(async (): Promise<void> => {
    const shown = latest.current.plan;
    update({ loading: shown === null, reviewsLoading: true, error: null, dateId: null, dateSheetOpen: false, pendingDateId: null });
    try {
      const [plan, list] = await Promise.all([catalog.planDetail(planId), reviews.byPlan(planId, { limit: MAX_REVIEWS })]);
      // Si el fresco es igual al que ya se ve (lo normal al abrir desde una tarjeta), se queda el mismo
      // objeto: la hoja no se vuelve a pintar entera justo mientras la ficha termina de abrirse.
      const current = latest.current.plan;
      update({ plan: current !== null && samePlan(current, plan) ? current : plan, reviews: Object.freeze([...list]) });
    } catch (e) {
      console.warn('PlanDetailViewModel.load:', e);
      if (shown !== null) notifyRef.current?.(REFRESH_FAILED_NOTICE);
      else update({ error: 'Revisa tu conexión e intenta de nuevo.' });
    } finally {
      update({ loading: false, reviewsLoading: false });
    }
  }, [catalog, reviews, planId, update]);

  /** Próximas fechas reservables, de la más cercana a la más lejana (según el reloj). */
  const dates: readonly PlanDate[] = state.plan?.availableDatesAt(clock()) ?? [];
  /** La elegida si sigue disponible; si no, la más cercana; null sin fechas. */
  const selectedDate: PlanDate | null =
    dates.length === 0 ? null : (dates.find((f) => f.id === state.dateId) ?? dates[0]!);
  /** Lo que lista la hoja: también las agotadas (sin poder elegirse), agrupado por mes. */
  const groups: readonly DateMonthGroup[] = state.plan === null ? [] : dateGroups(state.plan, clock());
  const pendingDate: PlanDate | null = dates.find((f) => f.id === state.pendingDateId) ?? selectedDate;

  /** La salida sigue siendo reservable (con cupos y sin partir) con el reloj de ahora. */
  const isAvailable = (dateId: string | null) =>
    (latest.current.plan?.availableDatesAt(clock()) ?? []).some((f) => f.id === dateId);

  const selectDate = (planDate: PlanDate) => {
    if (!isAvailable(planDate.id)) return;
    update({ dateId: planDate.id });
  };

  const openDateSheet = () => {
    if (selectedDate === null) return;
    update({ dateSheetOpen: true, pendingDateId: selectedDate.id });
  };

  const pickDate = (planDate: PlanDate) => {
    if (!isAvailable(planDate.id)) return;
    update({ pendingDateId: planDate.id });
  };

  const confirmDate = () => {
    const pending = latest.current.pendingDateId;
    update({ dateSheetOpen: false, ...(isAvailable(pending) ? { dateId: pending } : null) });
  };

  const closeDateSheet = () => update({ dateSheetOpen: false });

  return {
    plan: state.plan,
    reviews: state.reviews,
    /** Sin nada que mostrar todavía (sin plan de la tarjeta): la vista pinta el esqueleto. */
    loading: state.loading,
    /** Las reseñas no llegaron todavía: su sección espera (no dice «Carga al volver a abrir…»). */
    reviewsLoading: state.reviewsLoading,
    /** Mensaje para el usuario si la carga falló. */
    error: state.error,
    dates,
    selectedDate,
    dateGroups: groups,
    dateSheetOpen: state.dateSheetOpen,
    /** La marcada en la hoja (la elegida mientras no se marque otra). */
    pendingDate,
    /** Botón de la hoja: «Mantener esta fecha» o «Elegir domingo 29 de noviembre». */
    confirmLabel: confirmDateLabel(pendingDate, selectedDate),
    load,
    selectDate,
    openDateSheet,
    pickDate,
    confirmDate,
    closeDateSheet,
  };
}
