import { useRouter, type Href } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDependencies } from '@/composition';
import { SHEET_OVERLAP } from '@/features/plan/components/PlanGallery';
import { openPlan } from '@/features/plan/navigation/open-plan';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, IconButton, Skeleton, StatusMessage } from '@/ui/components';
import { Radii, useTheme } from '@/ui/theme';

import { AGENCY_HERO_HEIGHT, AgencyContent } from '../components/AgencyContent';
import { useAgencyViewModel } from '../view-models/useAgencyViewModel';

export interface AgencyViewProps {
  agencyId: string;
}

/** Alto de la fila de «Volver» de las pantallas sin agencia (cargando, error, no encontrada). */
const FRAME_ROW = 52;

/**
 * Página de una agencia (`/agencia/:id`, `FinalAgencia`): portada, avatar, nombre, puntaje, ciudad,
 * la tarjeta del RNT, la descripción, el carril de sus planes con «Ver todos» → `/agencia/:id/planes`
 * y, si tiene, sus reseñas con «Ver todas» → `/agencia/:id/resenas` (el plan de cada reseña abre su ficha).
 * Carga todo por id: sobrevive a una recarga en web. «Volver» sin historial lleva a la lista de
 * agencias. Mientras carga, con error o si no existe: la fila de «Volver» y el marcador o el aviso.
 */
export function AgencyView({ agencyId }: AgencyViewProps) {
  const router = useRouter();
  const { catalog, reviews } = useDependencies();
  const vm = useAgencyViewModel({ catalog, reviews, agencyId });
  const { load } = vm;
  const goBack = useSafeBack(AppRoutes.agencies);

  useEffect(() => {
    void load();
  }, [load]);

  if (vm.agency !== null) {
    return (
      <View testID="screen-AgencyView" style={styles.flex}>
        <AgencyContent
          agency={vm.agency}
          plans={vm.plans}
          rntNumber={vm.rntNumber}
          onRefresh={load}
          onBack={goBack}
          onSeeAll={() => router.push(AppRoutes.agencyPlans(agencyId) as Href)}
          reviews={{ latest: vm.latestReviews, distribution: vm.ratingDistribution, error: vm.reviewsError }}
          onSeeAllReviews={() => router.push(AppRoutes.agencyReviews(agencyId) as Href)}
          onRetryReviews={() => void vm.retryReviews()}
          onOpenPlan={(planId) => openPlan(router, planId)}
        />
      </View>
    );
  }
  if (vm.loading) {
    return (
      <Frame onBack={goBack}>
        <PageSkeleton />
      </Frame>
    );
  }
  if (vm.error !== null) {
    return (
      <Frame onBack={goBack}>
        <StatusMessage
          icon="wifi-off"
          title="No pudimos cargar la agencia"
          message={vm.error}
          details={vm.errorDetails}
          action={<Button variant="tonal" size="medium" label="Reintentar" onPress={() => void load()} />}
        />
      </Frame>
    );
  }
  return (
    <Frame onBack={goBack}>
      <StatusMessage icon="storefront" title="Agencia no disponible" message="Esta agencia no existe o ya no tiene planes publicados." />
    </Frame>
  );
}

/** Marco de las pantallas sin agencia: solo «Volver» en la fila de 52 (como el detalle de la reserva). */
function Frame({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  const p = useTheme().palette;
  const top = useSafeAreaInsets().top;
  return (
    <View testID="screen-AgencyView" style={[styles.flex, { backgroundColor: p.background }]}>
      <View style={[styles.frameRow, { marginTop: top }]}>
        <IconButton icon="arrow-left" accessibilityLabel="Volver" onPress={onBack} />
      </View>
      <View style={styles.flex}>{children}</View>
    </View>
  );
}

/** Marcador mientras carga: la portada y la hoja encima con el avatar y sus primeras líneas. */
function PageSkeleton() {
  const p = useTheme().palette;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Skeleton height={AGENCY_HERO_HEIGHT - FRAME_ROW} radius={0} />
      <View style={[styles.skeletonSheet, { backgroundColor: p.background }]}>
        <Skeleton width={68} height={68} radius={34} />
        <Skeleton width={240} height={28} radius={8} />
        <Skeleton width={180} height={16} radius={8} />
        <Skeleton height={72} radius={Radii.photo} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  frameRow: { minHeight: FRAME_ROW, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  skeletonSheet: {
    marginTop: -SHEET_OVERLAP,
    borderTopLeftRadius: Radii.sheet,
    borderTopRightRadius: Radii.sheet,
    paddingTop: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
});
