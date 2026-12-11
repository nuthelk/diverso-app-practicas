import { useCallback, useRef, useState } from 'react';

import { normalizeSearch, sortAgencies, AgencySort, type AgencySummary, type CatalogRepository, type Public } from '@/core';

import { filterAgencies } from '../model/agency-search';

interface AgenciesState {
  /** Tal como llegaron del servidor. */
  raw: readonly AgencySummary[];
  /** Las que coinciden con [query], en el orden elegido (solo lectura). */
  agencies: readonly AgencySummary[];
  loading: boolean;
  error: string | null;
  errorDetails: string | null;
  sort: AgencySort;
  /** Lo escrito en el buscador, tal cual (la vista lo muestra en el campo). */
  query: string;
}

const initialState: AgenciesState = {
  raw: [],
  agencies: [],
  loading: true,
  error: null,
  errorDetails: null,
  sort: AgencySort.score,
  query: '',
};

/** Lo que se ve: las que coinciden con lo buscado, en el orden elegido. */
const visibleAgencies = (raw: readonly AgencySummary[], sort: AgencySort, query: string) =>
  Object.freeze(filterAgencies(sortAgencies(raw, sort), query));

/**
 * ViewModel de la pestaña «Agencias» (`AgenciasViewModel`): la lista pública de agencias, su orden
 * (por puntaje por defecto) y el buscador (L28). Cambiar el orden o escribir reordena y filtra en
 * memoria, sin volver a consultar (`agencias_publicas` ya trae todas y son pocas); las dos cosas se
 * combinan. Una recarga que falla conserva lo que ya se veía.
 */
export function useAgenciesViewModel({ catalog }: { catalog: Pick<Public<CatalogRepository>, 'agencies'> }) {
  const [state, setState] = useState<AgenciesState>(initialState);
  const latest = useRef<AgenciesState>(initialState);
  const update = useCallback((changes: Partial<AgenciesState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null, errorDetails: null });
    try {
      const raw = await catalog.agencies();
      update({ raw, agencies: visibleAgencies(raw, latest.current.sort, latest.current.query) });
    } catch (e) {
      console.warn('AgenciesViewModel.load:', e);
      update({
        error: 'No pudimos cargar las agencias. Revisa tu conexión e intenta de nuevo.',
        errorDetails: String(e),
      });
    } finally {
      update({ loading: false });
    }
  }, [catalog, update]);

  const setSort = useCallback(
    (nextSort: AgencySort) => {
      if (nextSort === latest.current.sort) return;
      update({ sort: nextSort, agencies: visibleAgencies(latest.current.raw, nextSort, latest.current.query) });
    },
    [update],
  );

  /** Filtra mientras se escribe (tecla a tecla). */
  const setQuery = useCallback(
    (text: string) => {
      if (text === latest.current.query) return;
      update({ query: text, agencies: visibleAgencies(latest.current.raw, latest.current.sort, text) });
    },
    [update],
  );

  /** «Borrar búsqueda» y «Limpiar búsqueda»: vuelven todas, en el orden elegido. */
  const clearQuery = useCallback(() => setQuery(''), [setQuery]);

  const hasAgencies = state.raw.length > 0;
  /** Hay algo que buscar (solo espacios o comodines no cuentan, como en Explorar). */
  const searching = normalizeSearch(state.query) !== '';

  return {
    agencies: state.agencies,
    hasAgencies,
    /** Cuántas agencias hay en total (las verificadas), busque o no. */
    total: state.raw.length,
    loading: state.loading,
    /** Mensaje para el usuario si la última carga falló. */
    error: state.error,
    /** Detalle técnico del último error (para soporte). */
    errorDetails: state.errorDetails,
    sort: state.sort,
    query: state.query,
    searching,
    /** Hay agencias, pero ninguna coincide con lo buscado («Sin resultados», no «Aún no hay agencias»). */
    noMatches: hasAgencies && searching && state.agencies.length === 0,
    load,
    setSort,
    setQuery,
    clearQuery,
  };
}
