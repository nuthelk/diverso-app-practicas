import { useSyncExternalStore } from 'react';

import type { Plan } from '@/core';
// De `routes` directo (no del índice de `@/router`, que trae el guard): la ficha importa este módulo.
import { MAX_COMPARE } from '@/router/routes';

/**
 * Selección para comparar, compartida entre Explorar (tarjetas y bandeja) y la ficha del plan (el
 * botón de vidrio «Agregar a comparar» de `FinalPlan`): la ficha se apila encima de las pestañas,
 * así que lo que se elige allí aparece en la bandeja al volver. Vive en memoria, en el orden en que
 * se eligió y con el máximo del comparador; Explorar es su dueña y la vacía al desmontarse (salir
 * de la sesión), como antes hacía su estado local. Guarda los `Plan` (no solo los ids) para que la
 * bandeja tenga foto y título aunque Explorar esté mostrando otros resultados.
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
 * Tras una carga de Explorar: se queda con los elegidos que siguen en [plans] (con sus datos
 * nuevos) y suelta los que ya no aparecen.
 */
export function keepComparedIn(plans: readonly Plan[]): void {
  if (selected.length === 0) return;
  const next = selected.flatMap((p) => plans.find((fresh) => fresh.id === p.id) ?? []);
  if (next.length === selected.length && next.every((p, i) => p === selected[i])) return;
  publish(next);
}

export function clearCompared(): void {
  if (selected.length > 0) publish([]);
}

/** La selección como estado de React: re-pinta a quien la mira cuando cambia. */
export function useCompareSelection(): readonly Plan[] {
  return useSyncExternalStore(subscribe, compareSelection, compareSelection);
}
