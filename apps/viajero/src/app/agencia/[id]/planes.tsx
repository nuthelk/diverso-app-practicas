import { useLocalSearchParams } from 'expo-router';

import { PlanListView } from '@/features/catalog/views/PlanListView';
import { param } from '@/router';

/** `/agencia/:id/planes`: todos los planes publicados de la agencia. */
export default function AgencyPlansRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlanListView scope={{ kind: 'agency', agencyId: param(id) }} />;
}
