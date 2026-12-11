import Avatar from '@/shared/ui/Avatar';
import Stars from '@/shared/ui/Stars';
import { decimal1 } from '@/shared/lib/format';
import type { DisplayedReview } from '../model/reviews';

/**
 * «Reseñas recientes»: la calificación general de la agencia (promedio, estrellas y cuántas reseñas) y las dos últimas,
 * con el enlace a la página con todas. No dependen del período elegido. Con `rating` null la agencia aún no tiene reseñas.
 */
export default function RecentReviews({
  reviews,
  rating,
}: {
  /** null: no se pudieron consultar. */
  reviews: DisplayedReview[] | null;
  rating: { average: number; count: number } | null;
}) {
  return (
    <section className="card overflow-hidden" aria-labelledby="h-reviews" data-reviews="">
      <div className="flex min-h-14 items-center justify-between gap-3 px-4.5 py-3">
        <h2 id="h-reviews" className="font-sans text-body font-semibold">
          Reseñas recientes
        </h2>
        {rating && (
          <div className="flex items-center gap-2" data-rating="">
            <b className="font-display text-section font-semibold">{decimal1(rating.average)}</b> <Stars value={rating.average} />{' '}
            <span className="text-note text-ink-3">
              <span className="sr-only">en </span>
              {rating.count}
              <span className="sr-only"> reseñas</span>
            </span>
          </div>
        )}
      </div>

      {reviews === null ? (
        <p className="border-t border-line px-4.5 py-3 text-ink-2" data-load-error="">
          No pudimos cargar las reseñas ahora.
        </p>
      ) : reviews.length === 0 ? (
        <p className="border-t border-line px-4.5 py-3 text-ink-2" data-no-reviews="">
          Aún no tienes reseñas. Aparecerán aquí cuando tus viajeros las escriban.
        </p>
      ) : (
        <ul>
          {reviews.map((r, i) => (
            <li key={i} className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 border-t border-line px-4.5 py-3" data-review="">
              <Avatar initials={r.name} size={28} tone="auto" />{' '}
              <div className="flex items-center justify-between gap-2">
                <b className="text-detail">{r.name}</b> <Stars value={r.stars} />
              </div>{' '}
              <p className="col-start-2 text-note text-ink-3">
                {r.plan} · <time dateTime={r.date}>{r.when}</time>
              </p>{' '}
              {r.text && <p className="col-start-2 line-clamp-2 text-detail text-ink-2">{r.text}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-end border-t border-line px-4.5 py-2.5 text-detail">
        <a href="#/resenas" className="link">
          Ver todas las reseñas
        </a>
      </div>
    </section>
  );
}
