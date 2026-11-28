import { useCallback, useRef, useState } from 'react';

import type { CatalogRepository, Plan, PlanDate, Public, Review, ReviewRepository } from '@/core';

import { confirmDateLabel, dateGroups, type DateMonthGroup } from '../date-options';

/** Cuántas reseñas se muestran en la ficha (no hay «ver todas»). */
export const MAX_REVIEWS = 4;

interface PlanDetailState {
  plan: Plan | null;
  reviews: readonly Review[];
  loading: boolean;
  error: string | null;
  dateId: string | null;
  /** «Elige la fecha» abierta. */
  dateSheetOpen: boolean;
  /** La que se marcó en la hoja y todavía no se confirmó. */
  pendingDateId: string | null;
}

const initialState: PlanDetailState = {
  plan: null,
  reviews: [],
  loading: true,
  error: null,
  dateId: null,
  dateSheetOpen: false,
  pendingDateId: null,
};

/**
 * ViewModel de la ficha del plan (`PlanDetailViewModel`): carga el plan y sus 4 reseñas más
 * recientes EN SERIE (si fallan las reseñas, falla toda la ficha: comportamiento preservado,
 * gotcha 13) y guarda la fecha elegida en la barra de reserva.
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
  clock = () => new Date(),
}: {
  catalog: Pick<Public<CatalogRepository>, 'planDetail'>;
  reviews: Pick<Public<ReviewRepository>, 'byPlan'>;
  planId: string;
  clock?: () => Date;
}) {
  const [state, setState] = useState<PlanDetailState>(initialState);
  const latest = useRef<PlanDetailState>(initialState);
  const update = useCallback((changes: Partial<PlanDetailState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null, dateId: null, dateSheetOpen: false, pendingDateId: null });
    try {
      const plan = await catalog.planDetail(planId);
      const list = await reviews.byPlan(planId, { limit: MAX_REVIEWS });
      update({ plan, reviews: Object.freeze([...list]) });
    } catch (e) {
      console.warn('PlanDetailViewModel.load:', e);
      update({ error: 'Revisa tu conexión e intenta de nuevo.' });
    } finally {
      update({ loading: false });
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
    loading: state.loading,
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
