import { useLocalSearchParams } from 'expo-router';

import { TravelerDetailsView } from '@/features/auth/views/TravelerDetailsView';
import { optionalParam } from '@/router';

/** `/registro/datos` («Completa tus datos»), con `?desde=<ubicación>` para volver ahí al guardar. */
export default function TravelerDetailsRoute() {
  const { desde } = useLocalSearchParams<{ desde?: string }>();
  return <TravelerDetailsView from={optionalParam(desde)} />;
}
