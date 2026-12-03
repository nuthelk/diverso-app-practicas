import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { agencyReviews } from '../api/reviews.api';
import { PAGE_SIZE, type AgencyReview } from '../model/reviews';

/**
 * Todas las reseñas de los planes de la agencia, la más nueva primero, de a 20 con «Cargar más».
 * Devuelve también la `list` (ref del `<ul>`): tras «Cargar más» el foco va a la primera reseña nueva.
 */
export function useReviews() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviews, setReviews] = useState<AgencyReview[]>([]);
  /** Una página corta es la última: no hay más que pedir. */
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  /** Filas que ya trajo el servidor (no las de la lista: las repetidas se descartan) = desde dónde pide la siguiente página. */
  const fetched = useRef(0);
  /** Evita pedir dos veces la misma página aunque el estado todavía no se haya vuelto a dibujar. */
  const busy = useRef(false);
  const list = useRef<HTMLUListElement>(null);
  const [attempt, setAttempt] = useState(0);
  /** Cuenta las cargas de la primera página: una recarga en silencio que llega después de otra (Reintentar) se descarta. */
  const loads = useRef(0);

  useEffect(() => {
    // Si el efecto se repite (Reintentar o el doble montaje de StrictMode) la respuesta vieja se ignora.
    let active = true;
    loads.current++;
    setLoading(true);
    setError('');
    agencyReviews({ limit: PAGE_SIZE, offset: 0 })
      .then((page) => {
        if (!active) return;
        setReviews(page);
        fetched.current = page.length;
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      loads.current++;
    };
  }, [attempt]);

  // Al volver a la ventana o con «Actualizar datos»: vuelve a pedir la primera página y pone arriba las reseñas nuevas,
  // sin marcadores ni perder lo ya cargado (el servidor topa cada página en 50: no se puede pedir todo de nuevo). Si
  // falla, la lista sigue igual y la promesa se rechaza. No corre a la par de «Cargar más».
  useLiveRefresh(async () => {
    if (loading || busy.current) return;
    busy.current = true;
    const own = loads.current;
    try {
      const first = await agencyReviews({ limit: PAGE_SIZE, offset: 0 });
      if (own !== loads.current) return;
      const byId = new Map(first.map((r) => [r.id, r]));
      const seen = new Set(reviews.map((r) => r.id));
      const fresh = first.filter((r) => !seen.has(r.id));
      if (error || fresh.length === first.length) {
        // Nada en común con lo que se ve (un error de carga, o llegaron 20 o más): se empieza de nuevo desde ahí.
        setReviews(first);
        fetched.current = first.length;
        setHasMore(first.length === PAGE_SIZE);
        setError('');
      } else {
        // Llegaron `fresh.length` nuevas: todo se corrió esas filas, también desde dónde pide la página siguiente.
        setReviews([...fresh, ...reviews.map((r) => byId.get(r.id) ?? r)]);
        fetched.current += fresh.length;
      }
    } finally {
      busy.current = false;
    }
  });

  const afterRender = useAfterRender();

  /** El foco va a la primera reseña nueva: quien usa teclado sigue leyendo ahí, aunque el botón desaparezca. */
  function focusFrom(index: number) {
    const ul = list.current;
    if (!ul) return;
    const item = ul.children[Math.min(index, ul.children.length - 1)] as HTMLElement | undefined;
    if (!item) return;
    item.tabIndex = -1;
    item.focus();
  }

  /** Agrega la siguiente página sin tocar lo ya cargado; si falla, lo cargado se queda y se puede reintentar. */
  async function loadMore() {
    if (busy.current) return;
    busy.current = true;
    setLoadingMore(true);
    setLoadMoreError('');
    try {
      const page = await agencyReviews({ limit: PAGE_SIZE, offset: fetched.current });
      // Si llegó una reseña nueva entre dos páginas, todo se corre una fila: la última de antes vuelve a venir.
      const seen = new Set(reviews.map((r) => r.id));
      const before = reviews.length;
      setReviews([...reviews, ...page.filter((r) => !seen.has(r.id))]);
      fetched.current += page.length;
      setHasMore(page.length === PAGE_SIZE);
      afterRender(() => focusFrom(before));
    } catch (e) {
      setLoadMoreError(errorMessage(e));
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  }

  return {
    loading,
    error,
    reviews,
    hasMore,
    loadingMore,
    loadMoreError,
    list,
    reload: () => setAttempt((n) => n + 1),
    loadMore,
  };
}
