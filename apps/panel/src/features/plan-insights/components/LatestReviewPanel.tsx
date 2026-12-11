import Avatar from '@/shared/ui/Avatar';
import Card from '@/shared/ui/Card';
import Stars from '@/shared/ui/Stars';
import { proseDate } from '@/shared/lib/format';
import { reviewsForDisplay } from '@/features/overview/model/reviews';
import type { AgencyReview } from '@/features/reviews/model/reviews';

/** «Última reseña» del plan, con el enlace a todas las reseñas de la agencia. */
export default function LatestReviewPanel({ review }: { review: AgencyReview | null }) {
  const shown = review ? reviewsForDisplay([review])[0] : null;
  return (
    <Card
      title="Última reseña"
      action={
        <a href="#/resenas" className="link text-detail">
          Ver reseñas
        </a>
      }
    >
      {shown ? (
        <figure className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 gap-y-1" data-review="">
          <Avatar initials={shown.name} size={32} tone="auto" />
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <b className="text-detail">{shown.name}</b> <Stars value={shown.stars} />
          </div>
          <figcaption className="col-start-2 text-note text-ink-3">
            {shown.plan} ·{' '}
            <time dateTime={shown.date} title={proseDate(shown.date)}>
              {shown.when}
            </time>
          </figcaption>
          {shown.text && <blockquote className="col-span-2 mt-1 text-detail text-ink-2">{shown.text}</blockquote>}
        </figure>
      ) : (
        <p className="text-ink-2">Todavía no hay reseñas de este plan.</p>
      )}
    </Card>
  );
}
