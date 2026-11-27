import { useCallback, useMemo, useRef, useState } from 'react';

import {
  CatalogSort,
  normalizeSearch,
  type CatalogRepository,
  type ExperienceCategory,
  type Plan,
  type Public,
} from '@/core';
import { MAX_COMPARE } from '@/router';

import { buildCatalogSections, type CatalogSection } from '../catalog-sections';

export { MAX_COMPARE };

/**
 * Qué muestra Explorar: las secciones (sin texto, categoría ni filtros) o la lista de resultados de
 * la consulta, con su cantidad y orden.
 */
export type CatalogMode = 'sections' | 'results';

/** El botón de orden de los resultados va en círculo (como en `FinalPlanesAgencia`). */
const NEXT_SORT: Record<CatalogSort, CatalogSort> = {
  rating: CatalogSort.priceAsc,
  priceAsc: CatalogSort.priceDesc,
  priceDesc: CatalogSort.rating,
  newest: CatalogSort.rating,
};

interface CatalogState {
  plans: readonly Plan[];
  destinations: readonly string[];
  loading: boolean;
  /** Mensaje para el usuario si la última carga falló. */
  error: string | null;
  /** Detalle técnico del último error (para soporte). */
  errorDetails: string | null;
  /** Lo que hay escrito en el buscador (escribir no busca). */
  text: string;
  /** El texto con el que se pidió la última consulta: decide el modo, no lo que se va escribiendo. */
  searchedText: string;
  /** Reloj de la última carga correcta: las secciones se calculan con él (D-e). */
  loadedAt: Date | null;
  category: ExperienceCategory | null;
  destination: string | null;
  maxPrice: number | null;
  date: Date | null;
  sort: CatalogSort;
  /** Ids elegidos para comparar (máx. [MAX_COMPARE]), en el orden en que se eligieron. */
  compareIds: readonly string[];
}

const defaultClock = () => new Date();

const initialState: CatalogState = {
  plans: [],
  destinations: [],
  loading: true,
  error: null,
  errorDetails: null,
  text: '',
  searchedText: '',
  loadedAt: null,
  category: null,
  destination: null,
  maxPrice: null,
  date: null,
  sort: CatalogSort.rating,
  compareIds: [],
};

/**
 * ViewModel del catálogo (`CatalogViewModel`): filtros, resultados y selección para comparar.
 *
 * - Escribir NO busca (`setText` solo guarda); busca al enviar (`search`) o al borrar.
 * - `applyFilters` fija destino, precio y fecha con UNA consulta.
 * - `search` y `destinations` se piden en serie: si falla cualquiera, falla la carga (y se conserva
 *   lo anterior).
 * - La selección para comparar se purga de los planes que ya no aparecen; el 4.º se ignora.
 *
 * - Explorar (D-e): `sections` se calculan sobre los planes de la última carga con el reloj de esa
 *   carga ([clock]); `mode` es `results` si la consulta lleva texto, categoría o filtros de la hoja.
 *
 * Igual que en los demás view models, el estado vive en `useState` + un ref espejo que leen los
 * comandos (un comando lanzado desde un cierre viejo ve el estado actual). El `try/finally` de `load`
 * hace desistir a React Compiler: lo que la vista necesita estable va con `useCallback`/`useMemo`.
 */
