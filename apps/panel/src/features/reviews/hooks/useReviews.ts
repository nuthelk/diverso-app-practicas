import { useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/shared/api/errors';
import { useAfterRender } from '@/shared/lib/useAfterRender';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { agencyReviews } from '../api/reviews.api';
import { replyToReview, reviewReplies } from '../api/replies.api';
import { PAGE_SIZE, type AgencyReview } from '../model/reviews';
import { withReplies, type ReviewWithReply } from '../model/replies';
import { notifyReviewChange } from '../model/review-changes';

/**
 * Una página de reseñas con la respuesta de cada una (una consulta más, por ids). Si cualquiera de las dos falla, falla
 * la página: sin las respuestas se ofrecería «Responder» en una reseña que quizá ya tiene respuesta.
 */
async function pageWithReplies(offset: number): Promise<ReviewWithReply[]> {
  const page = await agencyReviews({ limit: PAGE_SIZE, offset });
  return withReplies(page, await reviewReplies(page.map((r) => r.id)));
}

/**
 * Todas las reseñas de los planes de la agencia, la más nueva primero, de a 20 con «Cargar más», cada una con la
 * respuesta de la agencia (o null). Devuelve también la `list` (ref del `<ul>`): tras «Cargar más» el foco va a la
 * primera reseña nueva.
 */
export function useReviews() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviews, setReviews] = useState<ReviewWithReply[]>([]);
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
    pageWithReplies(0)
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
  // sin marcadores ni perder lo ya cargado (el servidor topa cada página en 50: no se puede pedir todo de nuevo). Luego
  // las respuestas de todo lo que quedará en pantalla (pudo responderse desde otra pestaña). Si algo falla, la lista
  // sigue igual y la promesa se rechaza. No corre a la par de «Cargar más».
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
      // Nada en común con lo que se ve (un error de carga, o llegaron 20 o más): se empieza de nuevo desde ahí. Si no,
      // llegaron `fresh.length` nuevas: todo se corrió esas filas, también desde dónde pide la página siguiente.
      const restart = Boolean(error) || fresh.length === first.length;
      const next: AgencyReview[] = restart ? first : [...fresh, ...reviews.map((r) => byId.get(r.id) ?? r)];
      const replies = await reviewReplies(next.map((r) => r.id));
      if (own !== loads.current) return;
      // Con lo que se ve en este momento: una respuesta publicada mientras tanto no se pierde.
      setReviews((current) => withReplies(next, replies, current));
      if (restart) {
        fetched.current = first.length;
        setHasMore(first.length === PAGE_SIZE);
        setError('');
      } else {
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
      const page = await pageWithReplies(fetched.current);
      const before = reviews.length;
      // Si llegó una reseña nueva entre dos páginas, todo se corre una fila: la última de antes vuelve a venir. Sobre lo
      // que se ve en este momento: una respuesta publicada mientras llegaba la página no se pierde.
      setReviews((current) => {
        const seen = new Set(current.map((r) => r.id));
        return [...current, ...page.filter((r) => !seen.has(r.id))];
      });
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

  /**
   * Publica la respuesta a la reseña o cambia su texto, y la pone en su tarjeta sin recargar nada; avisa del cambio para
   * que el menú y la calificación general vuelvan a contar lo que falta por responder. Si el servidor la rechaza, la
   * promesa se rechaza con su error y la lista sigue igual.
   */
  async function saveReply(reviewId: string, text: string): Promise<void> {
    const reply = await replyToReview(reviewId, text);
    setReviews((current) => current.map((r) => (r.id === reviewId ? { ...r, reply } : r)));
    notifyReviewChange();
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
    saveReply,
  };
}
