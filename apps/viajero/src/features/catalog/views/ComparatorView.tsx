import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useDependencies } from '@/composition';
import { AppRoutes, useSafeBack } from '@/router';
import { Button, ScreenHeader, StatusMessage } from '@/ui/components';
import { useTheme } from '@/ui/theme';

import { PlanComparator } from '../components/PlanComparator';
import { plansToCompare } from '../plans-to-compare';
import { useComparatorViewModel } from '../view-models/useComparatorViewModel';

export interface ComparatorViewProps {
  /** Ids de `?ids=a,b,c` ya limpios (sin vacíos ni repetidos, máx. 3: `idsToCompare`). */
  ids: string[];
}

/**
 * `/comparar?ids=a,b,c` (`FinalComparar`, T11): «Volver» + «Comparar planes» y, debajo, la
 * comparación. Carga los planes por id, así la pantalla se reconstruye igual tras recargar en web;
 * los que dejó la bandeja en memoria (Explorar o una lista de planes) solo evitan la espera si son
 * exactamente los de la URL, en orden. Mientras carga, el progreso de la marca; si falla, «No pudimos
 * cargar la comparación» con «Reintentar» e «Ir al catálogo».
 */
export function ComparatorView({ ids }: ComparatorViewProps) {
  const p = useTheme().palette;
  const router = useRouter();
  const { catalog } = useDependencies();
  // Los ids y el `extra` se fijan al montar (como el `initState` de Flutter).
  const [initial] = useState(() => ({ ids, plans: plansToCompare() }));
  const vm = useComparatorViewModel({ catalog, ids: initial.ids, initialPlans: initial.plans });
  const { load } = vm;
  const goBack = useSafeBack(AppRoutes.explore);

  useEffect(() => {
    void load();
  }, [load]);

  let body;
  if (vm.plans !== null) {
    body = <PlanComparator plans={vm.plans} />;
  } else if (vm.error === null) {
    body = (
      <View style={styles.center}>
        <ActivityIndicator testID="comparator-loading" size="large" color={p.brand} />
      </View>
    );
  } else {
    body = (
      <StatusMessage
        icon="wifi-off"
        title="No pudimos cargar la comparación"
        message={vm.error}
        action={
          <View style={styles.actions}>
            <Button variant="tonal" size="medium" icon="rotate-ccw" label="Reintentar" onPress={() => void vm.load()} />
            <Button variant="text" label="Ir al catálogo" onPress={() => router.replace(AppRoutes.explore as Href)} />
          </View>
        }
      />
    );
  }

  return (
    <View testID="screen-ComparatorView" style={[styles.flex, { backgroundColor: p.background }]}>
      <ScreenHeader title="Comparar planes" onBack={goBack} />
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { alignItems: 'center', gap: 4 },
});
