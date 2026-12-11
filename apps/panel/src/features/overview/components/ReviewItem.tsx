import type { ReactNode } from 'react';
import { proseDate } from '@/shared/lib/format';
import type { DisplayedReview } from '../model/reviews';

const STARS = [1, 2, 3, 4, 5];

/**
 * Una reseña: estrellas, lo que escribió el viajero (si escribió), quién, qué plan y hace cuánto. La usan el Resumen y
 * la página de reseñas; `children` va debajo de la reseña, en el mismo ítem (la respuesta de la agencia).
 */
export default function ReviewItem({ review: r, children }: { review: DisplayedReview; children?: ReactNode }) {
  return (
    <li className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <figure data-review="">
        <span className="inline-flex gap-0.5 text-star" role="img" aria-label={`${r.stars} de 5 estrellas`}>
          {STARS.map((n) => (
            <svg key={n} className={`size-4 ${n > r.stars ? 'opacity-30' : ''}`} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />
            </svg>
          ))}
        </span>
        {r.text ? <blockquote className="mt-1 leading-snug">{r.text}</blockquote> : null}
        <figcaption className="mt-1 text-detail text-ink-2">
          <b className="text-ink">{r.name}</b> · {r.plan} ·{' '}
          <time dateTime={r.date} title={proseDate(r.date)}>
            {r.when}
          </time>
        </figcaption>
      </figure>
      {children}
    </li>
  );
}
