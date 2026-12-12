import { useEffect, useRef, useState } from 'react';
import { useLiveRefresh } from '@/shared/lib/useLiveRefresh';
import { agencyReviewCounts } from '../api/summary.api';
import { useReviewChanges } from '../model/review-changes';
import { unansweredCount } from '../model/summary';

/**
 * Cuántas reseñas de la agencia no tienen respuesta, para la insignia del menú. Se vuelve a leer al navegar (`path`:
 * llegaron reseñas nuevas), cuando se publica una respuesta, al volver a la ventana y con «Actualizar datos». Sin
 * agencia vale 0; si la lectura falla se queda con el número anterior (la insignia es un extra, no un error).
 */
export function useUnansweredReviews(agencyId: string | undefined, path: string): number {
  const { version } = useReviewChanges();
  const [unanswered, setUnanswered] = useState(0);
  /** Cuenta las lecturas del efecto: una recarga en silencio que llega después de otra lectura se descarta. */
  const reads = useRef(0);

  useEffect(() => {
    if (!agencyId) return;
    // Las lecturas se pueden cruzar (navegar mientras se publica): solo cuenta la última pedida.
    let active = true;
    reads.current++;
    agencyReviewCounts(agencyId)
      .then((counts) => {
        if (active) setUnanswered(unansweredCount(counts.plans, counts.replies));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [agencyId, path, version]);

  useLiveRefresh(async () => {
    if (!agencyId) return;
    const own = reads.current;
    const counts = await agencyReviewCounts(agencyId);
    if (own === reads.current) setUnanswered(unansweredCount(counts.plans, counts.replies));
  });

  return unanswered;
}
