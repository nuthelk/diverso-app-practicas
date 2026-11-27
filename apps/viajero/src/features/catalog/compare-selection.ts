import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';

import type { Plan } from '@/core';
// De `routes` directo (no del índice de `@/router`, que trae el guard): la ficha importa este módulo.
import { MAX_COMPARE } from '@/router/routes';

/**
 * Selección para comparar, compartida entre Explorar (tarjetas y bandeja), las listas de planes
 * (`/planes/[seccion]` y `/agencia/[id]/planes`, con su propia bandeja) y la ficha del plan (el botón
 * de vidrio «Agregar a comparar» de `FinalPlan`): esas pantallas se apilan encima de las pestañas, así
 * que lo que se elige en una aparece en la bandeja de la otra al volver, y el comparador se abre
 * desde cualquiera de las dos bandejas. Vive en memoria, en el orden en que se eligió y con el máximo
 * del comparador. Guarda los `Plan` (no solo los ids) para que la bandeja tenga foto y título aunque
 * la pantalla esté mostrando otros planes.
 *
 * Dueña única: la SESIÓN (`useClearComparedOnSessionChange`, en la navegación raíz). Se vacía al
 * salir o al cambiar de usuario; ninguna pantalla la vacía al desmontarse (una lista abierta en frío
 * no tiene a Explorar debajo, y cerrar la sesión desde Perfil puede no haber montado nunca Explorar).
 * Solo la vacían, además, «Limpiar» y quitar el último plan.
 */
let selected: readonly Plan[] = Object.freeze([]);
const listeners = new Set<() => void>();

function publish(next: readonly Plan[]): void {
  selected = Object.freeze([...next]);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Los planes elegidos, en el orden en que se eligieron (misma referencia mientras no cambien). */
export function compareSelection(): readonly Plan[] {
  return selected;
}

export function isCompared(planId: string): boolean {
  return selected.some((p) => p.id === planId);
}

/** Agrega [plan] o lo quita si ya estaba. Con la selección llena no agrega y devuelve false. */
export function toggleCompared(plan: Plan): boolean {
  if (isCompared(plan.id)) {
    publish(selected.filter((p) => p.id !== plan.id));
    return true;
  }
  if (selected.length >= MAX_COMPARE) return false;
  publish([...selected, plan]);
  return true;
}

/**
 * Tras una carga de Explorar: los elegidos que vienen en [plans] toman sus datos nuevos. Si [plans]
 * es el catálogo completo ([complete], una consulta sin texto, categoría ni filtros), además se
 * sueltan los que ya no aparecen (se despublicaron); tras una búsqueda o un filtro, un plan que no
 * aparece solo quedó fuera de la consulta y se conserva (lo pudieron elegir en una lista o en la ficha).
 */
export function keepComparedIn(plans: readonly Plan[], { complete = true }: { complete?: boolean } = {}): void {
  if (selected.length === 0) return;
  const next = selected.flatMap((p) => plans.find((fresh) => fresh.id === p.id) ?? (complete ? [] : [p]));
  if (next.length === selected.length && next.every((p, i) => p === selected[i])) return;
  publish(next);
}

export function clearCompared(): void {
  if (selected.length > 0) publish([]);
}

/**
 * La sesión como dueña de la selección: la vacía cuando cambia [userId] (sale el usuario o entra
 * otro), nunca al montar ni con el mismo usuario (un refresco del token no la toca). Se usa una sola
 * vez, en la navegación raíz, que es la que vive toda la app y conoce la sesión.
 */
export function useClearComparedOnSessionChange(userId: string | null): void {
  const owner = useRef(userId);
  useEffect(() => {
    if (owner.current === userId) return;
    owner.current = userId;
    clearCompared();
  }, [userId]);
}

/** La selección como estado de React: re-pinta a quien la mira cuando cambia. */
export function useCompareSelection(): readonly Plan[] {
  return useSyncExternalStore(subscribe, compareSelection, compareSelection);
}

/** Agrega o quita [plan] (el 4.º se ignora: la bandeja ya dice «Máximo 3 planes»). Estable. */
function toggleCompare(plan: Plan): void {
  toggleCompared(plan);
}

/**
 * Lo que un view model con tarjetas comparables expone de la selección (Explorar y las listas de
 * planes): la selección, sus ids, si un plan está elegido y los comandos de la bandeja. Los comandos
 * son estables (las tarjetas son `memo`).
 */
export function useComparedPlans() {
  const selection = useCompareSelection();
  const compareIds = useMemo(() => selection.map((p) => p.id), [selection]);
  return {
    /** Los planes elegidos para comparar (en cualquier pantalla), en el orden en que se eligieron. */
    selection,
    /** Los ids elegidos, en el orden en que se eligieron (misma referencia mientras no cambien). */
    compareIds,
    isComparing: (p: Plan) => compareIds.includes(p.id),
    toggleCompare,
    clearCompare: clearCompared,
  };
}
