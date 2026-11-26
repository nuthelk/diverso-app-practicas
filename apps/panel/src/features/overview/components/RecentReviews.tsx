import Card from '@/shared/ui/Card';
import type { DisplayedReview } from '../model/reviews';
import ReviewItem from './ReviewItem';

/** «Reseñas recientes»: las últimas tres, con el enlace a la página con todas. */
export default function RecentReviews({ reviews }: { reviews: DisplayedReview[] | null }) {
  return (
    <div data-reviews="">
      <Card
        title="Reseñas recientes"
        description="No dependen del período"
        action={
          <a href="#/resenas" className="link -my-3 inline-flex min-h-11 items-center text-detail" aria-label="Ver todas las reseñas">
            Ver todas
          </a>
        }
      >
        {reviews === null ? (
          <p className="text-ink-2" data-load-error="">
            No pudimos cargar las reseñas ahora.
          </p>
        ) : reviews.length === 0 ? (
          <p className="text-ink-2" data-no-reviews="">
            Aún no tienes reseñas. Aparecerán aquí cuando tus viajeros las escriban.
          </p>
        ) : (
          <ul className="grid gap-3">
            {reviews.map((r, i) => (
              <ReviewItem key={i} review={r} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
