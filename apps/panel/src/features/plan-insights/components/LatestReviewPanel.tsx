import Panel, { PanelEmpty } from '@/features/statistics/components/Panel';
import ReviewItem from '@/features/overview/components/ReviewItem';
import { reviewsForDisplay } from '@/features/overview/model/reviews';
import type { AgencyReview } from '@/features/reviews/model/reviews';

/** «Última reseña» del plan, con el enlace a todas las reseñas de la agencia. */
export default function LatestReviewPanel({ review }: { review: AgencyReview | null }) {
  return (
    <Panel
      title="Última reseña"
      aside={
        <a href="#/resenas" className="link text-detail">
          Ver las reseñas
        </a>
      }
    >
      {review ? (
        <ul>
          <ReviewItem review={reviewsForDisplay([review])[0]} />
        </ul>
      ) : (
        <PanelEmpty>Todavía no hay reseñas de este plan.</PanelEmpty>
      )}
    </Panel>
  );
}
