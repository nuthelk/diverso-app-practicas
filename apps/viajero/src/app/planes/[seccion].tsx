import { useLocalSearchParams } from 'expo-router';

import { PlanListView } from '@/features/catalog/views/PlanListView';
import { NotFoundView } from '@/features/shell/views/NotFoundView';
import { param, planSectionFromSlug } from '@/router';
import { useLocation } from '@/router/location';

/**
 * `/planes/:seccion`: todos los planes de una sección de Explorar («Ver todos»). El slug es URL
 * pública (`fin-de-semana`, `mas-reservados`…); uno que no es sección responde la 404 sin consultar.
 */
export default function PlanSectionRoute() {
  const { seccion } = useLocalSearchParams<{ seccion: string }>();
  const location = useLocation();
  const section = planSectionFromSlug(param(seccion));
  if (section === null) return <NotFoundView location={location} />;
  return <PlanListView scope={{ kind: 'section', section }} />;
}
