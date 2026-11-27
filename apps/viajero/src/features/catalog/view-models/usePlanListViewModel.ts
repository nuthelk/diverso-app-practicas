import { useCallback, useMemo, useRef, useState } from 'react';

import { ExperienceCategory, valuesOf, type CatalogRepository, type Public } from '@/core';
import type { PlanSectionKey } from '@/router';

import { buildCatalogSections, findPlanSection, sectionTitle, type SectionEntry } from '../catalog-sections';
import { useComparedPlans } from '../compare-selection';
import {
  countActiveFilters,
  matchesPlanQuery,
  nextPlanListSort,
  SORT_LABELS,
  sortEntries,
  type PlanListSort,
  type SheetFilters,
} from '../plan-filters';

/** De dónde salen los planes de la lista: una agencia (`/agencia/[id]/planes`) o una sección de Explorar. */
export type PlanListScope =
  | { readonly kind: 'agency'; readonly agencyId: string }
  | { readonly kind: 'section'; readonly section: PlanSectionKey };

const AGENCY_TITLE = 'Planes publicados';

/**
 * Nombre del primer orden de cada lista: el de su origen. La agencia llega por calificación; cada
 * sección, en el orden de su carril (así «Ver todos» sigue donde termina el carril).
 */
const FEATURED_SORT_LABELS: Record<'agency' | PlanSectionKey, string> = {
  agency: SORT_LABELS.rating,
  weekend: 'Próxima salida',
  mostBooked: 'Más reservados',
  shortTrips: SORT_LABELS.rating,
  topRated: SORT_LABELS.rating,
};

type CatalogSource = Pick<Public<CatalogRepository>, 'agencyWithPlans' | 'search'>;

interface PlanListState extends SheetFilters {
  loading: boolean;
  /** Mensaje para el usuario si la última carga falló. */
  error: string | null;
  /** Detalle técnico del último error (para soporte). */
  errorDetails: string | null;
  /** La agencia no existe o no está habilitada (no distingue a propósito, como su página). */
  notFound: boolean;
  /** El nombre de la agencia o el subtítulo calculado de la sección (null mientras no se sabe). */
  subtitle: string | null;
  /** Todos los planes de la lista en su orden de origen (sin filtrar). */
  entries: readonly SectionEntry[];
  /** Reloj de la última carga correcta: la sección y el filtro de fecha se calculan con él. */
  loadedAt: Date | null;
  /** Lo que hay en el buscador: filtra al escribir (los planes ya están en memoria). */
  text: string;
  category: ExperienceCategory | null;
  sort: PlanListSort;
}

const initialState: PlanListState = {
  loading: true,
  error: null,
  errorDetails: null,
  notFound: false,
  subtitle: null,
  entries: [],
  loadedAt: null,
  text: '',
  category: null,
  destination: null,
  maxPrice: null,
  date: null,
  sort: 'featured',
};

const defaultClock = () => new Date();

/** Los planes de [scope] en su orden de origen, con lo que va en el subtítulo. */
async function fetchScope(
  catalog: CatalogSource,
  scope: PlanListScope,
  now: Date,
): Promise<Pick<PlanListState, 'notFound' | 'subtitle' | 'entries'>> {
  if (scope.kind === 'agency') {
    const result = await catalog.agencyWithPlans(scope.agencyId);
    if (result === null) return { notFound: true, subtitle: null, entries: [] };
    // El servidor ya los manda por calificación; se asegura aquí (estable) porque el botón lo promete.
    const plans = [...result.plans].sort((a, b) => b.averageRating - a.averageRating);
    return { notFound: false, subtitle: result.agency.name, entries: plans.map((plan) => ({ plan })) };
  }
  // La misma consulta y las mismas reglas que Explorar (D-e): la lista es el carril completo.
  const section = findPlanSection(buildCatalogSections(await catalog.search({}), now), scope.section);
  return { notFound: false, subtitle: section?.subtitle || null, entries: section?.entries ?? [] };
}

/**
 * ViewModel de la lista genérica de planes (T8, `FinalPlanesAgencia`): los de una agencia o los de
 * una sección de Explorar («Ver todos»). Carga una vez y lo demás pasa en el cliente, sin volver a
 * consultar: el buscador filtra al escribir (sin tildes, en título, destino y resumen, como el del
 * catálogo), los chips ofrecen solo las categorías presentes, la hoja de filtros (destino, precio,
 * fecha) se aplica junta y el orden va en círculo: el de origen → Menor precio → Mayor precio.
 *
 * - Una sección válida sin planes hoy no es un error: lista vacía con su título (la 404 de un slug
 *   que no es sección la decide la ruta).
 * - Recargar conserva búsqueda, chip, filtros y orden; suelta el chip o el destino que ya no tengan
 *   planes. Un error al recargar conserva lo ya cargado.
 * - Comparar (T11): la misma selección que Explorar y la ficha (`compare-selection`, de la sesión);
 *   la lista no la recorta ni la vacía (sus planes son solo una parte del catálogo).
 *
 * Estado en `useState` + un ref espejo que leen los comandos, como los demás view models; el
 * `try/finally` de `load` hace desistir a React Compiler: lo estable va con `useCallback`/`useMemo`.
 */