export function useCatalogViewModel({
  catalog,
  clock = defaultClock,
}: {
  catalog: Pick<Public<CatalogRepository>, 'search' | 'destinations'>;
  /** «Ahora» de las secciones (inyectable en pruebas). */
  clock?: () => Date;
}) {
  const [state, setState] = useState<CatalogState>(initialState);
  const latest = useRef<CatalogState>(initialState);

  const update = useCallback((changes: Partial<CatalogState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null, errorDetails: null, searchedText: latest.current.text });
    const e = latest.current;
    try {
      const results = await catalog.search({
        text: e.text,
        category: e.category,
        destination: e.destination,
        maxPrice: e.maxPrice,
        date: e.date,
        sort: e.sort,
      });
      const destinations = await catalog.destinations();
      // La selección puede referenciar planes que ya no aparecen.
      const compareIds = latest.current.compareIds.filter((id) => results.some((p) => p.id === id));
      update({
        plans: Object.freeze([...results]),
        destinations: Object.freeze([...destinations]),
        compareIds,
        loadedAt: clock(),
      });
    } catch (error) {
      console.warn('CatalogViewModel.load:', error);
      update({
        error: 'No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.',
        errorDetails: String(error),
      });
    } finally {
      update({ loading: false });
    }
  }, [catalog, clock, update]);

  const setText = useCallback((text: string) => update({ text }), [update]);

  const updateAndLoad = useCallback(
    (changes: Partial<CatalogState>) => {
      update(changes);
      return load();
    },
    [update, load],
  );

  const toggleCategory = useCallback(
    (c: ExperienceCategory | null) => updateAndLoad({ category: c === latest.current.category ? null : c }),
    [updateAndLoad],
  );

  /** Elige exactamente [c] («Todos» = null; un mosaico de categoría). Si ya estaba, no consulta. */
  const selectCategory = useCallback(
    async (c: ExperienceCategory | null) => {
      if (c === latest.current.category) return;
      await updateAndLoad({ category: c });
    },
    [updateAndLoad],
  );

  const cycleSort = useCallback(() => updateAndLoad({ sort: NEXT_SORT[latest.current.sort] }), [updateAndLoad]);

  const applyFilters = useCallback(
    ({ destination = null, maxPrice = null, date = null }: { destination?: string | null; maxPrice?: number | null; date?: Date | null } = {}) =>
      updateAndLoad({ destination, maxPrice, date }),
    [updateAndLoad],
  );

  const toggleCompare = useCallback(
    (p: Plan) => {
      const ids = latest.current.compareIds;
      if (ids.includes(p.id)) update({ compareIds: ids.filter((id) => id !== p.id) });
      else if (ids.length < MAX_COMPARE) update({ compareIds: [...ids, p.id] });
    },
    [update],
  );

  const selection = useMemo(
    () => state.plans.filter((p) => state.compareIds.includes(p.id)),
    [state.plans, state.compareIds],
  );

  const sections = useMemo<readonly CatalogSection[]>(
    () => (state.loadedAt === null ? [] : buildCatalogSections(state.plans, state.loadedAt)),
    [state.plans, state.loadedAt],
  );

  const activeFilterCount =
    (state.destination !== null ? 1 : 0) + (state.maxPrice !== null ? 1 : 0) + (state.date !== null ? 1 : 0);
  const mode: CatalogMode =
    normalizeSearch(state.searchedText) !== '' || state.category !== null || activeFilterCount > 0 ? 'results' : 'sections';

  return {
    plans: state.plans,
    destinations: state.destinations,
    loading: state.loading,
    error: state.error,
    errorDetails: state.errorDetails,
    text: state.text,
    category: state.category,
    destination: state.destination,
    maxPrice: state.maxPrice,
    date: state.date,
    sort: state.sort,
    /** Las secciones de Explorar de la última carga (misma referencia mientras no se recargue). */
    sections,
    mode,
    /** Los planes elegidos para comparar, en el orden de `plans`. */
    selection,
    /** Los ids elegidos, en el orden en que se eligieron (misma referencia mientras no cambien). */
    compareIds: state.compareIds,
    isComparing: (p: Plan) => state.compareIds.includes(p.id),
    /** Filtros de la hoja activos (destino, precio, fecha); categoría y texto no cuentan. */
    activeFilterCount,
    load,
    setText,
    /** Al enviar el teclado. */
    search: load,
    toggleCategory,
    selectCategory,
    /** Siguiente orden de los resultados (Mejor calificados → Menor precio → Mayor precio). */
    cycleSort,
    setDestination: (destination: string | null) => updateAndLoad({ destination }),
    setMaxPrice: (maxPrice: number | null) => updateAndLoad({ maxPrice }),
    setDate: (date: Date | null) => updateAndLoad({ date }),
    applyFilters,
    clearFilters: () => applyFilters(),
    setSort: (sort: CatalogSort) => updateAndLoad({ sort }),
    toggleCompare,
    clearCompare: () => update({ compareIds: [] }),
  };
}

export type CatalogViewModel = ReturnType<typeof useCatalogViewModel>;
