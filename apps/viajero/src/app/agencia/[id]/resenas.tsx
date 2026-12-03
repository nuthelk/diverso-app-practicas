import { useLocalSearchParams } from 'expo-router';

import { AgencyReviewsView } from '@/features/agencies/views/AgencyReviewsView';
import { param } from '@/router';

/** `/agencia/:id/resenas`: todas las reseñas de la agencia, filtrables por plan. */
export default function AgencyReviewsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AgencyReviewsView agencyId={param(id)} />;
}