export function usePlanListViewModel({
  catalog,
  scope,
  clock = defaultClock,
}: {
  catalog: CatalogSource;
  scope: PlanListScope;
  /** «Ahora» de las secciones y del filtro de fecha (inyectable en pruebas). */
  clock?: () => Date;
}) {
  const [state, setState] = useState<PlanListState>(initialState);
  const latest = useRef<PlanListState>(initialState);

  const update = useCallback((changes: Partial<PlanListState>) => {
    latest.current = { ...latest.current, ...changes };
    setState(latest.current);
  }, []);

  // El alcance por sus valores (una ruta arma un objeto nuevo en cada render).
  const agencyId = scope.kind === 'agency' ? scope.agencyId : null;
  const section = scope.kind === 'section' ? scope.section : null;
  const currentScope = useMemo<PlanListScope>(
    () => (agencyId !== null ? { kind: 'agency', agencyId } : { kind: 'section', section: section! }),
    [agencyId, section],
  );

  const load = useCallback(async (): Promise<void> => {
    update({ loading: true, error: null, errorDetails: null });
    try {
      const now = clock();
      const result = await fetchScope(catalog, currentScope, now);
      const plans = result.entries.map((e) => e.plan);
      const { category, destination } = latest.current;
      update({
        ...result,
        entries: Object.freeze([...result.entries]),
        loadedAt: now,
        // Un chip o un destino sin planes dejaría la lista vacía sin forma de quitarlo.
        category: category !== null && plans.some((p) => p.category === category) ? category : null,
        destination: destination !== null && plans.some((p) => p.destination === destination) ? destination : null,
      });
    } catch (error) {
      console.warn('PlanListViewModel.load:', error);
      update({
        error: 'No pudimos cargar los planes. Revisa tu conexión e intenta de nuevo.',
        errorDetails: String(error),
      });
    } finally {
      update({ loading: false });
    }
  }, [catalog, clock, currentScope, update]);

  const setText = useCallback((text: string) => update({ text }), [update]);

  /** Tocar un chip: lo elige; el elegido otra vez o «Todos» (null) vuelve a todos. */
  const toggleCategory = useCallback(
    (c: ExperienceCategory | null) => update({ category: c === latest.current.category ? null : c }),
    [update],
  );

  const cycleSort = useCallback(() => update({ sort: nextPlanListSort(latest.current.sort) }), [update]);

  const applyFilters = useCallback(
    async ({ destination = null, maxPrice = null, date = null }: Partial<SheetFilters> = {}) =>
      update({ destination, maxPrice, date }),
    [update],
  );

  const setDestination = useCallback((destination: string | null) => update({ destination }), [update]);
  const setMaxPrice = useCallback((maxPrice: number | null) => update({ maxPrice }), [update]);
  const setDate = useCallback((date: Date | null) => update({ date }), [update]);
  const clearFilters = useCallback(() => applyFilters(), [applyFilters]);

  const categories = useMemo(
    () => valuesOf(ExperienceCategory).filter((c) => state.entries.some((e) => e.plan.category === c)),
    [state.entries],
  );
  // Por unidades de código, como `CatalogRepository.destinations`.
  const destinations = useMemo(() => [...new Set(state.entries.map((e) => e.plan.destination))].sort(), [state.entries]);

  const compare = useComparedPlans();

  const { entries, loadedAt, text, category, destination, maxPrice, date, sort } = state;
  const visible = useMemo(() => {
    if (loadedAt === null) return [];
    const query = { text, category, destination, maxPrice, date };
    return sortEntries(
      entries.filter((e) => matchesPlanQuery(e.plan, query, loadedAt)),
      sort,
    );
  }, [entries, loadedAt, text, category, destination, maxPrice, date, sort]);

  return {
    /** «Planes publicados» o el título de la sección. */
    title: section !== null ? sectionTitle(section) : AGENCY_TITLE,
    subtitle: state.subtitle,
    loading: state.loading,
    error: state.error,
    errorDetails: state.errorDetails,
    notFound: state.notFound,
    /** Los planes que se ven: filtrados y ordenados (misma referencia mientras nada cambie). */
    entries: visible,
    /** Cuántos tiene la lista sin filtrar (0 = no hay planes, no «Sin resultados»). */
    total: state.entries.length,
    /** Las categorías con planes en la lista, en el orden de `ExperienceCategory`. */
    categories,
    /** Los destinos de la lista (para la hoja de filtros). */
    destinations,
    text,
    category,
    destination,
    maxPrice,
    date,
    sort,
    /** Nombre del orden actual en el botón. */
    sortLabel: sort === 'featured' ? FEATURED_SORT_LABELS[section ?? 'agency'] : SORT_LABELS[sort],
    /** Filtros de la hoja activos (destino, precio, fecha); categoría y texto no cuentan. */
    activeFilterCount: countActiveFilters(state),
    load,
    setText,
    toggleCategory,
    cycleSort,
    applyFilters,
    setDestination,
    setMaxPrice,
    setDate,
    clearFilters,
    /** La selección para comparar (compartida con Explorar y la ficha) y sus comandos. */
    ...compare,
  };
}

export type PlanListViewModel = ReturnType<typeof usePlanListViewModel>;
