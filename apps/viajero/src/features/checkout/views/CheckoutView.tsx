import { useRouter } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useDependencies } from '@/composition';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, ScreenHeader, StatusMessage } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { goTo } from '../go-to';
import { useCheckoutPlanViewModel } from '../view-models/useCheckoutPlanViewModel';
import { CheckoutWithPlanView } from './CheckoutWithPlanView';

export interface CheckoutViewProps {
  planId: string;
  dateId: string;
}

/**
 * `/checkout/:planId/:fechaId` (`CheckoutLoader`): carga el plan y la fecha por id desde el
 * backend, así la pantalla se reconstruye igual tras recargar la página en web (sin `extra`).
 * Con el plan y una fecha reservable pinta `CheckoutWithPlanView`. «Volver» y el back de Android sin
 * historial (abierto en frío) llevan a la ficha del plan.
 */
export function CheckoutView({ planId, dateId }: CheckoutViewProps) {
  const p = useTheme().palette;
  const { catalog } = useDependencies();
  const router = useRouter();
  const vm = useCheckoutPlanViewModel({ catalog }, { planId, dateId });
  const goBack = useSafeBack(AppRoutes.plan(planId));

  useEffect(() => {
    void vm.load();
    // Solo al montar (`initState`): los ids no cambian en esta pantalla.
  }, []);

  if (vm.loading) {
    return (
      <CheckoutFrame onBack={goBack}>
        <View style={styles.center}>
          <ActivityIndicator testID="checkout-loading" size="large" color={p.brand} />
        </View>
      </CheckoutFrame>
    );
  }
  const plan = vm.plan;
  if (vm.error !== null || plan === null) {
    return (
      <CheckoutFrame onBack={goBack}>
        <StatusMessage
          icon="wifi-off"
          title="No pudimos cargar el plan"
          message="Revisa tu conexión e intenta de nuevo."
          action={<Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void vm.load()} />}
        />
      </CheckoutFrame>
    );
  }
  const planDate = vm.planDate;
  if (planDate === null) {
    return (
      <CheckoutFrame onBack={goBack}>
        <StatusMessage
          icon="calendar"
          title="Fecha no disponible"
          message="Esa fecha ya no está disponible. Elige otra salida de este plan."
          action={
            <Button
              variant="tonal"
              size="medium"
              label="Ver fechas del plan"
              onPress={() => goTo(router, AppRoutes.plan(plan.id))}
            />
          }
        />
      </CheckoutFrame>
    );
  }
  return <CheckoutWithPlanView plan={plan} planDate={planDate} onBack={goBack} />;
}

/** «Volver» + «Confirmar y pagar» de los estados de carga y de error. */
function CheckoutFrame({ children, onBack }: { children: ReactNode; onBack: () => void }) {
  const p = useTheme().palette;
  return (
    <View testID="screen-CheckoutView" style={[styles.screen, { backgroundColor: p.background }]}>
      <ScreenHeader title="Confirmar y pagar" onBack={onBack} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
